import { computeAmountPaisa } from '../utils/service-request-amount.util';

const PRICES = { branch: 500000, terminal: 150000 };

describe('computeAmountPaisa', () => {
  it('charges a new branch plus one terminal price per terminal', () => {
    expect(
      computeAmountPaisa(
        {
          kind: 'branch_create',
          payload: {
            branch: { name: 'B', code: 'B', terminalNames: ['a', 'b', 'c'] },
          },
        },
        PRICES,
      ),
    ).toBe(500000 + 3 * 150000);
  });

  it('charges additional terminals one terminal price each', () => {
    expect(
      computeAmountPaisa(
        {
          kind: 'terminal_create',
          payload: { branchId: 'x', terminalNames: ['a', 'b'] },
        },
        PRICES,
      ),
    ).toBe(300000);
  });

  it('does not charge revocations', () => {
    expect(
      computeAmountPaisa(
        {
          kind: 'terminal_revoke',
          payload: { terminalId: 'x', reason: 'no longer used' },
        },
        PRICES,
      ),
    ).toBe(0);
    expect(
      computeAmountPaisa(
        {
          kind: 'branch_revoke',
          payload: { branchId: 'x', reason: 'branch closed down' },
        },
        PRICES,
      ),
    ).toBe(0);
  });
});
