import type { INestApplication } from '@nestjs/common';
import { getQueueToken } from '@nestjs/bullmq';
import request from 'supertest';
import { EMAIL_QUEUE } from '../../src/jobs/email/types';
import type { MailJob } from '../../src/jobs/email/types';
import { createTestApp } from '../common/helpers/create-test-app';
import {
  createBranch,
  createPlatformUser,
  TEST_PASSWORD,
} from '../database/helpers/factories';
import { closePools, owner, truncateAll } from '../database/helpers/test-db';

const API = '/api/v1';

/**
 * The tenant journey through the real stack and RLS: Fortis staff provision a
 * requested business, the owner redeems the emailed code, activates the first
 * terminal on the desktop and manages the business. Another business stays invisible.
 */
describe('tenant journey (real database)', () => {
  let app: INestApplication;
  let http: ReturnType<typeof request>;
  const queued: MailJob[] = [];

  beforeAll(async () => {
    app = await createTestApp((builder) =>
      builder.overrideProvider(getQueueToken(EMAIL_QUEUE)).useValue({
        add: async (_name: string, job: MailJob) => {
          queued.push(job);
        },
      }),
    );
    http = request(app.getHttpServer());
  });

  beforeEach(async () => {
    await truncateAll();
    queued.length = 0;
  });

  afterAll(async () => {
    await app.close();
    await closePools();
  });

  async function insertBusinessRequest(email: string): Promise<string> {
    const { rows } = await owner().query<{ id: string }>(
      `INSERT INTO business_provisioning_requests
         (legal_name, display_name, documents, address, primary_contact_name,
          primary_contact_email, primary_contact_phone)
       VALUES ('Journey Retail Pvt. Ltd.', 'Journey Retail',
         '{"panCard":{"frontImage":{"fileId":"f","url":"https://x/f"},"backImage":{"fileId":"b","url":"https://x/b"}},"businessRegistrationCertificate":{"fileId":"c","url":"https://x/c"}}',
         '{"country":"NP","city":"Kathmandu","postalCode":"44600","addressLine1":"Street 1","addressLine2":null}',
         'Journey Owner', $1, '+9779800000000')
       RETURNING id`,
      [email],
    );
    return rows[0].id;
  }

  async function staffToken(): Promise<string> {
    const staff = await createPlatformUser();
    const login = await http
      .post(`${API}/platform/user/login`)
      .set('x-client-type', 'desktop')
      .send({ email: staff.email, password: TEST_PASSWORD })
      .expect(200);
    return login.body.accessToken as string;
  }

  async function provision(token: string, ownerEmail: string, pan: string) {
    const requestId = await insertBusinessRequest(ownerEmail);
    const provisioned = await http
      .post(`${API}/platform/businesses/create`)
      .query({ requested_business_id: requestId })
      .set('Authorization', `Bearer ${token}`)
      .set('x-client-type', 'web')
      .set('idempotency-key', `provision-${pan}`)
      .send({ pan })
      .expect(201);
    const mail = queued.find(
      (job) => job.template === 'redeem-code' && job.to === ownerEmail,
    );
    expect(mail).toBeDefined();
    return {
      businessId: provisioned.body.businessId as string,
      context: mail!.context as {
        redeemCode: string;
        branchId: string;
        terminalCode: string;
      },
    };
  }

  it('provisions, registers the owner, signs in and manages the business', async () => {
    const token = await staffToken();
    const email = 'journey-owner@fortis.test';
    const { businessId, context } = await provision(token, email, 'ABCDE1234F');

    const registered = await http
      .post(`${API}/authentication/register-owner`)
      .set('x-client-type', 'web')
      .send({
        email,
        name: 'Journey Owner',
        password: 'Owner-Password-123',
        redeemCode: context.redeemCode,
        businessId,
      })
      .expect(201);
    expect(registered.body).toMatchObject({ businessId, isOwner: true });
    expect(registered.body).not.toHaveProperty('initialTerminalId');
    expect(registered.body).not.toHaveProperty('initialDeviceKey');

    // Registration must leave the initial terminal waiting for the desktop app.
    const before = await owner().query<{
      id: string;
      status: string;
      device_key_hash: string | null;
      activated_at: Date | null;
    }>(
      `SELECT id, status, device_key_hash, activated_at
         FROM terminals WHERE business_id = $1 AND terminal_code = $2`,
      [businessId, context.terminalCode],
    );
    expect(before.rows).toEqual([
      expect.objectContaining({
        status: 'inactive',
        device_key_hash: null,
        activated_at: null,
      }),
    ]);

    // The owner signs in (no terminal yet) and activates the initial terminal
    // with its code: this succeeds because registration did not activate it.
    const webLogin = await http
      .post(`${API}/authentication/login`)
      .set('x-client-type', 'web')
      .send({ email, password: 'Owner-Password-123' })
      .expect(200);

    const activated = await http
      .post(
        `${API}/businesses/${businessId}/branches/${context.branchId}/terminals/activate`,
      )
      .set('Authorization', `Bearer ${webLogin.body.accessToken}`)
      .set('x-client-type', 'web')
      .send({ terminalCode: context.terminalCode })
      .expect(200);
    expect(activated.body.status).toBe('active');
    expect(activated.body.deviceKey).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const terminalLogin = await http
      .post(`${API}/authentication/login`)
      .set('x-client-type', 'desktop')
      .set('x-terminal-id', activated.body.id)
      .set('x-device-key', activated.body.deviceKey)
      .send({ email, password: 'Owner-Password-123' })
      .expect(200);
    const auth = { Authorization: `Bearer ${terminalLogin.body.accessToken}` };

    const profile = await http
      .get(`${API}/businesses/${businessId}`)
      .set(auth)
      .set('x-client-type', 'desktop')
      .expect(200);
    expect(profile.body).toMatchObject({ id: businessId, isActive: true });

    const branches = await http
      .get(`${API}/businesses/${businessId}/branches`)
      .set(auth)
      .set('x-client-type', 'desktop')
      .expect(200);
    expect(branches.body.items).toEqual([
      expect.objectContaining({ id: context.branchId }),
    ]);

    // A second branch with a fresh terminal (what a provisioned service request creates);
    // the owner activates its terminal.
    const secondBranchId = await createBranch(businessId);
    const code = 'POS-JOURNEY0000000A';
    await owner().query(
      `INSERT INTO terminals (business_id, branch_id, name, terminal_code, status)
       VALUES ($1, $2, 'Second till', $3, 'inactive')`,
      [businessId, secondBranchId, code],
    );
    const newTerminal = { terminalCode: code };
    await http
      .post(
        `${API}/businesses/${businessId}/branches/${secondBranchId}/terminals/activate`,
      )
      .set(auth)
      .set('x-client-type', 'desktop')
      .send({ terminalCode: newTerminal.terminalCode })
      .expect(200)
      .expect((response) => {
        expect(response.body.status).toBe('active');
        expect(response.body.deviceKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
      });
  });

  it('keeps a second business invisible to the first owner', async () => {
    const token = await staffToken();
    const first = await provision(token, 'first@fortis.test', 'FIRST1234F');
    const second = await provision(token, 'second@fortis.test', 'SECND1234F');

    await http
      .post(`${API}/authentication/register-owner`)
      .set('x-client-type', 'web')
      .send({
        email: 'first@fortis.test',
        name: 'First',
        password: 'Owner-Password-123',
        redeemCode: first.context.redeemCode,
        businessId: first.businessId,
      })
      .expect(201);
    const login = await http
      .post(`${API}/authentication/login`)
      .set('x-client-type', 'web')
      .send({ email: 'first@fortis.test', password: 'Owner-Password-123' })
      .expect(200);

    await http
      .get(`${API}/businesses/${second.businessId}`)
      .set('Authorization', `Bearer ${login.body.accessToken}`)
      .set('x-client-type', 'web')
      .expect(403);
  });
});
