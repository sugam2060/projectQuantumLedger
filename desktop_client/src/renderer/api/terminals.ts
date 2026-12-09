import type {
  ActivateTerminalInput,
  TerminalInfo,
  TerminalState,
} from '@shared/ipc';
import { unwrap } from './client';

export function getTerminalState(): Promise<TerminalState> {
  return unwrap(window.fortis.terminal.getState());
}

/**
 * POST /businesses/:businessId/branches/:branchId/terminals/activate, done by
 * the main process with the authorizing manager's short-lived session.
 */
export function activateTerminal(
  input: ActivateTerminalInput,
): Promise<TerminalInfo> {
  return unwrap(window.fortis.terminal.activate(input));
}
