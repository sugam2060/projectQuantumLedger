import {
  IsIn,
  IsObject,
  Validate,
  ValidationArguments,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from 'class-validator';
import {
  PAYMENT_PROVIDER_NAMES,
  type PaymentProviderName,
} from '../../payments';

/** Body of `POST .../service-requests/:requestId/payments`. */
export class InitiatePaymentDto {
  @IsIn(PAYMENT_PROVIDER_NAMES)
  provider!: PaymentProviderName;
}

const MAX_PARAMS = 40;
const MAX_PARAM_LENGTH = 4096;

@ValidatorConstraint({ name: 'stringRecord', async: false })
class StringRecordConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return false;
    }
    const entries = Object.entries(value);
    return (
      entries.length <= MAX_PARAMS &&
      entries.every(
        ([key, entry]) =>
          key.length <= 64 &&
          typeof entry === 'string' &&
          entry.length <= MAX_PARAM_LENGTH,
      )
    );
  }

  defaultMessage(args: ValidationArguments): string {
    return `${args.property} must be an object of up to ${MAX_PARAMS} string values`;
  }
}

/** Body of `POST .../payments/:paymentId/verify`: the provider's return parameters. */
export class VerifyPaymentDto {
  @IsObject()
  @Validate(StringRecordConstraint)
  params!: Record<string, string>;
}
