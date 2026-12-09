import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import request from 'supertest';
import { hashOpaqueToken } from '../../src/common/utils/opaque-token.util';
import { EMAIL_QUEUE } from '../../src/jobs/email/types';
import { createTestApp } from '../common/helpers/create-test-app';
import {
  createBranch,
  createBusinessWithOwner,
  createMembership,
  createTerminal,
  createUser,
  TEST_PASSWORD,
} from '../database/helpers/factories';
import { closePools, owner, truncateAll } from '../database/helpers/test-db';

const API = '/api/v1';
const KEY_SHAPE = /^[A-Za-z0-9_-]{43}$/;

async function systemRole(key: string): Promise<string> {
  const { rows } = await owner().query<{ id: string }>(
    'SELECT id FROM roles WHERE business_id IS NULL AND key = $1',
    [key],
  );
  return rows[0].id;
}

/** A terminal belongs to the one machine that activated it, until a manager resets it. */
describe('terminal device binding (real database)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder
        .overrideProvider(getQueueToken(EMAIL_QUEUE))
        .useValue({ add: async () => undefined }),
    );
    http = request(app.getHttpServer());
  });

  beforeEach(truncateAll);

  afterAll(async () => {
    await app.close();
    await closePools();
  });

  async function signIn(email: string) {
    const response = await http
      .post(`${API}/authentication/login`)
      .set('x-client-type', 'web')
      .send({ email, password: TEST_PASSWORD })
      .expect(200);
    return { Authorization: `Bearer ${response.body.accessToken as string}` };
  }

  async function setup() {
    const world = await createBusinessWithOwner();
    const terminalId = await createTerminal(
      world.businessId,
      world.branchId,
      'inactive',
    );
    const { rows } = await owner().query<{ terminal_code: string }>(
      'SELECT terminal_code FROM terminals WHERE id = $1',
      [terminalId],
    );
    return {
      ...world,
      pendingId: terminalId,
      code: rows[0]?.terminal_code ?? '',
      auth: await signIn(world.owner.email),
      base: `${API}/businesses/${world.businessId}`,
    };
  }

  type World = Awaited<ReturnType<typeof setup>>;

  const activate = (w: World, code = w.code) =>
    http
      .post(`${w.base}/branches/${w.branchId}/terminals/activate`)
      .set(w.auth)
      .send({ terminalCode: code });

  const reset = (w: World, terminalId: string, auth = w.auth) =>
    http.post(`${w.base}/terminals/${terminalId}/reset-activation`).set(auth);

  const terminalLogin = (w: World, terminalId: string, deviceKey: string) =>
    http
      .post(`${API}/authentication/terminal-login`)
      .set('x-client-type', 'desktop')
      .send({
        email: w.owner.email,
        password: TEST_PASSWORD,
        terminalId,
        deviceKey,
      });

  async function row(terminalId: string) {
    const { rows } = await owner().query<{
      status: string;
      device_key_hash: string | null;
      activated_at: Date | null;
    }>(
      'SELECT status, device_key_hash, activated_at FROM terminals WHERE id = $1',
      [terminalId],
    );
    return rows[0];
  }

  it('activation returns the device key once and stores only its hash', async () => {
    const w = await setup();
    const response = await activate(w).expect(200);
    const key = response.body.deviceKey as string;
    expect(key).toMatch(KEY_SHAPE);
    expect(response.body).toMatchObject({ id: w.pendingId, status: 'active' });

    const stored = await row(w.pendingId);
    expect(stored?.device_key_hash).toBe(hashOpaqueToken(key));
    expect(stored?.activated_at).toBeInstanceOf(Date);

    const dump = await owner().query(
      "SELECT (SELECT string_agg(t::text, ' ') FROM terminals t) || (SELECT coalesce(string_agg(a::text, ' '), '') FROM access_logs a) AS t",
    );
    expect(String(dump.rows[0].t)).not.toContain(key);

    const list = await http.get(`${w.base}/terminals`).set(w.auth).expect(200);
    expect(JSON.stringify(list.body)).not.toContain(key);
    expect(JSON.stringify(list.body)).not.toContain('deviceKey');
    await terminalLogin(w, w.pendingId, key).expect(200);
  });

  it('a second machine with the same code cannot activate or sign in', async () => {
    const w = await setup();
    const first = (await activate(w).expect(200)).body.deviceKey as string;

    const again = await activate(w).expect(409);
    expect(again.body.message).toBe(
      'Terminal is already activated on another device',
    );
    expect(again.body).not.toHaveProperty('deviceKey');
    expect((await row(w.pendingId))?.device_key_hash).toBe(
      hashOpaqueToken(first),
    );

    await terminalLogin(w, w.pendingId, 'S'.repeat(43)).expect(401);
    await terminalLogin(w, w.pendingId, first).expect(200);
  });

  it('refuses activation in maintenance and of a revoked terminal', async () => {
    const w = await setup();
    await activate(w).expect(200);
    await owner().query(
      "UPDATE terminals SET status = 'maintenance' WHERE id = $1",
      [w.pendingId],
    );
    await activate(w).expect(409);
    await owner().query(
      "UPDATE terminals SET status = 'revoked', revoked_at = now(), device_key_hash = NULL WHERE id = $1",
      [w.pendingId],
    );
    const response = await activate(w).expect(409);
    expect(response.body.message).toBe('Terminal cannot be activated');
  });

  it('reset then reactivate: the old key stops working, the new one works', async () => {
    const w = await setup();
    const oldKey = (await activate(w).expect(200)).body.deviceKey as string;
    const session = await terminalLogin(w, w.pendingId, oldKey).expect(200);

    const reply = await reset(w, w.pendingId).expect(200);
    expect(reply.body).toMatchObject({
      id: w.pendingId,
      status: 'inactive',
      terminalCode: w.code,
    });
    expect(JSON.stringify(reply.body)).not.toContain('deviceKey');
    const after = await row(w.pendingId);
    expect(after).toMatchObject({
      status: 'inactive',
      device_key_hash: null,
      activated_at: null,
    });

    await terminalLogin(w, w.pendingId, oldKey).expect(401);
    await http
      .post(`${API}/authentication/refresh`)
      .set('x-client-type', 'desktop')
      .set('x-terminal-id', w.pendingId)
      .send({ refreshToken: session.body.refreshToken })
      .expect(401);

    const newKey = (await activate(w).expect(200)).body.deviceKey as string;
    expect(newKey).not.toBe(oldKey);
    await terminalLogin(w, w.pendingId, oldKey).expect(401);
    await terminalLogin(w, w.pendingId, newKey).expect(200);
  });

  it('reset revokes the sessions bound to the terminal and no others', async () => {
    const w = await setup();
    const key = (await activate(w).expect(200)).body.deviceKey as string;
    await terminalLogin(w, w.pendingId, key).expect(200);
    await terminalLogin(w, w.pendingId, key).expect(200);
    const sibling = await createTerminal(w.businessId, w.branchId);
    await http
      .post(`${API}/authentication/terminal-login`)
      .set('x-client-type', 'desktop')
      .send({
        email: w.owner.email,
        password: TEST_PASSWORD,
        terminalId: sibling,
        deviceKey: 'D'.repeat(43),
      })
      .expect(200);

    await reset(w, w.pendingId).expect(200);
    const { rows } = await owner().query<{
      terminal_id: string | null;
      live: string;
    }>(
      `SELECT terminal_id, count(*) FILTER (WHERE revoked_at IS NULL) AS live
         FROM sessions WHERE terminal_id IS NOT NULL GROUP BY terminal_id`,
    );
    const live = new Map(rows.map((r) => [r.terminal_id, Number(r.live)]));
    expect(live.get(w.pendingId)).toBe(0);
    expect(live.get(sibling)).toBe(1);
  });

  it('writes TERMINAL_ACTIVATION_RESET to the audit trail without any key', async () => {
    const w = await setup();
    const key = (await activate(w).expect(200)).body.deviceKey as string;
    await reset(w, w.pendingId).expect(200);
    const { rows } = await owner().query<{ event_type: string; t: string }>(
      "SELECT event_type, a::text AS t FROM access_logs a WHERE event_type LIKE 'TERMINAL_%' ORDER BY created_at",
    );
    expect(rows.map((r) => r.event_type)).toEqual([
      'TERMINAL_ACTIVATED',
      'TERMINAL_ACTIVATION_RESET',
    ]);
    expect(JSON.stringify(rows)).not.toContain(key);
    expect(rows[1]?.t).toContain(w.pendingId);
  });

  it('reset of an inactive terminal is a quiet success', async () => {
    const w = await setup();
    await reset(w, w.pendingId).expect(200);
    const { rows } = await owner().query(
      "SELECT 1 FROM access_logs WHERE event_type = 'TERMINAL_ACTIVATION_RESET'",
    );
    expect(rows).toHaveLength(0);
  });

  it('keeps a revoked terminal final: 409 on reset', async () => {
    const w = await setup();
    await activate(w).expect(200);
    await owner().query(
      "UPDATE terminals SET status = 'revoked', revoked_at = now() WHERE id = $1",
      [w.pendingId],
    );
    await reset(w, w.pendingId).expect(409);
    await activate(w).expect(409);
  });

  it('needs terminal:update business-wide and stays inside the business', async () => {
    const w = await setup();
    const key = (await activate(w).expect(200)).body.deviceKey as string;
    const other = await createBusinessWithOwner();

    const cashier = await createUser();
    await createMembership({
      businessId: w.businessId,
      userId: cashier.id,
      roleId: await systemRole('cashier'),
      branchId: w.branchId,
    });
    const branchManager = await createUser();
    await createMembership({
      businessId: w.businessId,
      userId: branchManager.id,
      roleId: await systemRole('branch-manager'),
      branchId: await createBranch(w.businessId),
    });
    const manager = await createUser();
    await createMembership({
      businessId: w.businessId,
      userId: manager.id,
      roleId: await systemRole('branch-manager'),
      branchId: null,
    });

    await reset(w, w.pendingId, await signIn(cashier.email)).expect(403);
    await reset(w, w.pendingId, await signIn(branchManager.email)).expect(403);
    await terminalLogin(w, w.pendingId, key).expect(200);

    await reset(w, other.terminalId).expect(404);
    expect((await row(other.terminalId))?.status).toBe('active');
    await reset(w, '00000000-0000-4000-8000-000000000999').expect(404);

    await reset(w, w.pendingId, await signIn(manager.email)).expect(200);
    expect((await row(w.pendingId))?.status).toBe('inactive');
  });

  it('login cannot be bound to a terminal through the key of another', async () => {
    const w = await setup();
    const key = (await activate(w).expect(200)).body.deviceKey as string;
    const second = await createTerminal(w.businessId, w.branchId);
    await terminalLogin(w, second, key).expect(401);
  });
});
