import { describe, it, expect } from 'vitest';
import { paymentErrorContext } from '../../src/modules/payments/paymentDiagnostics.js';

describe('payment error diagnostics', () => {
  it('keeps provider diagnostics while redacting sensitive data', () => {
    const error = Object.assign(new Error('Razorpay rejected rzp_live_abc123 for guest@example.com'), {
      statusCode: 400,
      error: {
        code: 'BAD_REQUEST_ERROR',
        source: 'business',
        step: 'payment_initiation',
        reason: 'authentication_failed',
        description: 'Could not authenticate rzp_live_abc123 for guest@example.com using whsec_test_webhook_secret',
      },
    });

    const context = paymentErrorContext(error);
    expect(context).toMatchObject({
      errorName: 'Error',
      httpStatus: 400,
      errorCode: 'BAD_REQUEST_ERROR',
      source: 'business',
      step: 'payment_initiation',
      reason: 'authentication_failed',
    });
    expect(context.description).not.toContain('rzp_live_abc123');
    expect(context.description).not.toContain('guest@example.com');
    expect(context.description).not.toContain('whsec_test_webhook_secret');
  });
});
