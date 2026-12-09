import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { AuditLogsService, type AuditRequestContext } from '../audit-logs';
import {
  PERMISSION_DENIED,
  PermissionService,
  PlatformPermission,
  type PlatformPermissionKey,
} from '../authorization';
import type { AuthenticatedUser } from '../common/types';
import {
  PG_UNIQUE_VIOLATION,
  postgresErrorCode,
} from '../common/utils/postgres-error.util';
import { decodeKeysetCursor, pageOf } from '../common/utils/keyset-cursor.util';
import { PaymentsService } from '../payments';
import { PlatformBusinessesService } from '../platform/platform-businesses.service';
import { requirePlatformUserId } from '../platform/utils/platform-user-id.util';
import type { MailJob } from '../jobs/email';
import type { ListPlatformServiceRequestsQueryDto } from './dto/list-service-requests-query.dto';
import { ServiceRequestsRepository } from './service-requests.repository';
import {
  isRevokeKind,
  type BranchCreatePayload,
  type BranchRevokePayload,
  type ServiceRequestKind,
  type ServiceRequestTransaction,
  type ServiceRequestView,
  type TerminalCreatePayload,
  type TerminalRevokePayload,
} from './types';
import {
  needsPaymentLookup,
  toServiceRequestView,
  type ServiceRequestRow,
} from './utils/service-request-view.util';

/** The platform permission a kind needs on top of `request:review`. */
const KIND_PERMISSION: Partial<
  Record<ServiceRequestKind, PlatformPermissionKey>
> = {
  branch_create: PlatformPermission.BRANCH_CREATE,
  terminal_create: PlatformPermission.TERMINAL_CREATE,
};

type Committed = { view: ServiceRequestView; mailJobs: MailJob[] };

/**
 * Platform staff side of service requests: list and read them, provision paid
 * creation requests, approve revocations, reject. Every transition runs in one
 * transaction on the locked request row, so repeating a call (or two staff members
 * acting at once) never provisions or revokes twice.
 */
@Injectable()
export class PlatformServiceRequestsService {
  private readonly logger = new Logger(PlatformServiceRequestsService.name);

  constructor(
    private readonly repository: ServiceRequestsRepository,
    private readonly payments: PaymentsService,
    private readonly auditLogs: AuditLogsService,
    private readonly platformBusinesses: PlatformBusinessesService,
    private readonly permissions: PermissionService,
  ) {}

  async list(
    user: AuthenticatedUser | undefined,
    query: ListPlatformServiceRequestsQueryDto,
  ) {
    const platformUserId = requirePlatformUserId(user);
    const scope = {
      list: 'platform-service-requests',
      kind: query.kind ?? null,
      status: query.status ?? null,
      paid: query.paid ?? null,
    };
    const cursor = query.cursor
      ? decodeKeysetCursor(query.cursor, scope)
      : null;
    return this.guarded('Request list', async () => {
      const rows = await this.repository.inPlatformTransaction(
        platformUserId,
        (tx) =>
          this.repository.listPage(tx, {
            kind: query.kind,
            status: query.status,
            paid: query.paid,
            cursor,
            limit: query.limit,
          }),
      );
      const page = pageOf(rows, query.limit, scope);
      return {
        items: await this.toViews(platformUserId, page.items),
        nextCursor: page.nextCursor,
      };
    });
  }

  async get(
    user: AuthenticatedUser | undefined,
    requestId: string,
  ): Promise<ServiceRequestView> {
    const platformUserId = requirePlatformUserId(user);
    return this.guarded('Request lookup', async () => {
      const row = await this.repository.inPlatformTransaction(
        platformUserId,
        (tx) => this.repository.findView(tx, requestId),
      );
      if (!row) throw new NotFoundException('Request was not found');
      const [view] = await this.toViews(platformUserId, [row]);
      if (!view) throw new NotFoundException('Request was not found');
      return view;
    });
  }

  /**
   * Creates the branch or terminals of a paid request, once. Needs
   * `platform:service-request:review` (route) and the kind's own permission
   * (`platform:branch:create` / `platform:terminal:create`, checked here).
   * 402 while unpaid, 409 in any other state; a provisioned request replays its
   * stored view without touching anything.
   */
  async provision(
    user: AuthenticatedUser | undefined,
    requestId: string,
    auditContext: AuditRequestContext = {},
  ): Promise<ServiceRequestView> {
    const platformUserId = requirePlatformUserId(user);
    let committed: Committed;
    try {
      committed = await this.repository.inPlatformTransaction(
        platformUserId,
        async (tx): Promise<Committed> => {
          const request = await this.repository.lockView(tx, requestId);
          if (!request) throw new NotFoundException('Request was not found');
          const kind = request.kind as ServiceRequestKind;
          if (isRevokeKind(kind)) {
            throw new ConflictException(
              'Revocation requests are approved, not provisioned',
            );
          }
          this.assertKindPermission(user, kind);
          if (request.status === 'provisioned') {
            return {
              view: toServiceRequestView(request, undefined),
              mailJobs: [],
            };
          }
          if (request.status === 'awaiting_payment') {
            throw new HttpException(
              'The request has not been paid yet',
              HttpStatus.PAYMENT_REQUIRED,
            );
          }
          if (request.status !== 'paid') {
            throw new ConflictException(
              `A ${request.status} request cannot be provisioned`,
            );
          }

          const created =
            kind === 'branch_create'
              ? await this.createBranch(
                  tx,
                  request,
                  platformUserId,
                  auditContext,
                )
              : await this.addTerminals(
                  tx,
                  request,
                  platformUserId,
                  auditContext,
                );
          const at = new Date();
          const marked = await this.repository.markFulfilled(tx, {
            requestId,
            status: 'provisioned',
            platformUserId,
            branchId: created.branchId,
            result: {
              branchId: created.branchId,
              terminalIds: created.terminalIds,
            },
            at,
          });
          if (!marked) throw new ConflictException('The request changed');
          await this.auditLogs.insertPlatformEvent(tx, {
            ...auditContext,
            platformUserId,
            businessId: request.businessId,
            action: 'service_request.provisioned',
            responseStatus: 200,
            metadata: {
              serviceRequestId: requestId,
              kind,
              branchId: created.branchId,
              terminalIds: created.terminalIds,
            },
          });
          return {
            view: await this.viewIn(tx, requestId),
            mailJobs: created.mailJobs,
          };
        },
      );
    } catch (error) {
      if (postgresErrorCode(error) === PG_UNIQUE_VIOLATION) {
        throw new ConflictException(
          'A branch with this code already exists for the business',
        );
      }
      throw this.asHttp('Provisioning', error);
    }
    await this.platformBusinesses.dispatchMail(
      committed.mailJobs,
      'service_request.provisioned',
    );
    return committed.view;
  }

  /**
   * Executes a revocation request that is ready for review (`paid`): the terminal
   * is revoked, or the branch deactivated with all its terminals revoked, and the
   * request becomes `completed`. Replays safely.
   */
  async approveRevoke(
    user: AuthenticatedUser | undefined,
    requestId: string,
    auditContext: AuditRequestContext = {},
  ): Promise<ServiceRequestView> {
    const platformUserId = requirePlatformUserId(user);
    try {
      return await this.repository.inPlatformTransaction(
        platformUserId,
        async (tx) => {
          const request = await this.repository.lockView(tx, requestId);
          if (!request) throw new NotFoundException('Request was not found');
          const kind = request.kind as ServiceRequestKind;
          if (!isRevokeKind(kind)) {
            throw new ConflictException(
              'Only revocation requests can be approved here',
            );
          }
          if (request.status === 'completed') {
            return toServiceRequestView(request, undefined);
          }
          if (request.status !== 'paid') {
            throw new ConflictException(
              `A ${request.status} request cannot be approved`,
            );
          }

          let targetId: string;
          let outcome: 'ok' | 'not_found' | 'forbidden';
          if (kind === 'terminal_revoke') {
            const payload = request.payload as TerminalRevokePayload;
            targetId = payload.terminalId;
            outcome = await this.repository.platformRevokeTerminal(
              tx,
              request.businessId,
              targetId,
            );
          } else {
            const payload = request.payload as BranchRevokePayload;
            targetId = payload.branchId;
            outcome = await this.repository.platformRevokeBranch(
              tx,
              request.businessId,
              targetId,
            );
          }
          if (outcome === 'forbidden') {
            throw new ForbiddenException(PERMISSION_DENIED);
          }
          if (outcome === 'not_found') {
            throw new ConflictException(
              'The terminal or branch no longer exists',
            );
          }

          const marked = await this.repository.markFulfilled(tx, {
            requestId,
            status: 'completed',
            platformUserId,
            branchId: null,
            result:
              kind === 'terminal_revoke'
                ? { terminalId: targetId }
                : { branchId: targetId },
            at: new Date(),
          });
          if (!marked) throw new ConflictException('The request changed');
          const target =
            kind === 'terminal_revoke'
              ? { terminalId: targetId }
              : { branchId: targetId };
          await this.auditLogs.insertPlatformEvent(tx, {
            ...auditContext,
            platformUserId,
            businessId: request.businessId,
            action:
              kind === 'terminal_revoke'
                ? 'terminal.revoked'
                : 'branch.revoked',
            responseStatus: 200,
            metadata: { serviceRequestId: requestId, ...target },
          });
          await this.auditLogs.insertPlatformEvent(tx, {
            ...auditContext,
            platformUserId,
            businessId: request.businessId,
            action: 'service_request.revoke_approved',
            responseStatus: 200,
            metadata: { serviceRequestId: requestId, kind, ...target },
          });
          return this.viewIn(tx, requestId);
        },
      );
    } catch (error) {
      throw this.asHttp('Revocation', error);
    }
  }

  /**
   * Rejects a request that is awaiting payment or paid. A paid request was
   * already charged: the audit trail records `refundRequired` and the refund is
   * made by hand with the provider.
   */
  async reject(
    user: AuthenticatedUser | undefined,
    requestId: string,
    notes: string,
    auditContext: AuditRequestContext = {},
  ): Promise<ServiceRequestView> {
    const platformUserId = requirePlatformUserId(user);
    try {
      return await this.repository.inPlatformTransaction(
        platformUserId,
        async (tx) => {
          const request = await this.repository.lockView(tx, requestId);
          if (!request) throw new NotFoundException('Request was not found');
          if (request.status === 'rejected') {
            return toServiceRequestView(request, undefined);
          }
          if (
            request.status !== 'awaiting_payment' &&
            request.status !== 'paid'
          ) {
            throw new ConflictException(
              `A ${request.status} request cannot be rejected`,
            );
          }
          const marked = await this.repository.markRejected(tx, {
            requestId,
            platformUserId,
            notes,
            at: new Date(),
          });
          if (!marked) throw new ConflictException('The request changed');
          await this.auditLogs.insertPlatformEvent(tx, {
            ...auditContext,
            platformUserId,
            businessId: request.businessId,
            action: 'service_request.rejected',
            responseStatus: 200,
            metadata: {
              serviceRequestId: requestId,
              kind: request.kind,
              refundRequired: request.paidAt !== null,
            },
          });
          return this.viewIn(tx, requestId);
        },
      );
    } catch (error) {
      throw this.asHttp('Rejection', error);
    }
  }

  private async createBranch(
    tx: ServiceRequestTransaction,
    request: ServiceRequestRow,
    platformUserId: string,
    auditContext: AuditRequestContext,
  ) {
    const { branch } = request.payload as BranchCreatePayload;
    const created = await this.platformBusinesses.createBranchInTransaction(
      tx,
      {
        businessId: request.businessId,
        name: branch.name,
        code: branch.code,
        address: branch.address ?? null,
        contactNumber: branch.contactNumber ?? null,
        terminalNames: branch.terminalNames,
        platformUserId,
        auditContext,
      },
    );
    return {
      branchId: created.branch.id,
      terminalIds: created.terminals.map((terminal) => terminal.id),
      mailJobs: created.mailJobs,
    };
  }

  private async addTerminals(
    tx: ServiceRequestTransaction,
    request: ServiceRequestRow,
    platformUserId: string,
    auditContext: AuditRequestContext,
  ) {
    const payload = request.payload as TerminalCreatePayload;
    const created = await this.platformBusinesses.addTerminalsInTransaction(
      tx,
      {
        businessId: request.businessId,
        branchId: payload.branchId,
        terminalNames: payload.terminalNames,
        platformUserId,
        auditContext,
      },
    );
    return {
      branchId: payload.branchId,
      terminalIds: created.terminals.map((terminal) => terminal.id),
      mailJobs: [] as MailJob[],
    };
  }

  private assertKindPermission(
    user: AuthenticatedUser | undefined,
    kind: ServiceRequestKind,
  ): void {
    const required = KIND_PERMISSION[kind];
    if (
      !user ||
      !required ||
      !this.permissions.platformHasAll(user, [required])
    ) {
      throw new ForbiddenException(PERMISSION_DENIED);
    }
  }

  private async viewIn(
    tx: ServiceRequestTransaction,
    requestId: string,
  ): Promise<ServiceRequestView> {
    const row = await this.repository.findView(tx, requestId);
    if (!row) throw new NotFoundException('Request was not found');
    return toServiceRequestView(row, undefined);
  }

  private async toViews(
    platformUserId: string,
    rows: readonly ServiceRequestRow[],
  ): Promise<ServiceRequestView[]> {
    const attempts = await this.payments.statusByReference(
      { isPlatform: true, platformUserId },
      rows.filter(needsPaymentLookup).map((row) => row.id),
    );
    return rows.map((row) => toServiceRequestView(row, attempts.get(row.id)));
  }

  /** Lets HttpExceptions through; any other failure becomes one logged 503. */
  private async guarded<T>(what: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      throw this.asHttp(what, error);
    }
  }

  private asHttp(what: string, error: unknown): HttpException {
    if (error instanceof HttpException) return error;
    this.logger.error(
      `${what} failed`,
      error instanceof Error ? error.stack : undefined,
    );
    return new ServiceUnavailableException(
      `${what} is temporarily unavailable`,
    );
  }
}
