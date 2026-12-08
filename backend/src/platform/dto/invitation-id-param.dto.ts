import { IsUUID } from 'class-validator';

/** `:invitationId` route parameter. */
export class InvitationIdParamDto {
  @IsUUID()
  invitationId!: string;
}
