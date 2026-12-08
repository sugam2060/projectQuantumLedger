import type { SessionInfo, TerminalInfo } from '@shared/ipc';

/** Which screen the app shows. Billing and inventory are out of scope for now. */
export type AppScreen =
  | { name: 'loading' }
  | { name: 'activation' }
  | { name: 'sign-in'; terminal: TerminalInfo }
  | { name: 'home'; session: SessionInfo };
