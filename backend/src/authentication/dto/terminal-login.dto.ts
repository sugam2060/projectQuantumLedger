import { IsUUID, Matches } from 'class-validator';
import { UserLoginDto } from './user-login.dto';

/** Body of POST /authentication/terminal-login: staff credentials plus the terminal. */
export class TerminalLoginDto extends UserLoginDto {
  @IsUUID()
  readonly terminalId!: string;

  /** The one-time key returned when the terminal was activated (43 base64url chars). */
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  readonly deviceKey!: string;
}
