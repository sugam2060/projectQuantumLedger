import { IsUUID } from 'class-validator';
import { BusinessIdParamDto } from './business-id-param.dto';

/** `:businessId/terminals/:terminalId` route parameters. */
export class TerminalIdParamDto extends BusinessIdParamDto {
  @IsUUID()
  terminalId!: string;
}
