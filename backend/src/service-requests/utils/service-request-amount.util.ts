import type { CreateServiceRequestInput, PriceList } from '../types';

/**
 * What a request costs, in paisa, computed on the server from the current price
 * list: a new branch is the branch price plus one terminal price per terminal;
 * extra terminals are one terminal price each; revocations are free.
 */
export function computeAmountPaisa(
  input: CreateServiceRequestInput,
  prices: PriceList,
): number {
  switch (input.kind) {
    case 'branch_create':
      return (
        prices.branch +
        prices.terminal * input.payload.branch.terminalNames.length
      );
    case 'terminal_create':
      return prices.terminal * input.payload.terminalNames.length;
    case 'terminal_revoke':
    case 'branch_revoke':
      return 0;
  }
}
