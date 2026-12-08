import {
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  ValidateIf,
} from 'class-validator';
import { ClientType } from './client-login.dto';

export class AuthenticationLoginHeadersDto {
  @IsOptional()
  @IsEnum(ClientType)
  clientType?: ClientType;

  @ValidateIf(
    (headers: AuthenticationLoginHeadersDto) =>
      (headers.clientType !== undefined &&
        headers.clientType !== ClientType.WEB) ||
      headers.terminalId !== undefined,
  )
  @IsUUID()
  terminalId?: string;

  /** X-Device-Key: needed by /login when X-Terminal-Id is sent; ignored by refresh. */
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  deviceKey?: string;
}
