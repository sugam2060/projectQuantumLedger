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
  TEST_DEVICE_KEY,
  TEST_PASSWORD,
} from '../database/helpers/factories';
import { closePools, owner, truncateAll } from '../database/helpers/test-db';

const API = '/api/v1';

function claims(accessToken: string): Record<string, unknown> {
  const payload = accessToken.split('.')[1] ?? '';
  return JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8'),
  ) as Record<string, unknown>;
}

async function systemRole(key: string): Promise<string> {
  const { rows } = await owner().query<{ id: string }>(
    'SELECT id FROM roles WHERE business_id IS NULL AND key = $1',
    [key],
  );
  return rows[0].id;
}

/** Terminal-scoped staff sign-in for the desktop app, through the real stack. */
describe('POST /authentication/terminal-login (real database)', () => {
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

  const login = (
    body: {
      email: string;
      terminalId: string;
      password?: string;
      deviceKey?: string;
    },
    clientType = 'desktop',
  ) =>
    http
      .post(`${API}/authentication/terminal-login`)
      .set('x-client-type', clientType)
      .send({ password: TEST_PASSWORD, deviceKey: TEST_DEVICE_KEY, ...body });

  async function cashierAt(
    world: { businessId: string },
    branchId: string | null,
  ) {
    const user = await createUser();
    await createMembership({
      businessId: world.businessId,
      userId: user.id,
      roleId: await systemRole('cashier'),
      branchId,
    });
    return user;
  }

  it('signs a branch cashier in on its terminal with a token bound to branch and terminal', async () => {
    const world = await createBusinessWithOwner();
    const cashier = await cashierAt(world, world.branchId);
    const response = await login({
      email: cashier.email,
      terminalId: world.terminalId,
    }).expect(200);

    expect(response.body).toMatchObject({
      tokenType: 'Bearer',
      expiresIn: '15m',
      refreshToken: expect.stringMatching(/^[A-Za-z0-9_-]{43}$/),
      terminal: {
        id: world.terminalId,
        businessId: world.businessId,
        branchId: world.branchId,
      },
      user: { id: cashier.id },
      effectivePermissions: expect.arrayContaining(['terminal:read']),
    });
    expect(claims(response.body.accessToken as string)).toMatchObject({
      sub: cashier.id,
      businessId: world.businessId,
      branchId: world.branchId,
      terminalId: world.terminalId,
      isOwner: false,
    });
    const session = await owner().query(
      'SELECT terminal_id, client_type FROM sessions WHERE user_id = $1',
      [cashier.id],
    );
    expect(session.rows).toEqual([
      { terminal_id: world.terminalId, client_type: 'desktop' },
    ]);

    const me = await http
      .get(`${API}/authentication/me`)
      .set('Authorization', `Bearer ${response.body.accessToken}`)
      .set('x-client-type', 'desktop')
      .set('x-terminal-id', world.terminalId)
      .expect(200);
    expect(me.body.activeContext).toEqual({
      businessId: world.businessId,
      branchId: world.branchId,
    });
    expect(me.body.session.terminalId).toBe(world.terminalId);
  });

  it('refreshes on the same terminal only', async () => {
    const world = await createBusinessWithOwner();
    const second = await createTerminal(world.businessId, world.branchId);
    const first = await login({
      email: world.owner.email,
      terminalId: world.terminalId,
    }).expect(200);

    await http
      .post(`${API}/authentication/refresh`)
      .set('x-client-type', 'desktop')
      .set('x-terminal-id', second)
      .send({ refreshToken: first.body.refreshToken })
      .expect(401);

    const again = await login({
      email: world.owner.email,
      terminalId: world.terminalId,
    }).expect(200);
    const refreshed = await http
      .post(`${API}/authentication/refresh`)
      .set('x-client-type', 'desktop')
      .set('x-terminal-id', world.terminalId)
      .send({ refreshToken: again.body.refreshToken })
      .expect(200);
    expect(claims(refreshed.body.accessToken as string)).toMatchObject({
      terminalId: world.terminalId,
    });
  });

  it('delivers the refresh token as a cookie to web_terminal and in the body to native clients', async () => {
    const world = await createBusinessWithOwner();
    const browser = await login(
      { email: world.owner.email, terminalId: world.terminalId },
      'web_terminal',
    ).expect(200);
    expect(browser.body).not.toHaveProperty('refreshToken');
    expect(String(browser.headers['set-cookie'])).toMatch(/refresh_token=/);
    const native = await login(
      { email: world.owner.email, terminalId: world.terminalId },
      'android_pos',
    ).expect(200);
    expect(native.body.refreshToken).toEqual(expect.any(String));
    expect(native.headers['set-cookie']).toBeUndefined();
  });

  describe('fails closed with 401 and no session', () => {
    async function expectDenied(
      email: string,
      terminalId: string,
      password = TEST_PASSWORD,
      deviceKey = TEST_DEVICE_KEY,
    ) {
      const before = Number(
        (await owner().query('SELECT count(*) FROM sessions')).rows[0].count,
      );
      const response = await login({
        email,
        terminalId,
        password,
        deviceKey,
      }).expect(401);
      const after = Number(
        (await owner().query('SELECT count(*) FROM sessions')).rows[0].count,
      );
      expect(after).toBe(before);
      expect(response.body).not.toHaveProperty('accessToken');
      return response.body.message as string;
    }

    it('for a terminal that is not activated yet', async () => {
      const world = await createBusinessWithOwner();
      const fresh = await createTerminal(
        world.businessId,
        world.branchId,
        'inactive',
      );
      expect(await expectDenied(world.owner.email, fresh)).toBe(
        'Terminal is not active',
      );
    });

    it('for a revoked terminal and a terminal in maintenance', async () => {
      const world = await createBusinessWithOwner();
      const revoked = await createTerminal(world.businessId, world.branchId);
      await owner().query(
        "UPDATE terminals SET status = 'revoked', revoked_at = now() WHERE id = $1",
        [revoked],
      );
      const maintenance = await createTerminal(
        world.businessId,
        world.branchId,
        'maintenance',
      );
      expect(await expectDenied(world.owner.email, revoked)).toBe(
        'Terminal is not active',
      );
      expect(await expectDenied(world.owner.email, maintenance)).toBe(
        'Terminal is not active',
      );
    });

    it('for an unknown terminal id', async () => {
      const world = await createBusinessWithOwner();
      expect(
        await expectDenied(
          world.owner.email,
          '00000000-0000-4000-8000-000000000999',
        ),
      ).toBe('Terminal is not active');
    });

    it('for a terminal of another business', async () => {
      const world = await createBusinessWithOwner();
      const other = await createBusinessWithOwner();
      expect(await expectDenied(world.owner.email, other.terminalId)).toBe(
        'No active business membership',
      );
    });

    it('for a staff member assigned to another branch', async () => {
      const world = await createBusinessWithOwner();
      const otherBranch = await createBranch(world.businessId);
      const cashier = await cashierAt(world, otherBranch);
      expect(await expectDenied(cashier.email, world.terminalId)).toBe(
        'No active business membership',
      );
    });

    it('for a deactivated terminal branch', async () => {
      const world = await createBusinessWithOwner();
      await owner().query(
        'UPDATE branches SET is_active = false WHERE id = $1',
        [world.branchId],
      );
      expect(await expectDenied(world.owner.email, world.terminalId)).toBe(
        'Terminal is not active',
      );
    });

    it('for a wrong device key, with the same message as an inactive terminal', async () => {
      const world = await createBusinessWithOwner();
      expect(
        await expectDenied(
          world.owner.email,
          world.terminalId,
          TEST_PASSWORD,
          'W'.repeat(43),
        ),
      ).toBe('Terminal is not active');
    });

    it('for a terminal with no device binding (activated before binding)', async () => {
      const world = await createBusinessWithOwner();
      await owner().query(
        'UPDATE terminals SET device_key_hash = NULL WHERE id = $1',
        [world.terminalId],
      );
      expect(await expectDenied(world.owner.email, world.terminalId)).toBe(
        'Terminal is not active',
      );
    });

    it("for the key of another terminal's device", async () => {
      const world = await createBusinessWithOwner();
      const other = hashOpaqueToken('O'.repeat(43));
      await owner().query(
        'UPDATE terminals SET device_key_hash = $2 WHERE id = $1',
        [world.terminalId, other],
      );
      expect(await expectDenied(world.owner.email, world.terminalId)).toBe(
        'Terminal is not active',
      );
    });

    it('for POST /authentication/login with X-Terminal-Id and a wrong or missing X-Device-Key', async () => {
      const world = await createBusinessWithOwner();
      const attempt = () =>
        http
          .post(`${API}/authentication/login`)
          .set('x-client-type', 'desktop')
          .set('x-terminal-id', world.terminalId)
          .send({ email: world.owner.email, password: TEST_PASSWORD });
      await attempt().expect(401);
      await attempt().set('x-device-key', 'W'.repeat(43)).expect(401);
      await attempt().set('x-device-key', TEST_DEVICE_KEY).expect(200);
    });

    it('for a wrong password, unknown email or disabled account, with the login message', async () => {
      const world = await createBusinessWithOwner();
      const disabled = await createUser({ status: 'disabled' });
      expect(
        await expectDenied(
          world.owner.email,
          world.terminalId,
          'Wrong-password-1',
        ),
      ).toBe('Invalid email or password');
      expect(await expectDenied('nobody@fortis.test', world.terminalId)).toBe(
        'Invalid email or password',
      );
      expect(await expectDenied(disabled.email, world.terminalId)).toBe(
        'Invalid email or password',
      );
    });
  });

  it('writes a success and a failure to the audit trail with the terminal id', async () => {
    const world = await createBusinessWithOwner();
    await login({
      email: world.owner.email,
      terminalId: world.terminalId,
    }).expect(200);
    await login({
      email: world.owner.email,
      terminalId: world.terminalId,
      password: 'Wrong-password-1',
    }).expect(401);
    const { rows } = await owner().query(
      'SELECT event_type, terminal_id, client_type FROM access_logs ORDER BY created_at',
    );
    const all = await owner().query(
      'SELECT row_to_json(a)::text AS t FROM access_logs a',
    );
    expect(JSON.stringify(all.rows)).not.toContain(TEST_DEVICE_KEY);
    expect(rows).toEqual([
      {
        event_type: 'USER_LOGIN_SUCCESS',
        terminal_id: world.terminalId,
        client_type: 'desktop',
      },
      {
        event_type: 'USER_LOGIN_FAILED',
        terminal_id: world.terminalId,
        client_type: 'desktop',
      },
    ]);
  });
});
