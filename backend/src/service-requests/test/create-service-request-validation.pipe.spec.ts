import { BadRequestException } from '@nestjs/common';
import { CreateServiceRequestValidationPipe } from '../pipes/create-service-request-validation.pipe';

const UUID = '5f1c2d3e-0000-4000-8000-000000000001';
const pipe = new CreateServiceRequestValidationPipe();

describe('CreateServiceRequestValidationPipe', () => {
  it('accepts a branch request and trims the text fields', async () => {
    await expect(
      pipe.transform({
        kind: 'branch_create',
        branch: {
          name: '  Kathmandu  ',
          code: ' ktm-01 ',
          address: ' Main St ',
          terminalNames: [' Counter 1 ', 'Counter 2'],
        },
      }),
    ).resolves.toEqual({
      kind: 'branch_create',
      payload: {
        branch: {
          name: 'Kathmandu',
          code: 'ktm-01',
          address: 'Main St',
          terminalNames: ['Counter 1', 'Counter 2'],
        },
      },
    });
  });

  it('accepts terminal and revoke requests', async () => {
    await expect(
      pipe.transform({
        kind: 'terminal_create',
        branchId: UUID,
        terminalNames: ['T1'],
      }),
    ).resolves.toMatchObject({ kind: 'terminal_create' });
    await expect(
      pipe.transform({
        kind: 'terminal_revoke',
        terminalId: UUID,
        reason: 'Stolen at the shop',
      }),
    ).resolves.toMatchObject({ kind: 'terminal_revoke' });
    await expect(
      pipe.transform({
        kind: 'branch_revoke',
        branchId: UUID,
        reason: 'The branch is closing',
      }),
    ).resolves.toMatchObject({ kind: 'branch_revoke' });
  });

  const invalid: Array<[string, unknown]> = [
    ['no body', undefined],
    ['an array body', []],
    ['an unknown kind', { kind: 'refund' }],
    ['a missing kind', { branchId: UUID }],
    [
      'extra fields',
      {
        kind: 'terminal_create',
        branchId: UUID,
        terminalNames: ['T'],
        amountPaisa: 1,
      },
    ],
    [
      'a client-chosen amount on a branch request',
      {
        kind: 'branch_create',
        amountPaisa: 1,
        branch: { name: 'B', code: 'B1', terminalNames: ['T'] },
      },
    ],
    [
      'a branch name over 160 characters',
      {
        kind: 'branch_create',
        branch: { name: 'x'.repeat(161), code: 'B1', terminalNames: ['T'] },
      },
    ],
    [
      'a branch code over 32 characters',
      {
        kind: 'branch_create',
        branch: { name: 'B', code: 'C'.repeat(33), terminalNames: ['T'] },
      },
    ],
    [
      'a branch code with spaces',
      {
        kind: 'branch_create',
        branch: { name: 'B', code: 'A B', terminalNames: ['T'] },
      },
    ],
    [
      'an address over 255 characters',
      {
        kind: 'branch_create',
        branch: {
          name: 'B',
          code: 'B1',
          address: 'a'.repeat(256),
          terminalNames: ['T'],
        },
      },
    ],
    [
      'a contact number over 32 characters',
      {
        kind: 'branch_create',
        branch: {
          name: 'B',
          code: 'B1',
          contactNumber: '9'.repeat(33),
          terminalNames: ['T'],
        },
      },
    ],
    [
      'no terminals on a branch',
      {
        kind: 'branch_create',
        branch: { name: 'B', code: 'B1', terminalNames: [] },
      },
    ],
    [
      'more than 20 terminals',
      {
        kind: 'terminal_create',
        branchId: UUID,
        terminalNames: Array.from({ length: 21 }, (_, i) => `T${i}`),
      },
    ],
    [
      'duplicate terminal names (case-insensitive)',
      {
        kind: 'terminal_create',
        branchId: UUID,
        terminalNames: ['Till', ' till '],
      },
    ],
    [
      'a blank terminal name',
      { kind: 'terminal_create', branchId: UUID, terminalNames: ['  '] },
    ],
    [
      'a terminal name over 100 characters',
      {
        kind: 'terminal_create',
        branchId: UUID,
        terminalNames: ['t'.repeat(101)],
      },
    ],
    [
      'non-string terminal names',
      { kind: 'terminal_create', branchId: UUID, terminalNames: [1, 1] },
    ],
    [
      'a branch id that is not a uuid',
      { kind: 'terminal_create', branchId: 'x', terminalNames: ['T'] },
    ],
    [
      'a revoke reason under 10 characters',
      { kind: 'terminal_revoke', terminalId: UUID, reason: 'too short' },
    ],
    [
      'a revoke reason over 500 characters',
      { kind: 'branch_revoke', branchId: UUID, reason: 'r'.repeat(501) },
    ],
  ];

  it.each(invalid)('rejects %s', async (_name, body) => {
    await expect(pipe.transform(body)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
