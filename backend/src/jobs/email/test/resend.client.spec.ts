import { jest as jestGlobal } from '@jest/globals';
const jest = jestGlobal as unknown as typeof globalThis.jest;
import { PermanentMailError } from '../email.errors';
import { ResendClient } from '../resend.client';
import type { TemplateRenderer } from '../template-renderer';

function response(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('ResendClient', () => {
  const renderer = {
    render: jest.fn().mockReturnValue('<p>Hello</p>'),
  } as unknown as TemplateRenderer;
  let fetchMock: jest.Mock;
  let client: ResendClient;

  beforeEach(() => {
    fetchMock = jest.fn();
    client = new ResendClient(
      're_test_key',
      renderer,
      fetchMock as unknown as typeof fetch,
    );
  });

  it('posts the mail to the Resend API with a bearer key and the job id as idempotency key', async () => {
    fetchMock.mockResolvedValue(response(200, { id: 'abc' }));

    const result = await client.sendMail({
      from: { name: 'Fortis', address: 'onboarding@resend.dev' },
      to: ['user@example.test'],
      replyTo: 'help@example.test',
      subject: 'Hi',
      html: '<p>Hello</p>',
      text: 'Hello',
      messageId: 'job-1',
      headers: { 'x-correlation-id': 'corr-1' },
      attachments: [
        {
          filename: 'a.txt',
          contentType: 'text/plain',
          content: Buffer.from('a'),
        },
        {
          filename: 'logo.png',
          contentType: 'image/png',
          content: Buffer.from('p'),
          cid: 'logo',
        },
      ],
    });

    expect(result).toEqual({ accepted: ['user@example.test'], rejected: [] });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer re_test_key');
    expect(headers['Idempotency-Key']).toBe('job-1');
    expect(JSON.parse(init.body as string)).toEqual({
      from: 'Fortis <onboarding@resend.dev>',
      to: ['user@example.test'],
      reply_to: ['help@example.test'],
      subject: 'Hi',
      html: '<p>Hello</p>',
      text: 'Hello',
      headers: { 'x-correlation-id': 'corr-1' },
      attachments: [
        {
          filename: 'a.txt',
          content: Buffer.from('a').toString('base64'),
          content_type: 'text/plain',
        },
        {
          filename: 'logo.png',
          content: Buffer.from('p').toString('base64'),
          content_type: 'image/png',
          content_id: 'logo',
        },
      ],
    });
  });

  it('accepts a plain string sender and a single recipient', async () => {
    fetchMock.mockResolvedValue(response(200, { id: 'abc' }));
    await client.sendMail({
      from: 'Fortis <onboarding@resend.dev>',
      to: 'user@example.test',
      subject: 'Hi',
      html: '<p>x</p>',
    });
    const body = JSON.parse(
      (fetchMock.mock.calls[0]?.[1] as RequestInit).body as string,
    ) as Record<string, unknown>;
    expect(body.from).toBe('Fortis <onboarding@resend.dev>');
    expect(body.to).toEqual(['user@example.test']);
  });

  it.each([400, 401, 403, 404, 422])(
    'treats HTTP %i as permanent (a retry cannot fix it)',
    async (status) => {
      fetchMock.mockResolvedValue(
        response(status, { name: 'validation_error', message: 'bad' }),
      );
      await expect(
        client.sendMail({
          from: 'a@b.test',
          to: 'c@d.test',
          subject: 's',
          html: 'h',
        }),
      ).rejects.toBeInstanceOf(PermanentMailError);
    },
  );

  it.each([429, 500, 503])('lets HTTP %i be retried', async (status) => {
    fetchMock.mockResolvedValue(response(status, { message: 'later' }));
    const error = await client
      .sendMail({ from: 'a@b.test', to: 'c@d.test', subject: 's', html: 'h' })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(PermanentMailError);
  });

  it('lets a network failure be retried', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const error = await client
      .sendMail({ from: 'a@b.test', to: 'c@d.test', subject: 's', html: 'h' })
      .catch((e: unknown) => e);
    expect(error).not.toBeInstanceOf(PermanentMailError);
  });

  it('does not put the API key in error messages', async () => {
    fetchMock.mockResolvedValue(response(500, { message: 'boom' }));
    const error = await client
      .sendMail({ from: 'a@b.test', to: 'c@d.test', subject: 's', html: 'h' })
      .catch((e: unknown) => e);
    expect(String((error as Error).message)).not.toContain('re_test_key');
  });

  it('renders templates like the SMTP client', async () => {
    const rendered = await client.render({
      template: 'x.html',
      subject: 'Subject',
      context: {},
    });
    expect(rendered.html).toBe('<p>Hello</p>');
    expect(rendered.subject).toBe('Subject');
  });

  it('reports ready without calling the network', async () => {
    await expect(client.verifyAllTransporters()).resolves.toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
