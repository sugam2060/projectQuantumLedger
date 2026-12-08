import { IsUUID } from 'class-validator';

/** `:platformUserId` route parameter. */
export class PlatformUserIdParamDto {
  @IsUUID()
  platformUserId!: string;
}
