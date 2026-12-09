import { Equals, IsString, Matches, MaxLength } from 'class-validator';

/** Headers of every service-request route: the web client only. */
export class WebClientHeadersDto {
  @Equals('web')
  clientType!: string;
}

/** Headers of routes that create something: web client plus an Idempotency-Key. */
export class IdempotentWebClientHeadersDto extends WebClientHeadersDto {
  @IsString()
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/)
  idempotencyKey!: string;
}
