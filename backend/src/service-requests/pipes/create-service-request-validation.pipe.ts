import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import {
  CreateBranchRequestDto,
  CreateBranchRevokeRequestDto,
  CreateTerminalRevokeRequestDto,
  CreateTerminalsRequestDto,
} from '../dto/create-service-request.dto';
import {
  SERVICE_REQUEST_KINDS,
  type CreateServiceRequestInput,
  type ServiceRequestKind,
} from '../types';

function isKind(value: unknown): value is ServiceRequestKind {
  return (
    typeof value === 'string' &&
    (SERVICE_REQUEST_KINDS as readonly string[]).includes(value)
  );
}

function messages(errors: readonly ValidationError[], prefix = ''): string[] {
  return errors.flatMap((error) => {
    const path = `${prefix}${error.property}`;
    return [
      ...Object.values(error.constraints ?? {}),
      ...messages(error.children ?? [], `${path}.`),
    ];
  });
}

/**
 * The body of `POST /businesses/:id/service-requests` depends on `kind`, so it is
 * validated in two steps: `kind` first, then the DTO of that kind (whitelist and
 * forbidNonWhitelisted, like the global pipe). Returns a typed union.
 */
@Injectable()
export class CreateServiceRequestValidationPipe implements PipeTransform<
  unknown,
  Promise<CreateServiceRequestInput>
> {
  async transform(value: unknown): Promise<CreateServiceRequestInput> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new BadRequestException('A JSON body is required');
    }
    const { kind, ...rest } = value as Record<string, unknown>;
    if (!isKind(kind)) {
      throw new BadRequestException(
        `kind must be one of: ${SERVICE_REQUEST_KINDS.join(', ')}`,
      );
    }

    switch (kind) {
      case 'branch_create': {
        const dto = plainToInstance(CreateBranchRequestDto, rest);
        await this.check(dto);
        return { kind, payload: { branch: { ...dto.branch } } };
      }
      case 'terminal_create': {
        const dto = plainToInstance(CreateTerminalsRequestDto, rest);
        await this.check(dto);
        return { kind, payload: { ...dto } };
      }
      case 'terminal_revoke': {
        const dto = plainToInstance(CreateTerminalRevokeRequestDto, rest);
        await this.check(dto);
        return { kind, payload: { ...dto } };
      }
      case 'branch_revoke': {
        const dto = plainToInstance(CreateBranchRevokeRequestDto, rest);
        await this.check(dto);
        return { kind, payload: { ...dto } };
      }
    }
  }

  private async check(dto: object): Promise<void> {
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    if (errors.length > 0) {
      throw new BadRequestException(messages(errors));
    }
  }
}
