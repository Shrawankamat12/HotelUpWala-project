import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { sendOtpMock, verifyOtpMock, startSessionMock } = vi.hoisted(() => ({
  sendOtpMock: vi.fn(),
  verifyOtpMock: vi.fn(),
  startSessionMock: vi.fn(),
}));

vi.mock('../../src/modules/auth/services/otp.service.js', () => ({
  sendOtp: sendOtpMock,
  verifyOtp: verifyOtpMock,
}));

vi.mock('../../src/modules/auth/services/token.service.js', () => ({
  startSession: startSessionMock,
  revokeAllForUser: vi.fn(),
  verifyAccessToken: vi.fn(),
  sessionActive: vi.fn(),
}));

const previousSmsEnabled = process.env.SMS_ENABLED;
process.env.SMS_ENABLED = 'false';
const { User, Vendor } = await import('../../src/models/index.js');
const { registerCustomer, registerVendor, login } = await import('../../src/modules/auth/services/auth.service.js');
const { loadVendor } = await import('../../src/middlewares/auth.js');
if (previousSmsEnabled === undefined) delete process.env.SMS_ENABLED;
else process.env.SMS_ENABLED = previousSmsEnabled;

const completesWithin = async (promise, timeoutMs = 100) => {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('Registration waited for OTP delivery')), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};

beforeEach(() => {
  sendOtpMock.mockReset().mockImplementation(() => new Promise(() => {}));
  verifyOtpMock.mockReset();
  startSessionMock.mockReset();
});
afterEach(() => vi.restoreAllMocks());

describe('registration and pending authentication while SMS is disabled', () => {
  it('creates a customer response without starting OTP delivery', async () => {
    const user = { _id: '000000000000000000000001', email: 'customer@example.com', mobile: '9876500001' };
    vi.spyOn(User, 'create').mockResolvedValue(user);

    const result = await completesWithin(registerCustomer({
      name: 'Customer Example',
      email: user.email,
      mobile: user.mobile,
      password: 'Sup3rSecret',
    }));

    expect(result.user).toBe(user);
    expect(result.otpSentTo).toEqual([]);
    expect(result.verificationPending).toBe(true);
    expect(sendOtpMock).not.toHaveBeenCalled();
    expect(JSON.stringify(result)).not.toMatch(/\b\d{6}\b/);
  });

  it('creates a vendor without starting OTP delivery', async () => {
    const user = { _id: '000000000000000000000002', email: 'vendor@example.com', mobile: '9876500002' };
    vi.spyOn(User, 'create').mockResolvedValue(user);
    vi.spyOn(Vendor, 'create').mockResolvedValue({ userId: user._id });

    const result = await completesWithin(registerVendor({
      name: 'Vendor Example',
      email: user.email,
      mobile: user.mobile,
      password: 'Sup3rSecret',
      businessName: 'Example Hotel',
    }));

    expect(result.user).toBe(user);
    expect(result.otpSentTo).toEqual([]);
    expect(Vendor.create).toHaveBeenCalledOnce();
    expect(sendOtpMock).not.toHaveBeenCalled();
  });

  it('does not create another account or start OTP delivery for a duplicate', async () => {
    const duplicate = Object.assign(new Error('duplicate'), { code: 11000, keyPattern: { email: 1 } });
    vi.spyOn(User, 'create').mockRejectedValue(duplicate);

    await expect(registerCustomer({
      name: 'Existing Customer',
      email: 'existing@example.com',
      mobile: '9876500003',
      password: 'Sup3rSecret',
    })).rejects.toMatchObject({ status: 409, code: 'ALREADY_REGISTERED' });
    expect(sendOtpMock).not.toHaveBeenCalled();
  });

  it('keeps pending accounts blocked and permits verified accounts to start sessions', async () => {
    const pending = {
      role: 'customer',
      status: 'active',
      email: 'pending@example.com',
      mobile: '9876500003',
      emailVerified: false,
      mobileVerified: false,
      comparePassword: vi.fn().mockResolvedValue(true),
    };
    vi.spyOn(User, 'findOne').mockReturnValue({ select: vi.fn().mockResolvedValue(pending) });

    await expect(login('customer', {
      identifier: 'pending@example.com',
      password: 'Sup3rSecret',
    })).rejects.toMatchObject({
      status: 403,
      code: 'UNVERIFIED_ACCOUNT',
      details: {
        recommendedChannel: 'email',
        email: 'pending@example.com',
        maskedMobile: '******0003',
        smsEnabled: false,
        emailVerified: false,
        mobileVerified: false,
      },
    });
    expect(startSessionMock).not.toHaveBeenCalled();

    const verified = { ...pending, emailVerified: true };
    User.findOne.mockReturnValue({ select: vi.fn().mockResolvedValue(verified) });
    vi.spyOn(User, 'updateOne').mockResolvedValue({});
    startSessionMock.mockResolvedValue({ accessToken: 'access', refreshToken: 'refresh' });

    const result = await login('customer', {
      identifier: 'verified@example.com',
      password: 'Sup3rSecret',
    });
    expect(result.accessToken).toBe('access');
    expect(startSessionMock).toHaveBeenCalledOnce();
  });

  it('blocks unverified vendors from protected routes even if they have an old token', async () => {
    const next = vi.fn();
    const request = {
      user: { _id: '000000000000000000000004', emailVerified: false, mobileVerified: false },
    };
    const findVendor = vi.spyOn(Vendor, 'findOne');

    await loadVendor(request, {}, next);

    expect(next).toHaveBeenCalledWith(expect.objectContaining({ code: 'UNVERIFIED_ACCOUNT' }));
    expect(findVendor).not.toHaveBeenCalled();
  });
});
