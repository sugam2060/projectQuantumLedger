import { IsIn } from 'class-validator';
import { ClientType } from './client-login.dto';

/** Clients that may sign in on a terminal; `web` (the account site) may not. */
export const TERMINAL_CLIENT_TYPES = [
  ClientType.DESKTOP,
  ClientType.ANDROID_POS,
  ClientType.WEB_TERMINAL,
  ClientType.MOBILE,
] as const;

export class TerminalLoginHeadersDto {
  @IsIn(TERMINAL_CLIENT_TYPES)
  clientType!: ClientType;
}
