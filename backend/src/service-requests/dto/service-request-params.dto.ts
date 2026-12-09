import { IsUUID } from 'class-validator';
import { BusinessIdParamDto } from '../../businesses/dto/business-id-param.dto';

/** `:businessId/service-requests/:requestId` route parameters. */
export class ServiceRequestParamsDto extends BusinessIdParamDto {
  @IsUUID()
  requestId!: string;
}

/** `:businessId/service-requests/:requestId/payments/:paymentId` route parameters. */
export class ServiceRequestPaymentParamsDto extends ServiceRequestParamsDto {
  @IsUUID()
  paymentId!: string;
}

/** `/platform/service-requests/:id` route parameter. */
export class PlatformServiceRequestParamsDto {
  @IsUUID()
  id!: string;
}
