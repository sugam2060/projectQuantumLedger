import {
  BadGatewayException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  PG_UNIQUE_VIOLATION,
  postgresErrorCode,
} from '../common/utils/postgres-error.util';
import type { RequestSession } from '../database/database.types';
import { PaymentsRepository } from './payments.repository';
import {
  PAYMENT_PROVIDERS,
  PAYMENT_PROVIDER_NAMES,
  PaymentProviderError,
  type InitiatedPayment,
  type PaymentProvider,
  type PaymentProviderName,
  type PaymentStatus,
  type PaymentVerification,
  type ReferencePaymentStatus,
} from './types';

export type InitiatePaymentInput = {
  /** Opaque id of whatever is being paid for. */
  referenceId: string;
  amountPaisa: number;
  currency: 'NPR';
  provider: PaymentProviderName;
  /** What the payer sees at the provider. */
  description: string;
  /** The URL the provider sends the payer back to, built from the new payment id. */
  returnUrl: (paymentId: string) => string;
};

type StoredPayment = NonNullable<
  Awaited<ReturnType<PaymentsRepository['findById']>>
>;

function isProviderName(value: string): value is PaymentProviderName {
  return (PAYMENT_PROVIDER_NAMES as readonly string[]).includes(value);
}

/**
 * Online payments for an opaque reference. Knows providers, amounts and statuses;
 * knows nothing about what is being bought. Every method runs inside the caller's
 * session so row-level security decides who may touch a payment.
 *
 * Provider calls never run inside a database transaction.
 */
@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);
  private readonly providers: ReadonlyMap<string, PaymentProvider>;

  constructor(
    private readonly repository: PaymentsRepository,
    @Inject(PAYMENT_PROVIDERS) providers: readonly PaymentProvider[],
  ) {
    this.providers = new Map(
      providers.map((provider) => [provider.name, provider]),
    );
  }

  /**
   * Starts a payment attempt: asks the provider for the redirect (URL or signed
   * form) and stores the attempt. The row only exists once the provider accepted.
   */
  async initiate(
    session: RequestSession,
    input: InitiatePaymentInput,
  ): Promise<InitiatedPayment> {
    const provider = this.providerFor(input.provider);
    const paymentId = randomUUID();
    const result = await this.callProvider(() =>
      provider.initiate({
        paymentId,
        amountPaisa: input.amountPaisa,
        referenceId: input.referenceId,
        description: input.description,
        returnUrl: input.returnUrl(paymentId),
      }),
    );
    try {
      await this.repository.inSession(session, (tx) =>
        this.repository.insert(tx, {
          id: paymentId,
          referenceId: input.referenceId,
          provider: input.provider,
          amountPaisa: input.amountPaisa,
          currency: input.currency,
          status: 'initiated',
          providerRef: result.providerRef,
        }),
      );
    } catch (error) {
      if (postgresErrorCode(error) === PG_UNIQUE_VIOLATION) {
        throw new ConflictException('This payment was already started');
      }
      throw error;
    }
    return {
      paymentId,
      provider: input.provider,
      method: result.redirect.method,
      url: result.redirect.url,
      fields: result.redirect.fields,
    };
  }

  /**
   * Asks the provider whether the payment completed and records the verdict.
   * Safe to call any number of times: a decided payment is returned as stored
   * without another provider call, and two simultaneous calls settle it once.
   * `expectedReferenceId` stops a caller from verifying someone else's payment.
   */
  async verify(
    session: RequestSession,
    paymentId: string,
    params: Readonly<Record<string, string>>,
    expectedReferenceId: string,
  ): Promise<PaymentVerification> {
    const stored = await this.repository.inSession(session, (tx) =>
      this.repository.findById(tx, paymentId),
    );
    if (!stored || stored.referenceId !== expectedReferenceId) {
      throw new NotFoundException('Payment was not found');
    }
    if (stored.status !== 'initiated') return toVerification(stored);

    const provider = this.providerFor(stored.provider);
    const verdict = await this.callProvider(() =>
      provider.verify({
        providerRef: stored.providerRef,
        amountPaisa: stored.amountPaisa,
        params,
      }),
    );
    if (verdict.outcome === 'pending') return toVerification(stored);
    const decision = verdict.outcome;

    try {
      return await this.repository.inSession(session, async (tx) => {
        const locked = await this.repository.lockById(tx, paymentId);
        if (!locked) throw new NotFoundException('Payment was not found');
        if (locked.status !== 'initiated') return toVerification(locked);
        const settled = await this.repository.settle(tx, paymentId, {
          status: decision,
          providerTransactionId: verdict.providerTransactionId,
          raw: verdict.raw,
          at: new Date(),
        });
        return toVerification(settled ?? locked);
      });
    } catch (error) {
      if (postgresErrorCode(error) === PG_UNIQUE_VIOLATION) {
        // The provider transaction already settled another payment.
        this.logger.warn(
          `Payment ${paymentId}: provider transaction already used by another payment`,
        );
        throw new ConflictException(
          'This provider transaction belongs to another payment',
        );
      }
      throw error;
    }
  }

  /**
   * Payment state per reference, for lists: `verified` when any attempt was
   * verified, else the latest attempt's status, else `unpaid`.
   */
  async statusByReference(
    session: RequestSession,
    referenceIds: readonly string[],
  ): Promise<Map<string, ReferencePaymentStatus>> {
    const rows = await this.repository.inSession(session, (tx) =>
      this.repository.listForReferences(tx, referenceIds),
    );
    const result = new Map<string, ReferencePaymentStatus>(
      referenceIds.map((id) => [id, 'unpaid']),
    );
    const decided = new Set<string>();
    for (const row of rows) {
      if (decided.has(row.referenceId)) continue;
      const status = row.status as PaymentStatus;
      // Rows arrive newest first: the first one seen is the latest attempt.
      if (result.get(row.referenceId) === 'unpaid') {
        result.set(row.referenceId, status);
      }
      if (status === 'verified') {
        result.set(row.referenceId, 'verified');
        decided.add(row.referenceId);
      }
    }
    return result;
  }

  private providerFor(name: string): PaymentProvider {
    const provider = isProviderName(name)
      ? this.providers.get(name)
      : undefined;
    if (!provider) throw new NotFoundException('Unknown payment provider');
    return provider;
  }

  /** Provider failures become 503 (not configured) or 502 (unreachable / refused). */
  private async callProvider<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (error) {
      if (error instanceof PaymentProviderError) {
        if (error.kind === 'not_configured') {
          throw new ServiceUnavailableException(
            'This payment method is not available right now',
          );
        }
        this.logger.warn(error.message);
        throw new BadGatewayException(
          'The payment provider could not process the request. Try again shortly.',
        );
      }
      throw error;
    }
  }
}

function toVerification(row: StoredPayment): PaymentVerification {
  return {
    paymentId: row.id,
    referenceId: row.referenceId,
    provider: isProviderName(row.provider) ? row.provider : 'esewa',
    amountPaisa: row.amountPaisa,
    currency: row.currency,
    status: row.status as PaymentStatus,
    verifiedAt: row.verifiedAt,
  };
}
