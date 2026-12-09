import { jest } from '@jest/globals';
import { UnauthorizedException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { hashOpaqueToken } from '../../common/utils/opaque-token.util';
import type { AuthConfig } from '../../config';
import { AuthenticationService } from '../authentication.service';
import { ClientType } from '../dto/client-login.dto';
import { TerminalLoginDto } from '../dto/terminal-login.dto';
import { TerminalLoginHeadersDto } from '../dto/terminal-login-headers.dto';
import { UpdateProfileDto } from '../dto/update-profile.dto';
import type { AuthMetadata } from '../types';

const USER = '00000000-0000-4000-8000-000000000001';
const BUSINESS = '00000000-0000-4000-8000-000000000002';
const BRANCH = '00000000-0000-4000-8000-000000000003';
const TERMINAL = '00000000-0000-4000-8000-000000000004';
const DEVICE_KEY = 'k'.repeat(43);

const config: AuthConfig = {
  jwtSecret: 'x'.repeat(32),
  accessTtl: '15m',
  accessTtlSeconds: 900,
  issuer: 'i',
  audience: 'a',
  platformAudience: 'p',
  refreshPersistentTtlSeconds: 1000,
  refreshSessionTtlSeconds: 100,
  passwordResetTtlMinutes: 30,
};

const meta: AuthMetadata = {
  clientType: ClientType.DESKTOP,
  audit: {},
};

function setup() {
  const repository = {
    findCredentialByEmail: jest
      .fn<(...a: unknown[]) => Promise<unknown>>()
      .mockResolvedValue({
        id: USER,
        email: 'cashier@fortis.test',
        name: 'Cashier',
        passwordHash: 'stored',
        status: 'active',
      }),
    listActiveMemberships: jest
      .fn<(...a: unknown[]) => Promise<unknown>>()
      .mockResolvedValue([
        {
          membershipId: 'm',
          businessId: BUSINESS,
          branchId: BRANCH,
          isOwner: false,
          roleId: null,
          roleName: 'Cashier',
          roleVersion: 1,
        },
      ]),
    findActiveTerminal: jest
      .fn<(...a: unknown[]) => Promise<unknown>>()
      .mockResolvedValue({
        id: TERMINAL,
        businessId: BUSINESS,
        branchId: BRANCH,
      }),
    findTerminalDeviceHash: jest
      .fn<(...a: unknown[]) => Promise<string | null>>()
      .mockResolvedValue(hashOpaqueToken(DEVICE_KEY)),
    inUserTransaction: jest.fn(
      async (_id: string, work: (tx: unknown) => Promise<unknown>) =>
        work({ tx: true }),
    ),
    updateName: jest.fn<(...a: unknown[]) => Promise<unknown>>(),
  };
  const sessions = {
    create: jest
      .fn<(...a: unknown[]) => Promise<string>>()
      .mockResolvedValue('s'),
    revoke: jest
      .fn<(...a: unknown[]) => Promise<boolean>>()
      .mockResolvedValue(true),
  };
  const passwords = {
    verify: jest
      .fn<
        (...a: unknown[]) => Promise<{ valid: boolean; needsRehash: boolean }>
      >()
      .mockResolvedValue({ valid: true, needsRehash: false }),
    verifyAgainstDummy: jest
      .fn<(...a: unknown[]) => Promise<boolean>>()
      .mockResolvedValue(false),
  };
  const tokens = {
    signUserToken: jest
      .fn<
        (...a: unknown[]) => Promise<{
          token: string;
          expiresIn: string;
          expiresInSeconds: number;
        }>
      >()
      .mockResolvedValue({
        token: 'jwt',
        expiresIn: '15m',
        expiresInSeconds: 900,
      }),
  };
  const audit = {
    logUserEvent: jest
      .fn<(...a: unknown[]) => Promise<void>>()
      .mockResolvedValue(undefined),
    insertUserEvent: jest.fn<(...a: unknown[]) => Promise<void>>(),
  };
  const service = new AuthenticationService(
    repository as never,
    sessions as never,
    {} as never,
    passwords as never,
    tokens as never,
    {
      effective: jest
        .fn<(...a: unknown[]) => Promise<string[]>>()
        .mockResolvedValue(['terminal:read']),
    } as never,
    audit as never,
    config,
  );
  return { service, repository, sessions, tokens, audit };
}

const dto = {
  email: 'cashier@fortis.test',
  password: 'correct-horse',
  remember: false,
  terminalId: TERMINAL,
  deviceKey: DEVICE_KEY,
};

describe('TerminalLoginDto.deviceKey', () => {
  const base = {
    email: 'a@b.test',
    password: 'correct-horse',
    terminalId: TERMINAL,
  };
  const errors = async (deviceKey: unknown) =>
    (
      await validate(plainToInstance(TerminalLoginDto, { ...base, deviceKey }))
    ).map((e) => e.property);

  it('accepts exactly 43 base64url characters', async () => {
    expect(await errors(DEVICE_KEY)).toEqual([]);
    expect(await errors('A-_'.repeat(14) + 'A')).toEqual([]);
  });

  it.each([
    undefined,
    '',
    'short',
    'k'.repeat(42),
    'k'.repeat(44),
    `${'k'.repeat(42)}!`,
    42,
    null,
  ])('rejects %p', async (value) => {
    expect(await errors(value)).toContain('deviceKey');
  });
});

describe('AuthenticationService.terminalLogin', () => {
  it('returns a session and token bound to the terminal and its branch', async () => {
    const { service, sessions, tokens } = setup();
    const result = await service.terminalLogin(dto, meta);

    expect(tokens.signUserToken).toHaveBeenCalledWith(
      expect.objectContaining({
        businessId: BUSINESS,
        branchId: BRANCH,
        terminalId: TERMINAL,
      }),
    );
    expect(sessions.create.mock.calls[0]?.[1]).toMatchObject({
      terminalId: TERMINAL,
      clientType: ClientType.DESKTOP,
    });
    expect(result.terminal).toEqual({
      id: TERMINAL,
      businessId: BUSINESS,
      branchId: BRANCH,
    });
    expect(result.accessToken).toBe('jwt');
  });

  it('fails closed for a terminal that is not active (revoked, inactive or unknown)', async () => {
    const { service, repository, sessions, tokens } = setup();
    repository.findActiveTerminal.mockResolvedValue(null);
    await expect(service.terminalLogin(dto, meta)).rejects.toThrow(
      new UnauthorizedException('Terminal is not active'),
    );
    expect(sessions.create).not.toHaveBeenCalled();
    expect(tokens.signUserToken).not.toHaveBeenCalled();
  });

  it('refuses a terminal of another branch than the membership', async () => {
    const { service, repository, sessions } = setup();
    repository.findActiveTerminal.mockResolvedValue({
      id: TERMINAL,
      businessId: BUSINESS,
      branchId: '00000000-0000-4000-8000-0000000000aa',
    });
    await expect(service.terminalLogin(dto, meta)).rejects.toThrow(
      UnauthorizedException,
    );
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('refuses a wrong device key with the same 401 and no session', async () => {
    const { service, sessions, tokens } = setup();
    await expect(
      service.terminalLogin({ ...dto, deviceKey: 'z'.repeat(43) }, meta),
    ).rejects.toThrow(new UnauthorizedException('Terminal is not active'));
    expect(sessions.create).not.toHaveBeenCalled();
    expect(tokens.signUserToken).not.toHaveBeenCalled();
  });

  it('refuses a terminal that has no device binding (activated before binding)', async () => {
    const { service, repository, sessions } = setup();
    repository.findTerminalDeviceHash.mockResolvedValue(null);
    await expect(service.terminalLogin(dto, meta)).rejects.toThrow(
      new UnauthorizedException('Terminal is not active'),
    );
    expect(sessions.create).not.toHaveBeenCalled();
  });

  it('uses the terminal id of the body, not of the metadata', async () => {
    const { service, repository } = setup();
    await service.terminalLogin(dto, { ...meta, terminalId: 'ignored' });
    expect(repository.findActiveTerminal).toHaveBeenCalledWith(TERMINAL);
  });

  it('gives the same 401 as login for bad credentials', async () => {
    const { service, repository, sessions } = setup();
    repository.findCredentialByEmail.mockResolvedValue(null);
    await expect(service.terminalLogin(dto, meta)).rejects.toThrow(
      'Invalid email or password',
    );
    expect(sessions.create).not.toHaveBeenCalled();
  });
});

describe('AuthenticationService.updateProfile', () => {
  const user = {
    userId: USER,
    businessId: BUSINESS,
    isPlatform: false,
    permissions: [],
    subjectId: USER,
  };

  it('renames the account and audits in the same transaction', async () => {
    const { service, repository, audit } = setup();
    repository.updateName.mockResolvedValue({
      id: USER,
      email: 'cashier@fortis.test',
      name: 'New Name',
    });
    await expect(
      service.updateProfile(user, { name: 'New Name' }, { method: 'PATCH' }),
    ).resolves.toEqual({
      user: { id: USER, email: 'cashier@fortis.test', name: 'New Name' },
    });
    expect(repository.updateName).toHaveBeenCalledWith(
      { tx: true },
      USER,
      'New Name',
    );
    expect(audit.insertUserEvent).toHaveBeenCalledWith(
      { tx: true },
      expect.objectContaining({
        eventType: 'USER_PROFILE_UPDATED',
        userId: USER,
        businessId: BUSINESS,
      }),
    );
  });

  it('401s when no row was updated and writes no audit row', async () => {
    const { service, repository, audit } = setup();
    repository.updateName.mockResolvedValue(undefined);
    await expect(service.updateProfile(user, { name: 'x' })).rejects.toThrow(
      UnauthorizedException,
    );
    expect(audit.insertUserEvent).not.toHaveBeenCalled();
  });

  it('refuses platform tokens', async () => {
    const { service, repository } = setup();
    await expect(
      service.updateProfile({ ...user, isPlatform: true }, { name: 'x' }),
    ).rejects.toThrow(UnauthorizedException);
    expect(repository.inUserTransaction).not.toHaveBeenCalled();
  });
});

describe('terminal sign-in and profile DTOs', () => {
  const errors = async (cls: new () => object, plain: object) =>
    (await validate(plainToInstance(cls, plain))).map((e) => e.property);

  it('terminal login needs a UUID terminalId', async () => {
    expect(await errors(TerminalLoginDto, dto)).toEqual([]);
    expect(await errors(TerminalLoginDto, { ...dto, terminalId: 'x' })).toEqual(
      ['terminalId'],
    );
    const { terminalId: _omit, ...withoutTerminal } = dto;
    expect(await errors(TerminalLoginDto, withoutTerminal)).toEqual([
      'terminalId',
    ]);
  });

  it.each(['desktop', 'android_pos', 'web_terminal', 'mobile'])(
    'accepts client type %s',
    async (clientType) => {
      expect(await errors(TerminalLoginHeadersDto, { clientType })).toEqual([]);
    },
  );

  it.each([['web'], ['nonsense'], [undefined]])(
    'rejects client type %s',
    async (clientType) => {
      expect(await errors(TerminalLoginHeadersDto, { clientType })).toEqual([
        'clientType',
      ]);
    },
  );

  it('trims and bounds the profile name', async () => {
    const ok = plainToInstance(UpdateProfileDto, { name: '  Sam  ' });
    expect(ok.name).toBe('Sam');
    expect(await validate(ok)).toEqual([]);
    for (const name of ['', '   ', 'x'.repeat(101), 5]) {
      expect(
        (await validate(plainToInstance(UpdateProfileDto, { name }))).length,
      ).toBeGreaterThan(0);
    }
  });
});
