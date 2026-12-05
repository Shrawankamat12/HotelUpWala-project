import { ArrowLeft, ArrowRight, Building2, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext.jsx';
import { authApi } from '../../services/authService.js';
import { extractError } from '../../utils/format.js';
import { Field } from '../components/shared.jsx';
import BrandMark from '../../components/ui/BrandMark.jsx';
import { CUSTOMER_PORTAL_URL } from '../../utils/constants.js';
import '../../styles/vendor/layout.css';

const fieldValue = (event) =>
  event.target.type === 'checkbox' ? event.target.checked : event.target.value;

export default function VendorAuthPage({ mode, vendorPortalUrl }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [query] = useSearchParams();
  const auth = useAuth('vendor');
  const hasSmsSetting = typeof location.state?.smsEnabled === 'boolean' || query.has('smsEnabled');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [smsConfigLoaded, setSmsConfigLoaded] = useState(hasSmsSetting);
  const [smsConfigError, setSmsConfigError] = useState(false);
  const [verificationContext, setVerificationContext] = useState({
    email: location.state?.email || '',
    mobile: location.state?.mobile || '',
    maskedMobile: location.state?.maskedMobile || '',
    smsEnabled: location.state?.smsEnabled ?? (query.has('smsEnabled') && query.get('smsEnabled') !== 'false'),
    emailVerified: location.state?.emailVerified ?? null,
    mobileVerified: location.state?.mobileVerified ?? null,
    recommendedChannel: location.state?.recommendedChannel || 'email',
    notice: location.state?.notice || '',
  });
  const [accountEmail, setAccountEmail] = useState(
    location.state?.email || (query.get('identifier')?.includes('@') ? query.get('identifier') : ''),
  );
  const [codeRequested, setCodeRequested] = useState(false);
  const [verificationMessage, setVerificationMessage] = useState('');
  const [values, setValues] = useState({
    name: '',
    ownerName: '',
    email: '',
    mobile: '',
    businessName: '',
    businessEmail: '',
    businessMobile: '',
    password: '',
    confirmPassword: '',
    identifier: location.state?.email || query.get('identifier') || '',
    channel: location.state?.recommendedChannel || query.get('channel') || 'email',
    otp: '',
    token: query.get('token') || '',
    acceptTerms: false,
  });
  const [requestingChannel, setRequestingChannel] = useState('');
  const [resendCountdown, setResendCountdown] = useState({ email: 0, mobile: 0 });
  useEffect(() => {
    if (!Object.values(resendCountdown).some((seconds) => seconds > 0)) return undefined;
    const timer = window.setInterval(() => {
      setResendCountdown((current) => Object.fromEntries(
        Object.entries(current).map(([channel, seconds]) => [channel, Math.max(0, seconds - 1)]),
      ));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCountdown]);
  useEffect(() => {
    if (mode !== 'verify' || smsConfigLoaded) return undefined;
    let active = true;
    authApi.verificationOptions('vendor')
      .then(({ smsEnabled }) => {
        if (!active) return;
        setVerificationContext((current) => ({ ...current, smsEnabled: smsEnabled === true }));
        setSmsConfigError(false);
        setSmsConfigLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setSmsConfigError(true);
        setError('Mobile OTP availability could not be confirmed and is disabled for safety. Email verification remains available.');
        setSmsConfigLoaded(true);
      });
    return () => { active = false; };
  }, [mode, smsConfigLoaded]);
  const update = (key) => (value) => setValues((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await auth.login({ identifier: values.identifier.trim(), password: values.password });
        toast.success('Welcome to your partner workspace.');
        navigate('/vendor/dashboard', { replace: true });
        return;
      }
      if (mode === 'register') {
        if (!values.acceptTerms) throw new Error('Please accept the terms and conditions.');
        const data = await authApi.register('vendor', {
          name: values.name.trim(),
          ownerName: values.ownerName.trim() || values.name.trim(),
          email: values.email.trim(),
          mobile: values.mobile.trim(),
          password: values.password,
          businessName: values.businessName.trim(),
          businessEmail: values.businessEmail.trim() || undefined,
          businessMobile: values.businessMobile.trim() || undefined,
          acceptTerms: true,
        });
        toast.success(data?.message || 'Registration successful. Verification is pending.');
        const verification = {
          email: data?.user?.email || values.email.trim(),
          mobile: data?.user?.mobile || values.mobile.trim(),
          smsEnabled: data?.smsEnabled !== false,
          emailVerified: false,
          mobileVerified: false,
          recommendedChannel: data?.smsEnabled ? 'mobile' : 'email',
          notice: 'Your account is not verified. Please complete verification to continue.',
        };
        setVerificationContext(verification);
        setAccountEmail(verification.email);
        setValues((current) => ({
          ...current,
          identifier: verification.email,
          channel: verification.recommendedChannel,
          otp: '',
        }));
        setSmsConfigLoaded(true);
        setSmsConfigError(false);
        setCodeRequested(false);
        navigate('/vendor/verify-account', {
          replace: true,
          state: verification,
        });
        return;
      }
      if (mode === 'forgot') {
        await authApi.forgotPassword('vendor', { email: values.email.trim() });
        toast.success('If a partner account exists, reset instructions have been sent.');
        return;
      }
      if (mode === 'reset') {
        if (values.password !== values.confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        await authApi.resetPassword('vendor', {
          token: values.token.trim(),
          password: values.password,
        });
        toast.success('Password reset. You can sign in now.');
        navigate('/vendor/login', { replace: true });
        return;
      }
      if (!/^\d{6}$/.test(values.otp)) throw new Error('Enter the 6-digit code we sent you.');
      const result = await authApi.verifyOtp('vendor', {
        identifier: accountEmail || values.identifier.trim(),
        channel: values.channel,
        otp: values.otp,
      });
      if (result.verified !== values.channel) {
        throw new Error('Verification was not confirmed. Please try again.');
      }
      toast.success(`${values.channel === 'email' ? 'Email' : 'Mobile number'} verified. You can sign in.`);
      const loginPath = '/vendor/login';
      if (externalVendorLogin) {
        window.location.assign(`${vendorPortalUrl}${loginPath}?identifier=${encodeURIComponent(accountEmail)}`);
      } else {
        navigate(loginPath, { replace: true, state: { email: accountEmail } });
      }
    } catch (requestError) {
      const apiError = requestError.response?.data?.error;
      if (mode === 'login' && apiError?.code === 'UNVERIFIED_ACCOUNT') {
        const context = {
          email: apiError.details?.email || '',
          maskedMobile: apiError.details?.maskedMobile || '',
          smsEnabled: apiError.details?.smsEnabled === true,
          emailVerified: apiError.details?.emailVerified ?? false,
          mobileVerified: apiError.details?.mobileVerified ?? false,
          recommendedChannel: apiError.details?.recommendedChannel || 'email',
          notice: 'Your account is not verified. Please complete verification to continue.',
        };
        setVerificationContext(context);
        setAccountEmail(context.email);
        setValues((current) => ({
          ...current,
          identifier: context.email,
          channel: context.recommendedChannel,
          otp: '',
        }));
        setResendCountdown({ email: 0, mobile: 0 });
        setSmsConfigLoaded(true);
        setSmsConfigError(false);
        navigate('/vendor/verify-account', { replace: true, state: context });
        return;
      }
      let message =
        requestError.message && !requestError.response
          ? requestError.message
          : extractError(requestError, 'We could not complete that request.');
      if (mode === 'register' && apiError?.code === 'ALREADY_REGISTERED') {
        message = `${message}. Sign in to continue; if verification is pending, continue from the login page.`;
      }
      setError(message);
      if (requestError.response) toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const requestVerificationCode = async (channel) => {
    setBusy(true);
    setRequestingChannel(channel);
    setError('');
    setVerificationMessage('');
    try {
      const identifier = accountEmail || values.identifier.trim();
      if (!identifier) throw new Error('Enter the email address for this account.');
      if (channel === 'mobile' && !verificationContext.smsEnabled) {
        throw new Error('Mobile OTP is temporarily unavailable.');
      }
      const response = await authApi.resendOtp('vendor', {
        identifier,
        channel,
      });
      if (response.sent) {
        setValues((current) => ({ ...current, channel, otp: '' }));
        setCodeRequested(true);
        const cooldown = Number.isFinite(response.resendAfterSeconds)
          ? response.resendAfterSeconds
          : 30;
        setResendCountdown((current) => ({ ...current, [channel]: cooldown }));
        setVerificationMessage(
          `If this account is eligible, a ${channel === 'email' ? 'verification email' : 'mobile code'} has been requested. Enter the code after it arrives.`,
        );
      }
    } catch (requestError) {
      const apiError = requestError.response?.data?.error;
      if (apiError?.code === 'SMS_DISABLED') {
        setVerificationContext((current) => ({ ...current, smsEnabled: false }));
        setSmsConfigLoaded(true);
        setSmsConfigError(false);
      }
      setError(requestError.message && !requestError.response
        ? requestError.message
        : extractError(requestError));
    } finally {
      setRequestingChannel('');
      setBusy(false);
    }
  };

  const register = mode === 'register';
  const verify = mode === 'verify';
  const forgot = mode === 'forgot';
  const reset = mode === 'reset';
  const externalVendorLogin = vendorPortalUrl
    && window.location.origin !== new URL(vendorPortalUrl).origin;
  const vendorLoginLink = externalVendorLogin
    ? <a href={`${vendorPortalUrl}/vendor/login`}>Sign in</a>
    : <Link to="/vendor/login">Sign in</Link>;

  const subtitle = register
    ? 'Create your partner account. A few quick details are all we need to get started.'
    : verify
      ? 'Choose an available method to verify your partner account.'
      : forgot
        ? 'Enter your partner account email to receive reset instructions.'
        : reset
          ? 'Enter your reset token and choose a new password.'
          : 'Sign in to manage your properties, reservations and payouts.';

  return (
    <div className="vendor-auth-page">
      <aside className="vendor-auth-aside">
        <a href={CUSTOMER_PORTAL_URL || '/'} className="vendor-brand">
          <BrandMark className="vendor-brand-mark" alt="" />
          <span className="vendor-brand-copy">
            <b>hotelupwala</b>
            <small>PARTNER PORTAL</small>
          </span>
        </a>
        <div className="vendor-auth-message">
          <span className="vendor-eyebrow">A better way to host</span>
          <h1>Your place in the spotlight.</h1>
          <p>
            One calm, considered workspace to share your property with travellers and run your
            hospitality business.
          </p>
        </div>
        <div className="vendor-auth-aside-foot">
          <ShieldCheck size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} /> Secure partner
          access
        </div>
      </aside>
      <main className="vendor-auth-main">
        <div className="vendor-auth-form-wrap">
          {(verify || forgot || reset) && (
            <div className="vendor-auth-back">
              <ArrowLeft size={14} /> {vendorLoginLink}
            </div>
          )}
          <span className="vendor-eyebrow">
            {register
              ? 'Become a partner'
              : verify
                ? 'Almost there'
                : forgot || reset
                  ? 'Account recovery'
                  : 'Partner sign in'}
          </span>
          <h2>
            {register
              ? 'List your property.'
              : verify
                ? 'Confirm it’s you.'
                : forgot
                  ? 'Forgot password.'
                  : reset
                    ? 'Reset password.'
                    : 'Good to see you again.'}
          </h2>
          <p>{subtitle}</p>
          {mode === 'login' && query.get('registered') === '1' && (
            <div className="v-alert success" role="status">
              {query.get('smsEnabled') === 'false'
                ? 'Registration successful. Verification is pending. Phone verification is temporarily unavailable; email verification can still be requested.'
                : 'Registration successful. Verification is pending. Sign in after verifying your email or mobile number.'}
            </div>
          )}
          {error && (
            <div className="v-alert error" role="alert">
              {error}
            </div>
          )}
          <form className="vendor-auth-form" onSubmit={submit}>
            {register && (
              <>
                <Field
                  label="Business / property name"
                  value={values.businessName}
                  onChange={update('businessName')}
                  placeholder="e.g. The Willow House"
                  required
                  autoComplete="organization"
                />
                <div className="v-form-grid">
                  <Field
                    label="Account holder name"
                    value={values.name}
                    onChange={update('name')}
                    placeholder="Your full name"
                    required
                    autoComplete="name"
                  />
                  <Field
                    label="Owner name (if different)"
                    value={values.ownerName}
                    onChange={update('ownerName')}
                    placeholder="Optional"
                  />
                  <Field
                    label="Personal email"
                    value={values.email}
                    onChange={update('email')}
                    type="email"
                    placeholder="you@business.com"
                    required
                    autoComplete="email"
                  />
                  <Field
                    label="Mobile number"
                    value={values.mobile}
                    onChange={update('mobile')}
                    type="tel"
                    placeholder="10-digit mobile number"
                    required
                    autoComplete="tel"
                  />
                  <Field
                    label="Business email (optional)"
                    value={values.businessEmail}
                    onChange={update('businessEmail')}
                    type="email"
                    placeholder="reservations@business.com"
                  />
                  <Field
                    label="Business mobile (optional)"
                    value={values.businessMobile}
                    onChange={update('businessMobile')}
                    type="tel"
                    placeholder="Business contact number"
                  />
                </div>
                <Field
                  label="Create password"
                  value={values.password}
                  onChange={update('password')}
                  type="password"
                  required
                  autoComplete="new-password"
                />
                <label className="v-inline">
                  <input
                    type="checkbox"
                    checked={values.acceptTerms}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, acceptTerms: fieldValue(event) }))
                    }
                  />
                  <span>
                    I agree to the{' '}
                    <a href={`${CUSTOMER_PORTAL_URL}/terms-conditions`}>Terms &amp; Conditions</a> and{' '}
                    <a href={`${CUSTOMER_PORTAL_URL}/privacy-policy`}>Privacy Policy</a>.
                  </span>
                </label>
              </>
            )}
            {mode === 'login' && (
              <>
                <Field
                  label="Email or mobile number"
                  value={values.identifier}
                  onChange={update('identifier')}
                  placeholder="you@business.com or mobile"
                  required
                  autoComplete="username"
                />
                <Field
                  label="Password"
                  value={values.password}
                  onChange={update('password')}
                  type="password"
                  required
                  autoComplete="current-password"
                />
                <div style={{ textAlign: 'right', fontSize: 12 }}>
                  <Link to="/vendor/forgot-password" className="v-link">
                    Forgot password?
                  </Link>
                </div>
              </>
            )}
            {verify && (
              <>
                <div className="v-alert" role="status">
                  {verificationContext.notice || 'Your account is not verified. Please complete verification to continue.'}
                </div>
                <Field
                  label="Registered email"
                  type="email"
                  value={accountEmail}
                  onChange={setAccountEmail}
                  placeholder="you@business.com"
                  required
                  readOnly={Boolean(verificationContext.email)}
                />
                <div className="v-alert">
                  Registered mobile:{' '}
                  {verificationContext.maskedMobile
                    || (verificationContext.mobile
                      ? `+91 ${'*'.repeat(Math.max(0, verificationContext.mobile.length - 4))}${verificationContext.mobile.slice(-4)}`
                      : 'Not available')}
                </div>
                <div className="v-alert" role="status">
                  Email status: {verificationContext.emailVerified === true ? 'Verified' : verificationContext.emailVerified === false ? 'Pending' : 'Not checked'}.
                  {' '}Mobile status: {verificationContext.mobileVerified === true ? 'Verified' : verificationContext.mobileVerified === false ? 'Pending' : 'Not checked'}.
                  {' '}Recommended method: {verificationContext.recommendedChannel === 'mobile' && verificationContext.smsEnabled ? 'Mobile OTP' : 'Email'}.
                </div>
                <button
                  type="button"
                  className="v-btn"
                  onClick={() => requestVerificationCode('email')}
                  disabled={busy || resendCountdown.email > 0}
                >
                  {requestingChannel === 'email' ? 'Requesting…' : 'Send Verification Email'}
                </button>
                <button
                  type="button"
                  className="text-button centered-action"
                  onClick={() => requestVerificationCode('mobile')}
                  disabled={busy || !smsConfigLoaded || !verificationContext.smsEnabled || resendCountdown.mobile > 0}
                >
                  {!smsConfigLoaded
                    ? 'Checking Mobile OTP Availability…'
                    : verificationContext.smsEnabled
                    ? 'Send Mobile OTP'
                    : 'Verify Mobile Number (OTP) — temporarily unavailable'}
                </button>
                {smsConfigError && (
                  <div className="v-alert" role="status">
                    Mobile OTP availability could not be confirmed and is disabled for safety.
                  </div>
                )}
                {smsConfigLoaded && !smsConfigError && !verificationContext.smsEnabled && (
                  <div className="v-alert" role="status">
                    Mobile OTP is temporarily unavailable while SMS service is disabled.
                  </div>
                )}
                {verificationMessage && (
                  <div className="v-alert" role="status">{verificationMessage}</div>
                )}
                {codeRequested && (
                  <Field
                    label="6-digit verification code"
                    value={values.otp}
                    onChange={update('otp')}
                    placeholder="Enter code"
                    required
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                  />
                )}
              </>
            )}
            {forgot && (
              <Field
                label="Account email"
                type="email"
                value={values.email}
                onChange={update('email')}
                placeholder="you@business.com"
                required
              />
            )}
            {reset && (
              <>
                <Field
                  label="Reset token"
                  value={values.token}
                  onChange={update('token')}
                  required
                />
                <Field
                  label="New password"
                  type="password"
                  value={values.password}
                  onChange={update('password')}
                  required
                />
                <Field
                  label="Confirm new password"
                  type="password"
                  value={values.confirmPassword}
                  onChange={update('confirmPassword')}
                  required
                />
              </>
            )}
            {(!verify || codeRequested) && <button type="submit" className="v-btn" disabled={busy}>
              {busy ? (
                'Please wait…'
              ) : register ? (
                <>
                  <Building2 size={16} /> Create partner account
                </>
              ) : verify ? (
                <>
                  Verify {values.channel === 'email' ? 'Email' : 'Mobile Number'} <ArrowRight size={15} />
                </>
              ) : forgot ? (
                'Send reset instructions'
              ) : reset ? (
                'Reset password'
              ) : (
                <>
                  Sign in to workspace <ArrowRight size={15} />
                </>
              )}
            </button>}
            {verify && codeRequested && (
              <>
                <button
                  type="button"
                  className="text-button centered-action"
                  onClick={() => requestVerificationCode(values.channel)}
                  disabled={busy || resendCountdown[values.channel] > 0}
                >
                  {requestingChannel === values.channel
                    ? 'Requesting…'
                    : values.channel === 'email'
                      ? `Resend verification email${resendCountdown.email > 0 ? ` (${resendCountdown.email}s)` : ''}`
                      : `Resend SMS OTP${resendCountdown.mobile > 0 ? ` (${resendCountdown.mobile}s)` : ''}`}
                </button>
                {resendCountdown[values.channel] > 0 && (
                  <div className="v-alert" role="status">
                    You can resend this code in {resendCountdown[values.channel]} seconds.
                  </div>
                )}
              </>
            )}
          </form>
          <div className="vendor-auth-links">
            {register ? (
              <>
                Already a partner?{' '}
                {vendorPortalUrl ? (
                  <a href={`${vendorPortalUrl}/vendor/login`}>Sign in</a>
                ) : (
                  <Link to="/vendor/login">Sign in</Link>
                )}
              </>
            ) : verify ? (
              <>
                Already verified? {vendorLoginLink}
              </>
            ) : (
              <>
                New to HotelUpWala? <Link to="/vendor/register">Create your partner account</Link>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
