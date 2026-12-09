import {
  needsPaymentLookup,
  paymentStatusOf,
  toServiceRequestView,
  type ServiceRequestRow,
} from '../utils/service-request-view.util';

const row = (
  overrides: Partial<ServiceRequestRow> = {},
): ServiceRequestRow => ({
  id: 'r1',
  businessId: 'b1',
  businessName: 'Acme',
  kind: 'terminal_create',
  status: 'awaiting_payment',
  payload: { branchId: 'x', terminalNames: ['T'] },
  amountPaisa: 150000,
  currency: 'NPR',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-02T00:00:00Z'),
  reviewedAt: null,
  reviewNotes: null,
  paidAt: null,
  requestedById: 'u1',
  requestedByName: 'Una',
  ...overrides,
});

describe('service request view', () => {
  it('derives the payment status from the latest attempt while unpaid', () => {
    expect(paymentStatusOf(row(), undefined)).toBe('unpaid');
    expect(paymentStatusOf(row(), 'unpaid')).toBe('unpaid');
    expect(paymentStatusOf(row(), 'initiated')).toBe('initiated');
    expect(paymentStatusOf(row(), 'failed')).toBe('failed');
    // verified but not yet recorded on the request: still being confirmed
    expect(paymentStatusOf(row(), 'verified')).toBe('initiated');
  });

  it('is paid once the request recorded its payment, and for free revocations', () => {
    expect(paymentStatusOf(row({ paidAt: new Date() }), 'failed')).toBe('paid');
    expect(
      paymentStatusOf(
        row({ kind: 'branch_revoke', amountPaisa: 0, status: 'paid' }),
        undefined,
      ),
    ).toBe('paid');
    expect(needsPaymentLookup(row())).toBe(true);
    expect(needsPaymentLookup(row({ amountPaisa: 0 }))).toBe(false);
    expect(needsPaymentLookup(row({ paidAt: new Date() }))).toBe(false);
  });

  it('maps a row to the contract shape', () => {
    expect(
      toServiceRequestView(
        row({ paidAt: new Date('2026-01-01T10:00:00Z') }),
        undefined,
      ),
    ).toEqual({
      id: 'r1',
      businessId: 'b1',
      businessName: 'Acme',
      kind: 'terminal_create',
      status: 'awaiting_payment',
      paymentStatus: 'paid',
      payload: { branchId: 'x', terminalNames: ['T'] },
      amountPaisa: 150000,
      currency: 'NPR',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
      reviewedAt: null,
      reviewNotes: null,
      requestedBy: { id: 'u1', name: 'Una' },
      paidAt: '2026-01-01T10:00:00.000Z',
    });
  });

  it('has no requester when the account is not visible', () => {
    expect(
      toServiceRequestView(
        row({ requestedById: null, requestedByName: null }),
        undefined,
      ).requestedBy,
    ).toBeNull();
  });
});
