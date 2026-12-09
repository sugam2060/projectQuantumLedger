import { IsUUID } from 'class-validator';

/** `:requestId` route parameter of the business-request review routes. */
export class BusinessRequestIdParamDto {
  @IsUUID()
  requestId!: string;
}
