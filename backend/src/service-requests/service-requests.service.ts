import {
  ConflictException,
  HttpException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { AuditLogsService, type AuditRequestContext } from '../audit-logs';
import {
  PG_UNIQUE_VIOLATION,
  postgresErrorCode,
} from '../common/utils/postgres-error.util';
import { decodeKeysetCursor, pageOf } from '../common/utils/keyset-cursor.util';
import { paymentConfig } from '../config';
import type { RequestSession } from '../database/database.types';
import {
  PaymentsService,
  type InitiatedPayment,
  type PaymentProviderName,
  type PaymentStatus,
} from '../payments';
import type { ListServiceRequestsQueryDto } from './dto/list-service-requests-query.dto';
import { PricingRepository } from './pricing.repository';
import { ServiceRequestIdempotencyService } from './service-request-idempotency.service';
import { ServiceRequestsRepository } from './service-requests.repository';
import {
  isRevokeKind,
  type CreateServiceRequestInput,
  type PriceList,
  type ServiceRequestPayload,
  type ServiceRequestTransaction,
  type ServiceRequestView,
} from './types';
import { computeAmountPaisa } from './utils/service-request-amount.util';
import { businessSession } from './utils/business-session.util';
import {
  needsPaymentLookup,
  toServiceRequestView,
  type ServiceRequestRow,
} from './utils/service-request-view.util';

const CREATE_OPERATION = 'service-requests.create';
const PAYMENT_OPERATION = 'service-requests.payment';

const KIND_DESCRIPTIONS = {
  branch_create: 'New branch',
  terminal_create: 'Additional terminals',
  terminal_revoke: 'Terminal revocation',
  branch_revoke: 'Branch revocation',
} as const;

export type PaymentVerificationResult = {
  payment: { id: string; status: PaymentStatus };
  request: ServiceRequestView;
};

/**
 * What a business does with its service requests: ask for a new branch,
 * terminals or a revocation, pay for it, watch it, cancel it. Prices and amounts
 * are decided here on the server; a request becomes `paid` only from a payment
 * the payments module verified with the provider.
 */
@Injectable()
export class ServiceRequestsService {
  private readonly logger = new Logger(ServiceRequestsService.name);

  constructor(
    private readonly repository: ServiceRequestsRepository,
    private readonly pricing: PricingRepository,
    private readonly payments: PaymentsService,
    private readonly idempotency: ServiceRequestIdempotencyService,
    private readonly auditLogs: AuditLogsService,
    @Inject(paymentConfig.KEY)
    private readonly config: ConfigType<typeof paymentConfig>,
  ) {}

  async getPricing(businessId: string, user: RequestSession) {
    const session = businessSession(user, businessId);
    return this.guarded('Price list', async () => {
      const rows = await this.pricing.inSession(session, (tx) =>
        this.pricing.list(tx),
      );
      return {
        items: rows.map(({ item, amountPaisa, currency }) => ({
          item,
          amountPaisa,
          currency,
        })),
      };
    });
  }

  async create(
    businessId: string,
    input: CreateServiceRequestInput,
    user: RequestSession,
    idempotencyKey: string,
    auditContext: AuditRequestContext = {},
  ): Promise<ServiceRequestView> {
    const session = businessSession(user, businessId);
    const state = await this.idempotency.begin<ServiceRequestView>(
      session.userId,
      CREATE_OPERATION,
      businessId,
      idempotencyKey,
      input,
    );
    if (state.kind === 'replay') return state.response;

    try {
      const view = await this.guarded('Request creation', async () => {
        try {
          return await this.repository.inSession(session, (tx) =>
            this.createInTransaction(tx, session, input, auditContext),
          );
        } catch (error) {
          if (postgresErrorCode(error) === PG_UNIQUE_VIOLATION) {
            throw new ConflictException(
              input.kind === 'branch_create'
                ? 'A request for this branch code is already open'
                : 'An open revocation request already exists for this target',
            );
          }
          throw error;
        }
      });
      await this.idempotency.complete(state, view);
      return view;
    } finally {
      await this.idempotency.release(state);
    }
  }

  async list(
    businessId: string,
    user: RequestSession,
    query: ListServiceRequestsQueryDto,
  ) {
    const session = businessSession(user, businessId);
    const scope = {
      list: 'service-requests',
      businessId,
      kind: query.kind ?? null,
      status: query.status ?? null,
    };
    const cursor = query.cursor
      ? decodeKeysetCursor(query.cursor, scope)
      : null;
    return this.guarded('Request list', async () => {
      const rows = await this.repository.inSession(session, (tx) =>
        this.repository.listPage(tx, {
          businessId,
          kind: query.kind,
          status: query.status,
          cursor,
          limit: query.limit,
        }),
      );
      const page = pageOf(rows, query.limit, scope);
      const views = await this.toViews(session, page.items);
      return { items: views, nextCursor: page.nextCursor };
    });
  }

  async get(
    businessId: string,
    requestId: string,
    user: RequestSession,
  ): Promise<ServiceRequestView> {
    const session = businessSession(user, businessId);
    return this.guarded('Request lookup', async () => {
      const row = await this.repository.inSession(session, (tx) =>
        this.repository.findView(tx, requestId, businessId),
      );
      if (!row) throw new NotFoundException('Request was not found');
      const [view] = await this.toViews(session, [row]);
      if (!view) throw new NotFoundException('Request was not found');
      return view;
    });
  }

  /** Only a request that still waits for payment can be cancelled; repeating is ok. */
  async cancel(
    businessId: string,
    requestId: string,
    user: RequestSession,
    auditContext: AuditRequestContext = {},
  ): Promise<ServiceRequestView> {
    const session = businessSession(user, businessId);
    const cancelled = await this.guarded('Request cancellation', () =>
      this.repository.inSession(session, async (tx) => {
        const current = await this.repository.findView(
          tx,
          requestId,
          businessId,
        );
        if (!current) throw new NotFoundException('Request was not found');
        if (current.status === 'cancelled') return current;
        if (current.status !== 'awaiting_payment') {
          throw new ConflictException(
            'Only a request that is awaiting payment can be cancelled',
          );
        }
        const done = await this.repository.markCancelled(
          tx,
          requestId,
          new Date(),
        );
        if (!done) {
          // Paid or cancelled between the read and the update.
          throw new ConflictException('The request can no longer be cancelled');
        }
        await this.auditLogs.insertUserEvent(tx, {
          ...auditContext,
          userId: session.userId,
          businessId,
          eventType: 'SERVICE_REQUEST_CANCELLED',
          responseStatus: 200,
          metadata: { requestId, kind: current.kind },
        });
        const after = await this.repository.findView(tx, requestId, businessId);
        if (!after) throw new NotFoundException('Request was not found');
        return after;
      }),
    );
    return toServiceRequestView(cancelled, undefined);
  }

  /** Starts a payment attempt and returns where to send the payer. */
  async initiatePayment(
    businessId: string,
    requestId: string,
    provider: PaymentProviderName,
    user: RequestSession,
    idempotencyKey: string,
    auditContext: AuditRequestContext = {},
  ): Promise<InitiatedPayment> {
    const session = businessSession(user, businessId);
    const state = await this.idempotency.begin<InitiatedPayment>(
      session.userId,
      PAYMENT_OPERATION,
      `${businessId}:${requestId}`,
      idempotencyKey,
      { provider },
    );
    if (state.kind === 'replay') return state.response;

    try {
      const returnBaseUrl = this.config.returnBaseUrl;
      if (!returnBaseUrl) {
        throw new ServiceUnavailableException(
          'Online payment is not configured',
        );
      }
      const row = await this.guarded('Payment start', () =>
        this.repository.inSession(session, (tx) =>
          this.repository.findView(tx, requestId, businessId),
        ),
      );
      if (!row) throw new NotFoundException('Request was not found');
      if (isRevokeKind(row.kind as ServiceRequestView['kind'])) {
        throw new ConflictException('This request does not need a payment');
      }
      if (row.status !== 'awaiting_payment' || row.amountPaisa <= 0) {
        throw new ConflictException(
          'Only a request that is awaiting payment can be paid',
        );
      }
      const attempts = await this.payments.statusByReference(session, [row.id]);
      if (attempts.get(row.id) === 'verified') {
        throw new ConflictException(
          'A payment for this request was already completed. Confirm it instead of paying again.',
        );
      }

      const payment = await this.payments.initiate(session, {
        referenceId: row.id,
        amountPaisa: row.amountPaisa,
        currency: 'NPR',
        provider,
        description: `Fortis POS: ${KIND_DESCRIPTIONS[row.kind as keyof typeof KIND_DESCRIPTIONS] ?? 'Service request'}`,
        returnUrl: (paymentId) =>
          `${returnBaseUrl}/payments/${provider}/return?requestId=${row.id}&paymentId=${paymentId}`,
      });
      await this.auditLogs.logUserEvent(session, {
        ...auditContext,
        userId: session.userId,
        businessId,
        eventType: 'PAYMENT_INITIATED',
        responseStatus: 200,
        metadata: {
          requestId,
          paymentId: payment.paymentId,
          provider,
          amountPaisa: row.amountPaisa,
        },
      });
      await this.idempotency.complete(state, payment);
      return payment;
    } finally {
      await this.idempotency.release(state);
    }
  }

  /**
   * Confirms a payment with the provider and, when the provider verified exactly
   * the amount stored on this request, marks the request paid. The return
   * parameters are only hints: the payments module decides. Safe to repeat; a
   * repeat also repairs a request whose payment verified but was not marked paid.
   */
  async verifyPayment(
    businessId: string,
    requestId: string,
    paymentId: string,
    params: Readonly<Record<string, string>>,
    user: RequestSession,
    auditContext: AuditRequestContext = {},
  ): Promise<PaymentVerificationResult> {
    const session = businessSession(user, businessId);
    const request = await this.guarded('Payment lookup', () =>
      this.repository.inSession(session, (tx) =>
        this.repository.findView(tx, requestId, businessId),
      ),
    );
    if (!request) throw new NotFoundException('Request was not found');

    const verification = await this.payments.verify(
      session,
      paymentId,
      params,
      request.id,
    );

    if (verification.status === 'verified') {
      if (
        verification.amountPaisa !== request.amountPaisa ||
        verification.currency !== request.currency
      ) {
        this.logger.error(
          `Payment ${paymentId} verified for ${verification.amountPaisa} but request ${requestId} costs ${request.amountPaisa}`,
        );
        throw new ConflictException(
          'The verified payment does not match the request amount',
        );
      }
      await this.guarded('Payment confirmation', () =>
        this.repository.inSession(session, async (tx) => {
          const current = await this.repository.findView(
            tx,
            requestId,
            businessId,
          );
          if (!current) throw new NotFoundException('Request was not found');
          if (current.status === 'awaiting_payment') {
            const marked = await this.repository.markPaid(
              tx,
              requestId,
              verification.verifiedAt ?? new Date(),
            );
            if (marked) {
              await this.auditLogs.insertUserEvent(tx, {
                ...auditContext,
                userId: session.userId,
                businessId,
                eventType: 'PAYMENT_VERIFIED',
                responseStatus: 200,
                metadata: {
                  requestId,
                  paymentId,
                  provider: verification.provider,
                  amountPaisa: verification.amountPaisa,
                },
              });
            }
          } else if (
            current.status === 'cancelled' ||
            current.status === 'rejected'
          ) {
            // Money arrived for a closed request: needs a manual refund.
            this.logger.warn(
              `Payment ${paymentId} verified for ${current.status} request ${requestId}; refund manually`,
            );
          }
        }),
      );
    }

    const row = await this.guarded('Payment lookup', () =>
      this.repository.inSession(session, (tx) =>
        this.repository.findView(tx, requestId, businessId),
      ),
    );
    if (!row) throw new NotFoundException('Request was not found');
    return {
      payment: { id: verification.paymentId, status: verification.status },
      request: toServiceRequestView(row, verification.status),
    };
  }

  private async createInTransaction(
    tx: ServiceRequestTransaction,
    session: RequestSession & { userId: string; businessId: string },
    input: CreateServiceRequestInput,
    auditContext: AuditRequestContext,
  ): Promise<ServiceRequestView> {
    const { businessId, userId } = session;
    const prices = await this.loadPrices(tx);
    const plan = await this.plan(tx, businessId, input);
    const amountPaisa = computeAmountPaisa(input, prices);
    const revoke = isRevokeKind(input.kind);

    const inserted = await this.repository.insert(tx, {
      businessId,
      requestedBy: userId,
      kind: input.kind,
      // Revocations are free: "paid" means "ready for platform review".
      status: revoke ? 'paid' : 'awaiting_payment',
      payload: plan.payload,
      branchCode: plan.branchCode,
      targetId: plan.targetId,
      branchId: plan.branchId,
      amountPaisa,
      currency: 'NPR',
      priceSnapshot: prices,
    });
    if (!inserted) throw new Error('Service request could not be created');

    await this.auditLogs.insertUserEvent(tx, {
      ...auditContext,
      userId,
      businessId,
      eventType: 'SERVICE_REQUEST_CREATED',
      responseStatus: 201,
      metadata: { requestId: inserted.id, kind: input.kind, amountPaisa },
    });

    const row = await this.repository.findView(tx, inserted.id, businessId);
    if (!row) throw new Error('Service request could not be read back');
    return toServiceRequestView(row, undefined);
  }

  /** Checks what the request points at and returns the data to store with it. */
  private async plan(
    tx: ServiceRequestTransaction,
    businessId: string,
    input: CreateServiceRequestInput,
  ): Promise<{
    payload: ServiceRequestPayload;
    branchCode: string | null;
    targetId: string | null;
    branchId: string | null;
  }> {
    switch (input.kind) {
      case 'branch_create': {
        const { name, address, contactNumber, terminalNames } =
          input.payload.branch;
        const code = input.payload.branch.code.toUpperCase();
        if (await this.repository.branchCodeExists(tx, businessId, code)) {
          throw new ConflictException('A branch with this code already exists');
        }
        return {
          payload: {
            branch: {
              name,
              code,
              ...(address ? { address } : {}),
              ...(contactNumber ? { contactNumber } : {}),
              terminalNames,
            },
          },
          branchCode: code,
          targetId: null,
          branchId: null,
        };
      }
      case 'terminal_create': {
        const branch = await this.repository.findBranch(
          tx,
          businessId,
          input.payload.branchId,
        );
        if (!branch) throw new NotFoundException('Branch was not found');
        if (!branch.isActive) {
          throw new ConflictException('Branch is not active');
        }
        return {
          payload: { ...input.payload, branchName: branch.name },
          branchCode: null,
          targetId: null,
          branchId: branch.id,
        };
      }
      case 'terminal_revoke': {
        const terminal = await this.repository.findTerminal(
          tx,
          businessId,
          input.payload.terminalId,
        );
        if (!terminal) throw new NotFoundException('Terminal was not found');
        if (terminal.status === 'revoked') {
          throw new ConflictException('Terminal is already revoked');
        }
        return {
          payload: { ...input.payload, terminalName: terminal.name },
          branchCode: null,
          targetId: terminal.id,
          branchId: terminal.branchId,
        };
      }
      case 'branch_revoke': {
        const branch = await this.repository.findBranch(
          tx,
          businessId,
          input.payload.branchId,
        );
        if (!branch) throw new NotFoundException('Branch was not found');
        if (!branch.isActive) {
          throw new ConflictException('Branch is already revoked');
        }
        return {
          payload: { ...input.payload, branchName: branch.name },
          branchCode: null,
          targetId: branch.id,
          branchId: branch.id,
        };
      }
    }
  }

  private async loadPrices(tx: ServiceRequestTransaction): Promise<PriceList> {
    const rows = await this.pricing.list(tx);
    const branch = rows.find((row) => row.item === 'branch');
    const terminal = rows.find((row) => row.item === 'terminal');
    if (!branch || !terminal) {
      throw new Error('The price list is incomplete');
    }
    return { branch: branch.amountPaisa, terminal: terminal.amountPaisa };
  }

  /** Views for a page of rows, with one batched lookup of payment attempts. */
  private async toViews(
    session: RequestSession,
    rows: readonly ServiceRequestRow[],
  ): Promise<ServiceRequestView[]> {
    const attempts = await this.payments.statusByReference(
      session,
      rows.filter(needsPaymentLookup).map((row) => row.id),
    );
    return rows.map((row) => toServiceRequestView(row, attempts.get(row.id)));
  }

  /** Lets HttpExceptions through; any other failure becomes one logged 503. */
  private async guarded<T>(what: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        `${what} failed`,
        error instanceof Error ? error.stack : undefined,
      );
      throw new ServiceUnavailableException(
        `${what} is temporarily unavailable`,
      );
    }
  }
}
