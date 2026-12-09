import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ListPlatformServiceRequestsQueryDto,
  ListServiceRequestsQueryDto,
} from '../dto/list-service-requests-query.dto';
import { InitiatePaymentDto, VerifyPaymentDto } from '../dto/payment.dto';
import { UpdatePricingDto } from '../dto/pricing.dto';
import { RejectServiceRequestDto } from '../dto/reject-service-request.dto';

async function errors<T extends object>(cls: new () => T, plain: object) {
  return validate(plainToInstance(cls, plain), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
}

describe('service request DTOs', () => {
  it('validates the payment provider', async () => {
    expect(await errors(InitiatePaymentDto, { provider: 'khalti' })).toEqual(
      [],
    );
    expect(
      await errors(InitiatePaymentDto, { provider: 'paypal' }),
    ).not.toEqual([]);
    expect(await errors(InitiatePaymentDto, {})).not.toEqual([]);
  });

  it('accepts return parameters as a bounded map of strings', async () => {
    expect(
      await errors(VerifyPaymentDto, {
        params: { pidx: 'abc', status: 'Completed' },
      }),
    ).toEqual([]);
    expect(await errors(VerifyPaymentDto, { params: {} })).toEqual([]);
    expect(await errors(VerifyPaymentDto, { params: { a: 1 } })).not.toEqual(
      [],
    );
    expect(await errors(VerifyPaymentDto, { params: ['a'] })).not.toEqual([]);
    expect(
      await errors(VerifyPaymentDto, { params: { a: 'x'.repeat(5000) } }),
    ).not.toEqual([]);
    expect(await errors(VerifyPaymentDto, {})).not.toEqual([]);
  });

  it('limits reject notes to 3..1000 trimmed characters', async () => {
    expect(await errors(RejectServiceRequestDto, { notes: 'No' })).not.toEqual(
      [],
    );
    expect(
      await errors(RejectServiceRequestDto, { notes: '  ab  ' }),
    ).not.toEqual([]);
    expect(
      await errors(RejectServiceRequestDto, { notes: 'Duplicate' }),
    ).toEqual([]);
    expect(
      await errors(RejectServiceRequestDto, { notes: 'n'.repeat(1001) }),
    ).not.toEqual([]);
  });

  it('validates the price update', async () => {
    const ok = {
      items: [
        { item: 'branch', amountPaisa: 0 },
        { item: 'terminal', amountPaisa: 100 },
      ],
    };
    expect(await errors(UpdatePricingDto, ok)).toEqual([]);
    expect(await errors(UpdatePricingDto, { items: [] })).not.toEqual([]);
    expect(
      await errors(UpdatePricingDto, {
        items: [{ item: 'branch', amountPaisa: -1 }],
      }),
    ).not.toEqual([]);
    expect(
      await errors(UpdatePricingDto, {
        items: [{ item: 'branch', amountPaisa: 1.5 }],
      }),
    ).not.toEqual([]);
    expect(
      await errors(UpdatePricingDto, {
        items: [{ item: 'pos', amountPaisa: 1 }],
      }),
    ).not.toEqual([]);
    expect(
      await errors(UpdatePricingDto, {
        items: [
          { item: 'branch', amountPaisa: 1 },
          { item: 'branch', amountPaisa: 2 },
        ],
      }),
    ).not.toEqual([]);
    expect(await errors(UpdatePricingDto, { items: [null] })).not.toEqual([]);
  });

  it('parses list filters, including the platform paid flag', async () => {
    const business = plainToInstance(ListServiceRequestsQueryDto, {
      kind: 'branch_create',
      status: 'paid',
      limit: '5',
    });
    expect(await validate(business)).toEqual([]);
    expect(business.limit).toBe(5);
    expect(
      await errors(ListServiceRequestsQueryDto, { kind: 'x' }),
    ).not.toEqual([]);

    const paid = plainToInstance(ListPlatformServiceRequestsQueryDto, {
      paid: 'true',
    });
    expect(await validate(paid)).toEqual([]);
    expect(paid.paid).toBe(true);
    const unpaid = plainToInstance(ListPlatformServiceRequestsQueryDto, {
      paid: 'false',
    });
    expect(unpaid.paid).toBe(false);
    expect(
      await errors(ListPlatformServiceRequestsQueryDto, { paid: 'maybe' }),
    ).not.toEqual([]);
  });
});
