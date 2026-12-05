import { describe, expect, it } from 'vitest';

const previousSmsEnabled = process.env.SMS_ENABLED;
process.env.SMS_ENABLED = 'false';
const { api, smsOutbox } = await import('../helpers/index.js');
const { sendOtp } = await import('../../src/modules/auth/services/otp.service.js');
if (previousSmsEnabled === undefined) delete process.env.SMS_ENABLED;
else process.env.SMS_ENABLED = previousSmsEnabled;

describe('SMS-disabled authentication', () => {
  it('blocks mobile OTP creation before persistence or delivery', async () => {
    await expect(sendOtp({
      user: { _id: '000000000000000000000001', mobile: '9876500001' },
      channel: 'mobile',
      purpose: 'register',
    })).rejects.toMatchObject({
      status: 503,
      code: 'SMS_DISABLED',
    });

    expect(smsOutbox.some((entry) => entry.mobile === '9876500001')).toBe(false);
  });

  it('returns HTTP 503 for mobile OTP verification and resend without accepting a code', async () => {
    const options = await api().get('/api/v1/auth/verification-options');
    expect(options.status).toBe(200);
    expect(options.body.data.smsEnabled).toBe(false);

    const verifyMobile = await api().post('/api/v1/auth/verify-otp').send({
      identifier: '9876500001',
      channel: 'mobile',
      otp: '000000',
    });
    expect(verifyMobile.status).toBe(503);
    expect(verifyMobile.body.error.message).toMatch(/phone verification is temporarily unavailable/i);

    const resendMobile = await api().post('/api/v1/auth/resend-otp').send({
      identifier: '9876500001',
      channel: 'mobile',
    });
    expect(resendMobile.status).toBe(503);
  });
});
