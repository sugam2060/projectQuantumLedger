import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import { appConfig } from '../config';
import { createHash, randomUUID } from 'node:crypto';
import { PasswordService } from '../authentication';
import {
  generateOpaqueToken,
  hashOpaqueToken,
} from '../common/utils/opaque-token.util';
import {
  PG_UNIQUE_VIOLATION,
  postgresErrorCode,
} from '../common/utils/postgres-error.util';
import { RedisService } from '../redis/redis.service';
import { EmailProducer, type MailJob } from '../jobs/email';
import { PlatformUsersRepository } from './platform-users.repository';
import type { InvitePlatformUserDto } from './dto/invite-platform-user.dto';
import type { PlatformRole } from '../authorization';

const INVITE_OPERATION = 'platform.users.invite';
const IDEMPOTENCY_TTL_SECONDS = 7 * 24 * 60 * 60;
const IDEMPOTENCY_LOCK_TTL_SECONDS = 5 * 60;
const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface InviteResponse {
  message: string;
}

@Injectable()
export class PlatformUsersService {
  private readonly logger = new Logger(PlatformUsersService.name);

  constructor(
    private readonly repository: PlatformUsersRepository,
    private readonly redis: RedisService,
    @Inject(appConfig.KEY)
    private readonly config: ConfigType<typeof appConfig>,
    private readonly emailProducer: EmailProducer,
    private readonly passwords: PasswordService,
  ) {}

  /**
   * Public: accepts a staff invitation with the emailed token. Creates the
   * platform account (single use, decided in SQL). Any failure is one 400.
   */
  async acceptInvitation(
    token: string,
    password: string,
  ): Promise<{ platformUserId: string }> {
    const passwordHash = await this.passwords.hash(password);
    const result = await this.repository.acceptInvitation(
      hashOpaqueToken(token),
      passwordHash,
    );
    if (result.outcome !== 'accepted' || !result.platformUserId) {
      throw new BadRequestException('Invitation is invalid or has expired');
    }
    return { platformUserId: result.platformUserId };
  }

  async invitePlatformUser(
    input: InvitePlatformUserDto,
    idempotencyKey: string,
    platformUserId: string,
    inviterName?: string,
  ): Promise<InviteResponse> {
    const name = input.name.trim();
    const email = input.email.trim().toLowerCase();
    const role: PlatformRole = input.role ?? 'support';
    const requestHash = createHash('sha256')
      .update(JSON.stringify({ email, name, role }))
      .digest('hex');
    const idempotencyKeyHash = createHash('sha256')
      .update(idempotencyKey)
      .digest('hex');
    const redisKey = `idempotency:${platformUserId}:${INVITE_OPERATION}:${idempotencyKeyHash}`;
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

    try {
      const response = await this.createInvitation(
        name,
        email,
        role,
        platformUserId,
        inviterName,
      );
      try {
        await this.redis.set(
          `${redisKey}:result`,
          JSON.stringify({ requestHash, response }),
          IDEMPOTENCY_TTL_SECONDS,
        );
      } catch {
        this.logger.warn(
          'Invitation committed but Redis idempotency result could not be cached',
        );
      }
      return response;
    } finally {
      try {
        await this.redis.compareAndDelete(`${redisKey}:lock`, reservation);
      } catch {
        this.logger.warn('Could not release invitation idempotency lock');
      }
    }
  }

  private async createInvitation(
    name: string,
    email: string,
    role: PlatformRole,
    platformUserId: string,
    inviterName?: string,
  ): Promise<InviteResponse> {
    const frontendBaseUrl = this.getFrontendBaseUrl();
    const now = new Date();
    // The raw token travels only in the email; the database keeps its SHA-256.
    const token = generateOpaqueToken();
    const tokenHash = hashOpaqueToken(token);
    const expiresAt = new Date(now.getTime() + INVITATION_TTL_MS);
    const invitationUrl = `${frontendBaseUrl}/accept-invitation?token=${encodeURIComponent(token)}`;

    let mailJob: MailJob;
    try {
      mailJob = await this.repository.inInvitationTransaction(
        { platformUserId, inviteeEmail: email },
        async (tx) => {
          if (await this.repository.isPlatformEmailInUse(tx, email)) {
            throw new ConflictException(
              'A platform user with this email already exists',
            );
          }

          await this.repository.insertInvitation(tx, {
            emailNormalized: email,
            inviteeName: name,
            platformRole: role,
            invitationType: 'platform_user',
            tokenHash,
            expiresAt,
            invitedByPlatformUserId: platformUserId,
          });
          const job: MailJob = {
            id: randomUUID(),
            to: email,
            subject: 'You are invited to manage Fortis',
            template: 'user-invitation',
            context: {
              inviterName: inviterName?.trim() || 'A platform manager',
              invitationUrl,
            },
            correlationId: platformUserId,
            createdAt: now.toISOString(),
          };
          return job;
        },
      );
    } catch (error) {
      if (postgresErrorCode(error) === PG_UNIQUE_VIOLATION) {
        throw new ConflictException(
          'A platform user or open invitation with this email already exists',
        );
      }
      throw error;
    }

    try {
      await this.emailProducer.send(mailJob);
    } catch (error) {
      this.logger.error(
        'Platform invitation saved but its email could not be enqueued',
        error instanceof Error ? error.stack : undefined,
      );
    }

    return { message: `Invite sent to ${name}` };
  }

  private getFrontendBaseUrl(): string {
    const value = this.config.platformFrontendBaseUrl?.trim();
    if (!value) {
      this.logger.error(
        'PLATFORM_FRONTEND_BASE_URL is not set; the staff invitation was not created',
      );
      throw new ServiceUnavailableException(
        'The frontend base URL is not configured correctly',
      );
    }
    try {
      const url = new URL(value);
      if (
        (url.protocol !== 'https:' && url.protocol !== 'http:') ||
        url.search ||
        url.hash
      ) {
        throw new Error();
      }
    } catch {
      this.logger.error(
        'PLATFORM_FRONTEND_BASE_URL must be an http(s) URL without query or hash',
      );
      throw new ServiceUnavailableException(
        'The frontend base URL is not configured correctly',
      );
    }
    return value.replace(/\/+$/, '');
  }

  private async readIdempotency(
    redisKey: string,
    requestHash: string,
  ): Promise<InviteResponse | null> {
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
      response: InviteResponse;
    };
    if (entry.requestHash !== requestHash) {
      throw new ConflictException(
        'Idempotency-Key was already used with a different request',
      );
    }
    return entry.response;
  }
}
