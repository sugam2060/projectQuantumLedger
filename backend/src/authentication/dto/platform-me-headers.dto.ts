import { Transform } from 'class-transformer';
import { IsBoolean } from 'class-validator';
import { parseInitialLoadHeader } from './authentication-me-headers.dto';

/** Headers of GET /platform/user/me. Only `x-initial-load` matters for staff. */
export class PlatformMeHeadersDto {
  @Transform(parseInitialLoadHeader)
  @IsBoolean()
  initialLoad = true;
}
