import type { SendMailOptions } from 'nodemailer';
import { PermanentMailError } from './email.errors';
import type {
  MailerClient,
  RenderedMail,
  RenderRequest,
} from './mailer.service';
import { htmlToText, type TemplateRenderer } from './template-renderer';

const RESEND_EMAILS_URL = 'https://api.resend.com/emails';
const REQUEST_TIMEOUT_MS = 10_000;

type MailAddress = string | { name?: string; address: string };
type AddressInput = MailAddress | MailAddress[] | undefined;

/**
 * `MailerClient` over the Resend HTTPS API, for hosts that block SMTP ports.
 * Intended for testing and temporary use; SMTP stays the default transport.
 * Templates are rendered exactly as in `NodemailerClient`.
 */
export class ResendClient implements MailerClient {
  constructor(
    private readonly apiKey: string,
    private readonly renderer: TemplateRenderer,
    private readonly http: typeof fetch = fetch,
  ) {}

  /** No network call: a send-only key cannot list domains, so readiness is "a key is set". */
  verifyAllTransporters(): Promise<boolean> {
    return Promise.resolve(this.apiKey.length > 0);
  }

  render(request: RenderRequest): Promise<RenderedMail> {
    const html = this.renderer.render(request.template, request.context);
    return Promise.resolve({
      html,
      text: htmlToText(html),
      subject: request.subject,
    });
  }

  async sendMail(
    options: SendMailOptions,
  ): Promise<{ accepted: string[]; rejected: string[] }> {
    const to = toAddressList(options.to as AddressInput);
    if (to.length === 0 || !options.from) {
      throw new PermanentMailError(
        'A sender and at least one recipient are required',
        'INVALID_MAIL',
      );
    }
    const replyTo = toAddressList(options.replyTo as AddressInput);
    const cc = toAddressList(options.cc as AddressInput);
    const bcc = toAddressList(options.bcc as AddressInput);

    const body = {
      from: formatAddress(options.from as MailAddress),
      to,
      subject: options.subject,
      html: options.html,
      ...(options.text ? { text: options.text } : {}),
      ...(replyTo.length ? { reply_to: replyTo } : {}),
      ...(cc.length ? { cc } : {}),
      ...(bcc.length ? { bcc } : {}),
      ...(options.headers ? { headers: options.headers } : {}),
      ...(options.attachments?.length
        ? { attachments: options.attachments.map(toResendAttachment) }
        : {}),
    };

    const response = await this.http(RESEND_EMAILS_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        ...(options.messageId ? { 'Idempotency-Key': options.messageId } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (response.ok) {
      return { accepted: to, rejected: [] };
    }

    const detail = await readErrorMessage(response);
    const message = `Resend rejected the email (HTTP ${response.status}): ${detail}`;
    // 429 and 5xx can succeed later; any other 4xx is a bad request, key or sender.
    if (
      response.status >= 400 &&
      response.status < 500 &&
      response.status !== 429
    ) {
      throw new PermanentMailError(message, `RESEND_${response.status}`);
    }
    throw new Error(message);
  }
}

function formatAddress(address: MailAddress): string {
  if (typeof address === 'string') return address;
  return address.name
    ? `${address.name} <${address.address}>`
    : address.address;
}

function toAddressList(value: AddressInput): string[] {
  if (value === undefined) return [];
  return (Array.isArray(value) ? value : [value]).map(formatAddress);
}

function toResendAttachment(
  attachment: NonNullable<SendMailOptions['attachments']>[number],
): Record<string, string> {
  const content = attachment.content;
  const base64 = Buffer.isBuffer(content)
    ? content.toString('base64')
    : Buffer.from(typeof content === 'string' ? content : '').toString(
        'base64',
      );
  return {
    filename:
      typeof attachment.filename === 'string'
        ? attachment.filename
        : 'attachment',
    content: base64,
    ...(attachment.contentType ? { content_type: attachment.contentType } : {}),
    ...(attachment.cid ? { content_id: attachment.cid } : {}),
  };
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const parsed: unknown = await response.json();
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      'message' in parsed &&
      typeof parsed.message === 'string'
    ) {
      return parsed.message;
    }
  } catch {
    // fall through to the generic text
  }
  return response.statusText || 'no details';
}
