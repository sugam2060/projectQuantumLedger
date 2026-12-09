import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { KeysetPageQueryDto } from '../../common/dto/keyset-page-query.dto';
import {
  SERVICE_REQUEST_KINDS,
  SERVICE_REQUEST_STATUSES,
  type ServiceRequestKind,
  type ServiceRequestStatus,
} from '../types';

/** `?kind&status&limit&cursor` of `GET /businesses/:id/service-requests`. */
export class ListServiceRequestsQueryDto extends KeysetPageQueryDto {
  @IsOptional()
  @IsIn(SERVICE_REQUEST_KINDS)
  kind?: ServiceRequestKind;

  @IsOptional()
  @IsIn(SERVICE_REQUEST_STATUSES)
  status?: ServiceRequestStatus;
}

/** Adds `?paid=true|false` for the platform list (paid = payment status `paid`). */
export class ListPlatformServiceRequestsQueryDto extends ListServiceRequestsQueryDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  paid?: boolean;
}
