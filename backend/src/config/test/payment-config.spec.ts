import { paymentConfig } from '../payment.config';
import { validateEnv } from '../env.validation';

describe('payment config', () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it('is empty and falls back to sandbox URLs outside production', () => {
    process.env = { NODE_ENV: 'development' };
    const config = paymentConfig();
    expect(config.returnBaseUrl).toBeUndefined();
    expect(config.requestTimeoutMs).toBe(10000);
    expect(config.esewa).toEqual({
      merchantCode: undefined,
      secretKey: undefined,
      baseUrl: 'https://rc-epay.esewa.com.np',
      statusBaseUrl: 'https://rc.esewa.com.np',
    });
    expect(config.khalti.baseUrl).toBe('https://dev.khalti.com/api/v2');
    expect(config.fonepay.baseUrl).toBe(
      'https://dev-clientapi.fonepay.com/api/merchantRequest',
    );
  });

  it('never falls back to a sandbox in production', () => {
    process.env = { NODE_ENV: 'production' };
    const config = paymentConfig();
    expect(config.esewa.baseUrl).toBeUndefined();
    expect(config.esewa.statusBaseUrl).toBeUndefined();
    expect(config.khalti.baseUrl).toBeUndefined();
    expect(config.fonepay.baseUrl).toBeUndefined();
  });

  it('reads explicit values, trims trailing slashes and derives the eSewa status host', () => {
    process.env = {
      NODE_ENV: 'production',
      PAYMENT_RETURN_BASE_URL: 'https://app.fortis.example/',
      PAYMENT_REQUEST_TIMEOUT_MS: '5000',
      ESEWA_MERCHANT_CODE: 'NP-ES-FORTIS',
      ESEWA_SECRET_KEY: 'secret',
      ESEWA_BASE_URL: 'https://epay.esewa.com.np/',
      KHALTI_SECRET_KEY: 'k',
      KHALTI_BASE_URL: 'https://khalti.com/api/v2',
      FONEPAY_MERCHANT_CODE: 'M',
      FONEPAY_SECRET_KEY: 's',
      FONEPAY_BASE_URL: 'https://clientapi.fonepay.com/api/merchantRequest',
    };
    const config = paymentConfig();
    expect(config.returnBaseUrl).toBe('https://app.fortis.example');
    expect(config.requestTimeoutMs).toBe(5000);
    expect(config.esewa).toMatchObject({
      baseUrl: 'https://epay.esewa.com.np',
      statusBaseUrl: 'https://esewa.com.np',
    });
  });

  it('lets ESEWA_STATUS_BASE_URL override the derived status host', () => {
    process.env = {
      NODE_ENV: 'development',
      ESEWA_STATUS_BASE_URL: 'https://status.example.test',
    };
    expect(paymentConfig().esewa.statusBaseUrl).toBe(
      'https://status.example.test',
    );
  });

  describe('env validation', () => {
    const base = {
      DATABASE_URL: 'postgres://u:p@localhost/db',
      REDIS_URL: 'redis://localhost:6379',
      JWT_ACCESS_SECRET: 'x'.repeat(40),
    };

    it('accepts empty placeholders and valid URLs', () => {
      expect(() =>
        validateEnv({
          ...base,
          PAYMENT_RETURN_BASE_URL: '',
          ESEWA_BASE_URL: '',
        }),
      ).not.toThrow();
      expect(() =>
        validateEnv({
          ...base,
          PAYMENT_RETURN_BASE_URL: 'http://localhost:3000',
          KHALTI_BASE_URL: 'https://dev.khalti.com/api/v2',
          PAYMENT_REQUEST_TIMEOUT_MS: '8000',
        }),
      ).not.toThrow();
    });

    it('rejects malformed payment settings at startup', () => {
      expect(() =>
        validateEnv({ ...base, PAYMENT_RETURN_BASE_URL: 'nonsense' }),
      ).toThrow(/PAYMENT_RETURN_BASE_URL/);
      expect(() =>
        validateEnv({ ...base, PAYMENT_REQUEST_TIMEOUT_MS: '5' }),
      ).toThrow(/PAYMENT_REQUEST_TIMEOUT_MS/);
    });
  });
});
