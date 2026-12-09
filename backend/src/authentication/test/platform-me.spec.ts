import { jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PermissionService } from '../../authorization';
import type { AuthenticatedUser } from '../../common/types';
import type { AuthConfig } from '../../config';
import { PlatformMeHeadersDto } from '../dto/platform-me-headers.dto';
import { PlatformAuthenticationService } from '../platform-authentication.service';

const ID = '00000000-0000-4000-8000-000000000001';
const NOW = 1_800_000_000;

const staffToken = (
  over: Partial<AuthenticatedUser> = {},
): AuthenticatedUser => ({
  subjectId: ID,
  platformUserId: ID,
  isPlatform: true,
  permissions: [],
  tokenIssuedAt: NOW - 60,
  tokenExpiresAt: NOW + 840,
  ...over,
});

function setup(
  account: {
    status: string;
    role: string;
    isBootstrap: boolean;
  } | null = { status: 'active', role: 'support', isBootstrap: false },
) {
  const repository = {
    findAccount: jest
      .fn<(...a: unknown[]) => Promise<unknown>>()
      .mockResolvedValue(
        account && { id: ID, email: 's@fortis.test', name: 'Sam', ...account },
      ),
  };
  const permissions = new PermissionService({} as never);
  const platformPermissions = jest.spyOn(permissions, 'platformPermissions');
  const service = new PlatformAuthenticationService(
    repository as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    permissions,
    {} as AuthConfig,
  );
  return { service, repository, platformPermissions };
}

describe('PlatformAuthenticationService.getCurrentStaff', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW * 1000);
  });
  afterEach(() => jest.useRealTimers());

  it('returns profile, role, permissions and the token window on the initial load', async () => {
    const { service } = setup();
    const out = await service.getCurrentStaff(staffToken(), true);
    expect(out).toEqual({
      user: { id: ID, name: 'Sam', email: 's@fortis.test' },
      role: 'support',
      status: 'active',
      isBootstrap: false,
      effectivePermissions: [
        'platform:audit:read',
        'platform:business-request:read',
        'platform:business:read',
        'platform:dashboard:read',
        'platform:pricing:read',
        'platform:service-request:read',
      ],
      session: {
        issuedAt: new Date((NOW - 60) * 1000).toISOString(),
        expiresAt: new Date((NOW + 840) * 1000).toISOString(),
        expiresInSeconds: 840,
      },
    });
  });

  it('omits permissions and does no permission lookup when initialLoad is false, but still reads the account', async () => {
    const { service, repository, platformPermissions } = setup();
    const out = await service.getCurrentStaff(staffToken(), false);
    expect(out).not.toHaveProperty('effectivePermissions');
    expect(platformPermissions).not.toHaveBeenCalled();
    expect(repository.findAccount).toHaveBeenCalledWith(ID);
  });

  it('defaults to the initial load', async () => {
    const { service } = setup();
    expect(await service.getCurrentStaff(staffToken())).toHaveProperty(
      'effectivePermissions',
    );
  });

  it('treats a bootstrap account as admin regardless of its stored role', async () => {
    const { service } = setup({
      status: 'active',
      role: 'support',
      isBootstrap: true,
    });
    const out = await service.getCurrentStaff(staffToken(), true);
    expect(out.role).toBe('admin');
    expect(out.effectivePermissions).toContain('platform:user:invite');
  });

  it.each([
    ['disabled', { status: 'disabled', role: 'admin', isBootstrap: false }],
    ['missing', null],
  ] as const)(
    'answers 401 for a %s account on both header values',
    async (_n, account) => {
      const { service } = setup(account);
      await expect(service.getCurrentStaff(staffToken(), true)).rejects.toThrow(
        UnauthorizedException,
      );
      await expect(
        service.getCurrentStaff(staffToken(), false),
      ).rejects.toThrow(UnauthorizedException);
    },
  );

  it('rejects a token that is not a platform token', async () => {
    const { service } = setup();
    await expect(
      service.getCurrentStaff(staffToken({ isPlatform: false }), true),
    ).rejects.toThrow(UnauthorizedException);
    await expect(
      service.getCurrentStaff(staffToken({ platformUserId: undefined }), true),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('reports null session fields when the token has no times', async () => {
    const { service } = setup();
    const out = await service.getCurrentStaff(
      staffToken({ tokenIssuedAt: undefined, tokenExpiresAt: undefined }),
      false,
    );
    expect(out.session).toEqual({
      issuedAt: null,
      expiresAt: null,
      expiresInSeconds: null,
    });
  });
});

describe('PermissionService.platformPermissions', () => {
  const service = new PermissionService({} as never);
  it('is sorted, empty for unknown roles and admin for bootstrap', () => {
    const admin = service.platformPermissions({ platformRole: 'admin' });
    expect([...admin]).toEqual([...admin].sort());
    expect(service.platformPermissions({ platformRole: 'ghost' })).toEqual([]);
    expect(service.platformPermissions({})).toEqual([]);
    expect(
      service.platformPermissions({
        isBootstrap: true,
        platformRole: 'support',
      }),
    ).toEqual(admin);
  });
});

describe('PlatformMeHeadersDto', () => {
  const parse = async (value: unknown) => {
    const dto = plainToInstance(PlatformMeHeadersDto, { initialLoad: value });
    return { dto, errors: await validate(dto) };
  };
  it.each([
    [undefined, true],
    ['true', true],
    ['false', false],
  ])('parses %p as %p', async (raw, expected) => {
    const { dto, errors } = await parse(raw);
    expect(errors).toEqual([]);
    expect(dto.initialLoad).toBe(expected);
  });
  it.each(['yes', '1', 'TRUE', ''])('rejects %p', async (raw) => {
    expect((await parse(raw)).errors.length).toBeGreaterThan(0);
  });
});
