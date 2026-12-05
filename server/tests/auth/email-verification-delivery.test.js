import { beforeEach, describe, expect, it, vi } from 'vitest';

const { model, sendMail } = vi.hoisted(() => ({
  model: {
    findOne: vi.fn(),
    countDocuments: vi.fn(),
    updateMany: vi.fn(),
    create: vi.fn(),
    updateOne: vi.fn(),
  },
  sendMail: vi.fn(),
}));

vi.mock('../../src/models/index.js', () => ({ OTPVerification: model }));
vi.mock('../../src/services/emailService.js', () => ({ sendMail }));
vi.mock('../../src/services/sms/index.js', () => ({
  assertSmsEnabled: vi.fn(),
  sendOtpSms: vi.fn(),
}));

const { sendOtp } = await import('../../src/modules/auth/services/otp.service.js');

beforeEach(() => {
  model.findOne.mockReturnValue({
    sort: () => ({ lean: async () => null }),
  });
  model.countDocuments.mockResolvedValue(0);
  model.updateMany.mockResolvedValue({});
  model.create.mockResolvedValue({ _id: 'verification-id' });
  model.updateOne.mockResolvedValue({ modifiedCount: 1 });
  sendMail.mockResolvedValue({ sent: false });
});

describe('email verification delivery', () => {
  it('returns the provider-backed resend cooldown without exposing the OTP', async () => {
    sendMail.mockResolvedValue({ sent: true });

    const result = await sendOtp({
      user: { _id: 'user-id', name: 'Pending user', email: 'pending@example.com' },
      channel: 'email',
      purpose: 'verify_contact',
    });

    expect(result).toEqual({ channel: 'email', expiresInMinutes: 10, resendAfterSeconds: 30 });
    expect(JSON.stringify(result)).not.toMatch(/\b\d{6}\b/);
  });

  it('does not report a verification code sent when production email delivery fails', async () => {
    await expect(sendOtp({
      user: { _id: 'user-id', name: 'Pending user', email: 'pending@example.com' },
      channel: 'email',
      purpose: 'register',
    })).rejects.toMatchObject({
      status: 503,
      code: 'EMAIL_DELIVERY_UNAVAILABLE',
    });

    expect(model.updateOne).toHaveBeenCalledWith(
      { _id: 'verification-id', consumedAt: null },
      { $set: { consumedAt: expect.any(Date) } },
    );
  });
});
