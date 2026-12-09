import {
  ConflictException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AuditLogsService, type AuditRequestContext } from '../audit-logs';
import {
  PG_UNIQUE_VIOLATION,
  postgresErrorCode,
} from '../common/utils/postgres-error.util';
import { RedisService } from '../redis/redis.service';
import { EmailProducer, type MailJob } from '../jobs/email';
import type { ProvisionBusinessDto } from './dto/provision-business.dto';
import {
  EMPTY_TERMINAL_COUNTS,
  PlatformBusinessesRepository,
} from './platform-businesses.repository';
import type { PlatformTransaction } from './types';

const PROVISION_OPERATION = 'platform.businesses.create';
const BRANCH_MANAGER_ROLE = 'branch-manager';
const IDEMPOTENCY_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const IDEMPOTENCY_TTL_SECONDS = IDEMPOTENCY_TTL_MS / 1000;
const IDEMPOTENCY_LOCK_TTL_SECONDS = 5 * 60;
const REDEMPTION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Platform-staff operations on businesses: read, list, provision. Branches and
 * terminals are created only by the `*InTransaction` methods, which the service
 * request provisioning calls after a request was paid.
 */
@Injectable()
export class PlatformBusinessesService {
  private readonly logger = new Logger(PlatformBusinessesService.name);

  constructor(
    private readonly repository: PlatformBusinessesRepository,
    private readonly redis: RedisService,
    private readonly auditLogs: AuditLogsService,
    private readonly emailProducer: EmailProducer,
  ) {}

  async getBusinessDetails(businessId: string, platformUserId: string) {
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const businessRow = await this.repository.findBusiness(tx, businessId);
      if (!businessRow) {
        throw new NotFoundException('Business was not found');
      }

      const businessBranches = await this.repository.listBranches(
        tx,
        businessId,
      );
      const membershipRows = await this.repository.listMemberships(
        tx,
        businessId,
      );

      const countsByBranch = await this.repository.countTerminalsByBranch(
        tx,
        businessId,
      );
      const managerByBranch = new Map<string, string>();
      for (const membership of membershipRows) {
        const name = membership.user?.name;
        if (
          membership.isActive &&
          membership.branchId &&
          membership.role?.name === BRANCH_MANAGER_ROLE &&
          name &&
          !managerByBranch.has(membership.branchId)
        ) {
          managerByBranch.set(membership.branchId, name);
        }
      }

      return {
        business: businessRow,
        branches: businessBranches.map((branch) => ({
          ...branch,
          managerName: managerByBranch.get(branch.id) ?? null,
          terminalCounts:
            countsByBranch.get(branch.id) ?? EMPTY_TERMINAL_COUNTS,
        })),
        memberships: membershipRows,
      };
    });
  }

  async getBranchDetails(
    businessId: string,
    branchId: string,
    platformUserId: string,
  ) {
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const branchRow = await this.repository.findBranch(
        tx,
        businessId,
        branchId,
      );
      if (!branchRow) {
        throw new NotFoundException('Branch was not found for this business');
      }

      const branchTerminals = await this.repository.listBranchTerminals(
        tx,
        businessId,
        branchId,
      );
      const activeEmployees = await this.repository.listActiveBranchEmployees(
        tx,
        businessId,
        branchId,
      );

      const terminalCounts = {
        total: branchTerminals.length,
        active: branchTerminals.filter(
          (terminal) => terminal.status === 'active',
        ).length,
        inactive: branchTerminals.filter(
          (terminal) => terminal.status === 'inactive',
        ).length,
        maintenance: branchTerminals.filter(
          (terminal) => terminal.status === 'maintenance',
        ).length,
        revoked: branchTerminals.filter(
          (terminal) => terminal.status === 'revoked',
        ).length,
      };

      return {
        branch: branchRow,
        activeEmployeeCount: activeEmployees.length,
        activeEmployees,
        terminalCount: terminalCounts.total,
        terminalCounts,
        terminals: branchTerminals,
      };
    });
  }

  async listBusinesses(
    pagination: { page: number; limit: number },
    platformUserId: string,
  ) {
    return this.repository.inPlatformTransaction(platformUserId, async (tx) => {
      const total = await this.repository.countBusinesses(tx);
      const rows = await this.repository.listBusinessesPage(tx, {
        limit: pagination.limit,
        offset: (pagination.page - 1) * pagination.limit,
      });

      const ids = rows.map((row) => row.id);
      const branchCounts = await this.repository.countBranchesByBusiness(
        tx,
        ids,
      );
      const terminalCounts = await this.repository.countTerminalsByBusiness(
        tx,
        ids,
      );

      return {
        data: rows.map((row) => ({
          ...row,
          branchCount: branchCounts.get(row.id) ?? 0,
          terminalCounts: terminalCounts.get(row.id) ?? EMPTY_TERMINAL_COUNTS,
        })),
        pagination: {
          page: pagination.page,
          limit: pagination.limit,
          total,
          totalPages: Math.ceil(total / pagination.limit),
        },
      };
    });
  }

  /**
   * Creates a branch with its inactive terminals inside the caller's platform
   * transaction (used only when a paid `branch_create` service request is
   * provisioned, so the branch and the request status commit together). The owner
   * notification mails are returned; send them with `dispatchMail` after commit.
   */
  async createBranchInTransaction(
    tx: PlatformTransaction,
    input: {
      businessId: string;
      name: string;
      code: string;
      address: string | null;
      contactNumber: string | null;
      terminalNames: readonly string[];
      platformUserId: string;
      auditContext?: AuditRequestContext;
    },
  ) {
    const { businessId, platformUserId } = input;
    const name = input.name.trim();
    const code = input.code.trim().toUpperCase();
    const existingBusiness = await this.repository.findBusinessSummary(
      tx,
      businessId,
    );
    if (!existingBusiness) {
      throw new NotFoundException('Business was not found');
    }

    const branch = await this.repository.insertBranch(tx, {
      businessId,
      name,
      code,
      address: input.address,
      contactNumber: input.contactNumber,
    });
    if (!branch) throw new Error('Branch could not be created');

    const terminalValues = input.terminalNames.map((terminalName) => ({
      businessId,
      branchId: branch.id,
      name: terminalName.trim(),
      terminalCode: generateTerminalCode(),
      status: 'inactive',
    }));
    const createdTerminals = await this.repository.insertTerminals(
      tx,
      terminalValues,
    );
    if (createdTerminals.length !== terminalValues.length) {
      throw new Error('One or more terminals could not be created');
    }

    const owners = await this.repository.listActiveOwnerEmails(tx, businessId);
    if (owners.length === 0) {
      throw new ConflictException(
        'Business has no active owner to notify about the branch',
      );
    }

    const now = new Date();
    const mailJobs: MailJob[] = owners.map((owner) => ({
      id: randomUUID(),
      to: owner.email,
      subject: `New branch created for ${existingBusiness.displayName ?? 'your business'}`,
      template: 'branch-created',
      context: {
        businessName: existingBusiness.displayName ?? 'Your business',
        businessId,
        branchName: branch.name,
        branchId: branch.id,
        branchCode: code,
        address: input.address,
        contactNumber: input.contactNumber,
        terminals: createdTerminals.map(
          ({ id, name: terminalName, terminalCode }) => ({
            id,
            name: terminalName,
            terminalCode,
          }),
        ),
        homeUrl: '#',
      },
      correlationId: branch.id,
      createdAt: now.toISOString(),
    }));

    await this.auditLogs.insertPlatformEvent(tx, {
      ...input.auditContext,
      platformUserId,
      businessId,
      action: 'branch.created',
      responseStatus: 201,
      metadata: {
        branchId: branch.id,
        terminalIds: createdTerminals.map((terminal) => terminal.id),
      },
    });
    return {
      branch: { id: branch.id, name: branch.name },
      terminals: createdTerminals,
      mailJobs,
    };
  }

  /**
   * Adds inactive terminals to an active branch inside the caller's platform
   * transaction (used only when a paid `terminal_create` request is provisioned).
   */
  async addTerminalsInTransaction(
    tx: PlatformTransaction,
    input: {
      businessId: string;
      branchId: string;
      terminalNames: readonly string[];
      platformUserId: string;
      auditContext?: AuditRequestContext;
    },
  ) {
    const { businessId, branchId, platformUserId } = input;
    const branch = await this.repository.findBranch(tx, businessId, branchId);
    if (!branch) {
      throw new NotFoundException('Branch was not found for this business');
    }
    if (!branch.isActive) {
      throw new ConflictException('Branch is no longer active');
    }
    const terminalValues = input.terminalNames.map((terminalName) => ({
      businessId,
      branchId,
      name: terminalName.trim(),
      terminalCode: generateTerminalCode(),
      status: 'inactive',
    }));
    const created = await this.repository.insertTerminals(tx, terminalValues);
    if (created.length !== terminalValues.length) {
      throw new Error('One or more terminals could not be created');
    }
    await this.auditLogs.insertPlatformEvent(tx, {
      ...input.auditContext,
      platformUserId,
      businessId,
      action: 'terminals.created',
      responseStatus: 201,
      metadata: {
        branchId,
        terminalIds: created.map((terminal) => terminal.id),
      },
    });
    return { terminals: created };
  }

  async provisionBusiness(
    requestId: string,
    input: ProvisionBusinessDto,
    idempotencyKey: string,
    platformUserId: string,
    auditContext: AuditRequestContext = {},
  ) {
    const pan = input.pan.trim().toUpperCase();
    if (!pan) {
      throw new UnprocessableEntityException('A valid PAN is required');
    }
    const requestHash = createHash('sha256')
      .update(
        JSON.stringify({
          requestId,
          pan,
          ownerEmail: input.ownerEmail?.trim().toLowerCase() ?? null,
        }),
      )
      .digest('hex');
    const idempotencyKeyHash = createHash('sha256')
      .update(idempotencyKey)
      .digest('hex');
    const redisKey = `idempotency:${platformUserId}:${PROVISION_OPERATION}:${idempotencyKeyHash}`;
    const completedEntry = await this.readIdempotency(redisKey, requestHash);
    if (completedEntry) return completedEntry;
    const reservation = JSON.stringify({
      state: 'pending',
      requestHash,
      owner: randomUUID(),
    });
    let reserved: boolean;
    try {
      reserved = await this.redis.setIfAbsent(
        `${redisKey}:lock`,
        reservation,
        IDEMPOTENCY_LOCK_TTL_SECONDS,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Idempotency service is unavailable',
      );
    }
    if (!reserved) {
      const replay = await this.readIdempotency(redisKey, requestHash);
      if (replay) return replay;
      throw new ConflictException(
        'A request with this Idempotency-Key is in progress',
      );
    }

    const redeemCode = randomBytes(12).toString('hex').toUpperCase();
    const tokenHash = createHash('sha256').update(redeemCode).digest('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + REDEMPTION_TTL_MS);

    try {
      const provisioned = await this.repository.inPlatformTransaction(
        platformUserId,
        async (tx) => {
          const request = await this.repository.lockProvisioningRequest(
            tx,
            requestId,
          );
          if (!request) {
            throw new NotFoundException('Business request was not found');
          }
          if (request.status !== 'pending' || request.provisionedBusinessId) {
            throw new ConflictException(
              'Business request is not available for provisioning',
            );
          }
          const address = request.address;
          const documents = request.documents;
          if (
            !request.legalName.trim() ||
            !request.displayName.trim() ||
            !request.primaryContactName.trim() ||
            !request.primaryContactEmail.trim() ||
            !request.primaryContactPhone.trim() ||
            !address?.country?.trim() ||
            !address.city?.trim() ||
            !address.postalCode?.trim() ||
            !address.addressLine1?.trim() ||
            !documents?.panCard?.frontImage?.fileId ||
            !documents.panCard.frontImage.url ||
            !documents.panCard.backImage?.fileId ||
            !documents.panCard.backImage.url ||
            !documents.businessRegistrationCertificate?.fileId ||
            !documents.businessRegistrationCertificate.url
          ) {
            throw new UnprocessableEntityException(
              'Business request profile is incomplete or invalid',
            );
          }

          const existingBusiness = await this.repository.findBusinessIdByPan(
            tx,
            pan,
          );
          if (existingBusiness) {
            throw new ConflictException(
              'A business with this PAN is already registered',
            );
          }

          const ownerEmail =
            input.ownerEmail?.trim().toLowerCase() ??
            request.primaryContactEmail;
          if (!ownerEmail) {
            throw new UnprocessableEntityException(
              'An initial owner email is required',
            );
          }

          const createdBusiness = await this.repository.insertBusiness(tx, {
            legalName: request.legalName,
            displayName: request.displayName,
            pan,
            address: [
              request.address.addressLine1,
              request.address.addressLine2,
            ]
              .filter((line): line is string => Boolean(line))
              .join(', '),
            addressDetails: request.address,
            documents: request.documents,
            primaryContactNumber: request.primaryContactPhone,
            primaryContactEmail: request.primaryContactEmail,
            isActive: false,
            createdBy: platformUserId,
          });
          if (!createdBusiness) {
            throw new Error('Business could not be created');
          }

          const branch = await this.repository.insertMainBranch(tx, {
            businessId: createdBusiness.id,
            name: 'Main Branch',
            code: 'MAIN',
            address: request.address.addressLine1,
            contactNumber: request.primaryContactPhone,
          });
          if (!branch) throw new Error('Initial branch could not be created');

          const terminal = await this.repository.insertInitialTerminal(tx, {
            businessId: createdBusiness.id,
            branchId: branch.id,
            name: 'Initial Terminal',
            terminalCode: generateTerminalCode(),
            status: 'inactive',
          });
          if (!terminal)
            throw new Error('Initial terminal could not be created');

          await this.repository.markRequestApproved(tx, {
            requestId,
            platformUserId,
            businessId: createdBusiness.id,
            at: now,
          });

          await this.repository.insertOwnerRedemption(tx, {
            businessId: createdBusiness.id,
            requestId,
            emailNormalized: ownerEmail,
            tokenHash,
            expiresAt,
            createdByPlatformUserId: platformUserId,
          });

          const response = {
            message: `Business ${createdBusiness.displayName} has been verified. Redeem code has been sent to owner.`,
            businessId: createdBusiness.id,
            ownerActivationInvitationStatus: 'queued',
          };
          await this.auditLogs.insertPlatformEvent(tx, {
            ...auditContext,
            platformUserId,
            businessId: createdBusiness.id,
            provisioningRequestId: requestId,
            action: 'business.provisioned',
            responseStatus: 201,
            metadata: {
              panLastFour: pan.slice(-4),
              initialBranchId: branch.id,
              initialTerminalId: terminal.id,
            },
          });

          const mailJob: MailJob = {
            id: randomUUID(),
            to: ownerEmail,
            subject: 'Complete your Fortis business owner registration',
            template: 'redeem-code',
            context: {
              redeemCode,
              expiresAt: expiresAt.toISOString(),
              businessName: createdBusiness.displayName,
              businessId: createdBusiness.id,
              branchId: branch.id,
              terminalCode: terminal.terminalCode,
              homeUrl: '#',
            },
            correlationId: requestId,
            createdAt: now.toISOString(),
          };
          return { response, mailJob };
        },
      );
      const { response, mailJob } = provisioned;
      await this.dispatchMail([mailJob], 'business.provisioned');
      try {
        await this.redis.set(
          `${redisKey}:result`,
          JSON.stringify({ requestHash, response }),
          IDEMPOTENCY_TTL_SECONDS,
        );
      } catch {
        this.logger.warn(
          'Provisioning committed but Redis idempotency result could not be cached',
        );
      }
      return response;
    } catch (error) {
      if (postgresErrorCode(error) === PG_UNIQUE_VIOLATION) {
        throw new ConflictException(
          'Business request or PAN has already been provisioned',
        );
      }
      throw error;
    } finally {
      try {
        await this.redis.compareAndDelete(`${redisKey}:lock`, reservation);
      } catch {
        this.logger.warn('Could not release provisioning idempotency lock');
      }
    }
  }

  /**
   * Enqueues email after the transaction committed. A queue failure is logged and
   * does not fail the request: the data is saved and staff can resend.
   */
  async dispatchMail(jobs: readonly MailJob[], event: string): Promise<void> {
    for (const job of jobs) {
      try {
        await this.emailProducer.send(job);
      } catch (error) {
        this.logger.error(
          `Could not enqueue ${job.template} email after ${event} (correlationId=${job.correlationId ?? job.id})`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }

  private async readIdempotency(redisKey: string, requestHash: string) {
    let value: string | null;
    try {
      value = await this.redis.get(`${redisKey}:result`);
    } catch {
      throw new ServiceUnavailableException(
        'Idempotency service is unavailable',
      );
    }
    if (!value) return null;
    const entry = JSON.parse(value) as {
      requestHash: string;
      response: Record<string, unknown>;
    };
    if (entry.requestHash !== requestHash) {
      throw new ConflictException(
        'Idempotency-Key was already used with a different request',
      );
    }
    return entry.response;
  }
}

function generateTerminalCode(): string {
  return `POS-${randomBytes(8).toString('hex').toUpperCase()}`;
}
