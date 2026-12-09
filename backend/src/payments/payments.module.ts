import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { paymentConfig } from '../config';
import { PaymentsRepository } from './payments.repository';
import { PaymentsService } from './payments.service';
import { EsewaProvider } from './providers/esewa.provider';
import { FonepayProvider } from './providers/fonepay.provider';
import { KhaltiProvider } from './providers/khalti.provider';
import { PAYMENT_PROVIDERS } from './types';

/**
 * Online payments (eSewa, Khalti, Fonepay), independent of what is being paid
 * for: callers pass an opaque reference id and an amount. No controllers; the
 * features that sell something expose the HTTP routes.
 */
@Module({
  imports: [ConfigModule.forFeature(paymentConfig)],
  providers: [
    PaymentsRepository,
    PaymentsService,
    EsewaProvider,
    KhaltiProvider,
    FonepayProvider,
    {
      provide: PAYMENT_PROVIDERS,
      inject: [EsewaProvider, KhaltiProvider, FonepayProvider],
      useFactory: (
        esewa: EsewaProvider,
        khalti: KhaltiProvider,
        fonepay: FonepayProvider,
      ) => [esewa, khalti, fonepay],
    },
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}
