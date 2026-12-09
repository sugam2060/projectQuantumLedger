import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import request from 'supertest';
import { TokenService } from '../../src/authentication/token.service';
import { EMAIL_QUEUE } from '../../src/jobs/email/types';
import { createTestApp } from '../common/helpers/create-test-app';
import {
  createBranch,
  createBusinessWithOwner,
  createPlatformUser,
  createTerminal,
  TEST_PASSWORD,
} from '../database/helpers/factories';
import { closePools, owner, truncateAll } from '../database/helpers/test-db';

const API = '/api/v1';
type Role = 'admin' | 'manager' | 'support';

/** Service requests, pricing and payments end to end on a real database; Khalti is a mocked fetch. */
describe('service requests (real database)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  let counter = 0;
  const key = () => `key-${Date.now()}-${(counter += 1)}`;
  let lookupAmount = 0;
  let lookupStatus = 'Completed';
  const realFetch = globalThis.fetch;

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder
        .overrideProvider(getQueueToken(EMAIL_QUEUE))
        .useValue({ add: async () => undefined }),
    );
    http = request(app.getHttpServer());
    globalThis.fetch = (async (
      input: RequestInfo | URL,
      init?: RequestInit,
    ) => {
      const url = String(input);
      const json = (body: unknown) =>
        new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      if (url.endsWith('/epayment/initiate/')) {
        return json({
          pidx: `pidx-${(counter += 1)}`,
          payment_url: 'https://pay.test/x',
        });
      }
      if (url.endsWith('/epayment/lookup/')) {
        const { pidx } = JSON.parse(String(init?.body)) as { pidx: string };
        return json({
          pidx,
          status: lookupStatus,
          total_amount: lookupAmount,
          transaction_id: `txn-${pidx}`,
        });
      }
      return realFetch(input, init);
    }) as typeof fetch;
  });

  beforeEach(async () => {
    await truncateAll();
    lookupStatus = 'Completed';
  });

  afterAll(async () => {
    globalThis.fetch = realFetch;
    await app.close();
    await closePools();
  });

  async function owners() {
    const world = await createBusinessWithOwner();
    const login = await http
      .post(`${API}/authentication/login`)
      .set('x-client-type', 'web')
      .send({ email: world.owner.email, password: TEST_PASSWORD })
      .expect(200);
    return {
      ...world,
      auth: { Authorization: `Bearer ${login.body.accessToken as string}` },
      base: `${API}/businesses/${world.businessId}`,
    };
  }

  async function staff(role: Role) {
    const user = await createPlatformUser({ role });
    const { token } = await app.get(TokenService).signPlatformToken({
      sub: user.id,
      platformUserId: user.id,
      email: user.email,
      isPlatform: true,
      isBootstrap: false,
      role,
    });
    return { Authorization: `Bearer ${token}` };
  }

  const create = (
    t: { base: string; auth: Record<string, string> },
    body: object,
  ) =>
    http
      .post(`${t.base}/service-requests`)
      .set(t.auth)
      .set('x-client-type', 'web')
      .set('Idempotency-Key', key())
      .send(body);

  const pay = async (
    t: { base: string; auth: Record<string, string> },
    requestId: string,
    amount: number,
  ) => {
    const started = await http
      .post(`${t.base}/service-requests/${requestId}/payments`)
      .set(t.auth)
      .set('x-client-type', 'web')
      .set('Idempotency-Key', key())
      .send({ provider: 'khalti' });
    expect(started.status).toBe(201);
    lookupAmount = amount;
    return http
      .post(
        `${t.base}/service-requests/${requestId}/payments/${started.body.paymentId as string}/verify`,
      )
      .set(t.auth)
      .set('x-client-type', 'web')
      .send({ params: {} });
  };

  it('serves the seeded price list to business and platform', async () => {
    const t = await owners();
    const prices = await http
      .get(`${t.base}/pricing`)
      .set(t.auth)
      .set('x-client-type', 'web')
      .expect(200);
    expect(prices.body.items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ item: 'branch', amountPaisa: 500000 }),
        expect.objectContaining({ item: 'terminal', amountPaisa: 150000 }),
      ]),
    );
    const support = await staff('support');
    await http
      .get(`${API}/platform/pricing`)
      .set(support)
      .set('x-client-type', 'web')
      .expect(200);
    await http
      .put(`${API}/platform/pricing`)
      .set(support)
      .set('x-client-type', 'web')
      .send({ items: [{ item: 'branch', amountPaisa: 1 }] })
      .expect(403);
  });

  it('lets only admin change prices; new requests snapshot the new price', async () => {
    const t = await owners();
    const admin = await staff('admin');
    await http
      .put(`${API}/platform/pricing`)
      .set(admin)
      .set('x-client-type', 'web')
      .send({ items: [{ item: 'terminal', amountPaisa: 200000 }] })
      .expect(200);
    const created = await create(t, {
      kind: 'terminal_create',
      branchId: t.branchId,
      terminalNames: ['A'],
    }).expect(201);
    expect(created.body.amountPaisa).toBe(200000);
    const { rows } = await owner().query(
      "SELECT 1 FROM platform_audit_logs WHERE action = 'pricing.updated'",
    );
    expect(rows).toHaveLength(1);
  });

  it('creates, pays, provisions once and replays safely', async () => {
    const t = await owners();
    const manager = await staff('manager');
    const created = await create(t, {
      kind: 'terminal_create',
      branchId: t.branchId,
      terminalNames: ['Till A', 'Till B'],
    }).expect(201);
    const id = created.body.id as string;
    expect(created.body).toMatchObject({
      status: 'awaiting_payment',
      paymentStatus: 'unpaid',
      amountPaisa: 300000,
      currency: 'NPR',
    });

    // Unpaid: the platform cannot provision.
    await http
      .post(`${API}/platform/service-requests/${id}/provision`)
      .set(manager)
      .set('x-client-type', 'web')
      .expect(402);

    // A payment for the wrong amount never marks the request paid.
    const wrong = await pay(t, id, 1000);
    expect(wrong.status).toBe(200);
    expect(wrong.body.request.status).toBe('awaiting_payment');
    expect(wrong.body.payment.status).toBe('failed');

    // A correct payment does, exactly once.
    const right = await pay(t, id, 300000);
    expect(right.status).toBe(200);
    expect(right.body.payment.status).toBe('verified');
    expect(right.body.request).toMatchObject({
      status: 'paid',
      paymentStatus: 'paid',
    });

    const first = await http
      .post(`${API}/platform/service-requests/${id}/provision`)
      .set(manager)
      .set('x-client-type', 'web')
      .expect(200);
    expect(first.body.status).toBe('provisioned');
    const again = await http
      .post(`${API}/platform/service-requests/${id}/provision`)
      .set(manager)
      .set('x-client-type', 'web')
      .expect(200);
    expect(again.body.status).toBe('provisioned');
    const terminals = await owner().query(
      'SELECT 1 FROM terminals WHERE branch_id = $1',
      [t.branchId],
    );
    expect(terminals.rowCount).toBe(1 + 2); // factory terminal + two provisioned
  });

  it('provisions a paid branch request with its terminals', async () => {
    const t = await owners();
    const manager = await staff('manager');
    const created = await create(t, {
      kind: 'branch_create',
      branch: { name: 'Pokhara', code: 'pkr', terminalNames: ['One'] },
    }).expect(201);
    expect(created.body.amountPaisa).toBe(500000 + 150000);
    // The same code cannot be requested twice while open.
    await create(t, {
      kind: 'branch_create',
      branch: { name: 'Other', code: 'PKR', terminalNames: ['One'] },
    }).expect(409);
    expect((await pay(t, created.body.id as string, 650000)).status).toBe(200);
    await http
      .post(
        `${API}/platform/service-requests/${created.body.id as string}/provision`,
      )
      .set(manager)
      .set('x-client-type', 'web')
      .expect(200);
    const { rows } = await owner().query(
      "SELECT code FROM branches WHERE business_id = $1 AND code = 'PKR'",
      [t.businessId],
    );
    expect(rows).toHaveLength(1);
  });

  it('cancels unpaid requests only, and the support role cannot review', async () => {
    const t = await owners();
    const support = await staff('support');
    const created = await create(t, {
      kind: 'terminal_create',
      branchId: t.branchId,
      terminalNames: ['A'],
    }).expect(201);
    const id = created.body.id as string;
    await http
      .post(`${API}/platform/service-requests/${id}/reject`)
      .set(support)
      .set('x-client-type', 'web')
      .send({ notes: 'nope nope' })
      .expect(403);
    const cancelled = await http
      .post(`${t.base}/service-requests/${id}/cancel`)
      .set(t.auth)
      .set('x-client-type', 'web')
      .expect(200);
    expect(cancelled.body.status).toBe('cancelled');
  });

  it('revokes a terminal only after platform approval; the business has no revoke route', async () => {
    const t = await owners();
    const manager = await staff('manager');
    const created = await create(t, {
      kind: 'terminal_revoke',
      terminalId: t.terminalId,
      reason: 'The terminal was stolen',
    }).expect(201);
    expect(created.body).toMatchObject({
      amountPaisa: 0,
      status: 'paid',
      paymentStatus: 'paid',
    });
    // A second open request for the same target is refused.
    await create(t, {
      kind: 'terminal_revoke',
      terminalId: t.terminalId,
      reason: 'The terminal was stolen',
    }).expect(409);
    await http
      .post(`${t.base}/terminals/${t.terminalId}/revoke`)
      .set(t.auth)
      .expect(404);
    expect(
      (
        await owner().query('SELECT status FROM terminals WHERE id = $1', [
          t.terminalId,
        ])
      ).rows[0].status,
    ).toBe('active');

    const approved = await http
      .post(
        `${API}/platform/service-requests/${created.body.id as string}/approve-revoke`,
      )
      .set(manager)
      .set('x-client-type', 'web')
      .expect(200);
    expect(approved.body.status).toBe('completed');
    expect(
      (
        await owner().query('SELECT status FROM terminals WHERE id = $1', [
          t.terminalId,
        ])
      ).rows[0].status,
    ).toBe('revoked');
  });

  it('revokes a whole branch with its terminals', async () => {
    const t = await owners();
    const second = await createBranch(t.businessId);
    const terminal = await createTerminal(t.businessId, second);
    const admin = await staff('admin');
    const created = await create(t, {
      kind: 'branch_revoke',
      branchId: second,
      reason: 'The branch is closing',
    }).expect(201);
    await http
      .post(
        `${API}/platform/service-requests/${created.body.id as string}/approve-revoke`,
      )
      .set(admin)
      .set('x-client-type', 'web')
      .expect(200);
    expect(
      (
        await owner().query('SELECT is_active FROM branches WHERE id = $1', [
          second,
        ])
      ).rows[0].is_active,
    ).toBe(false);
    expect(
      (
        await owner().query('SELECT status FROM terminals WHERE id = $1', [
          terminal,
        ])
      ).rows[0].status,
    ).toBe('revoked');
  });

  it('isolates businesses from each other', async () => {
    const a = await owners();
    const b = await owners();
    const created = await create(a, {
      kind: 'terminal_create',
      branchId: a.branchId,
      terminalNames: ['A'],
    }).expect(201);
    const id = created.body.id as string;
    await http
      .get(`${b.base}/service-requests/${id}`)
      .set(b.auth)
      .set('x-client-type', 'web')
      .expect(404);
    const list = await http
      .get(`${b.base}/service-requests`)
      .set(b.auth)
      .set('x-client-type', 'web')
      .expect(200);
    expect(list.body.items).toEqual([]);
    // Another business's token cannot read this business at all.
    await http
      .get(`${a.base}/service-requests/${id}`)
      .set(b.auth)
      .set('x-client-type', 'web')
      .expect(403);
    // A branch of another business cannot be targeted.
    await create(b, {
      kind: 'terminal_create',
      branchId: a.branchId,
      terminalNames: ['X'],
    }).expect(404);
  });

  it('lists with keyset pagination for business and platform', async () => {
    const t = await owners();
    const support = await staff('support');
    for (const name of ['A', 'B', 'C']) {
      await create(t, {
        kind: 'terminal_create',
        branchId: t.branchId,
        terminalNames: [name],
      }).expect(201);
    }
    const page1 = await http
      .get(`${t.base}/service-requests?limit=2`)
      .set(t.auth)
      .set('x-client-type', 'web')
      .expect(200);
    expect(page1.body.items).toHaveLength(2);
    const page2 = await http
      .get(
        `${t.base}/service-requests?limit=2&cursor=${page1.body.nextCursor as string}`,
      )
      .set(t.auth)
      .set('x-client-type', 'web')
      .expect(200);
    expect(page2.body.items).toHaveLength(1);
    expect(page2.body.nextCursor).toBeNull();
    const all = await http
      .get(`${API}/platform/service-requests?paid=false`)
      .set(support)
      .set('x-client-type', 'web')
      .expect(200);
    expect(all.body.items).toHaveLength(3);
  });
});
