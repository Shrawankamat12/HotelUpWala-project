import { ArrowLeft, ArrowRight, Building2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  const [query] = useSearchParams();
  const auth = useAuth('vendor');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [verificationPending, setVerificationPending] = useState(false);
  const [verificationChannel, setVerificationChannel] = useState('mobile');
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
    identifier: query.get('identifier') || '',
    channel: query.get('channel') || 'mobile',
    otp: '',
    token: query.get('token') || '',
    acceptTerms: false,
  });
  const update = (key) => (value) => setValues((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setVerificationPending(false);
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
        const smsQuery = data?.smsEnabled === false ? '&smsEnabled=false' : '';
        const loginPath = `/vendor/login?registered=1${smsQuery}`;
        if (vendorPortalUrl) {
          window.location.assign(`${vendorPortalUrl}${loginPath}`);
        } else {
          navigate(loginPath, { replace: true });
        }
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
      await authApi.verifyOtp('vendor', {
        identifier: values.identifier.trim(),
        channel: values.channel,
        otp: values.otp,
      });
      toast.success('Contact verified. You can now sign in.');
      navigate('/vendor/login', { replace: true });
    } catch (requestError) {
      const apiError = requestError.response?.data?.error;
      if (mode === 'login' && apiError?.code === 'UNVERIFIED_ACCOUNT') {
        setVerificationPending(true);
        setVerificationChannel(apiError.details?.recommendedChannel || 'mobile');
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

  const resendOtp = async () => {
    setBusy(true);
    setError('');
    try {
      await authApi.resendOtp('vendor', {
        identifier: values.identifier.trim(),
        channel: values.channel,
      });
      toast.success('If this contact is eligible, a new code is on its way.');
    } catch (requestError) {
      setError(extractError(requestError));
    } finally {
      setBusy(false);
    }
  };

  const register = mode === 'register';
  const verify = mode === 'verify';
  const forgot = mode === 'forgot';
  const reset = mode === 'reset';

  const subtitle = register
    ? 'Create your partner account. A few quick details are all we need to get started.'
    : verify
      ? 'Enter the one-time code we sent to your registered email or mobile.'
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
            <Link className="vendor-auth-back" to="/vendor/login">
              <ArrowLeft size={14} /> Back to sign in
            </Link>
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
          {mode === 'login' && verificationPending && (
            <Link
              className="v-link"
              to={`/vendor/verify-otp?identifier=${encodeURIComponent(values.identifier.trim())}&channel=${verificationChannel}`}
            >
              Continue account verification
            </Link>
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
                <Field
                  label="Email or mobile number"
                  value={values.identifier}
                  onChange={update('identifier')}
                  required
                  autoComplete="username"
                />
                <Field
                  label="Send code to"
                  value={values.channel}
                  onChange={update('channel')}
                  options={['mobile', 'email']}
                />
                <Field
                  label="6-digit verification code"
                  value={values.otp}
                  onChange={update('otp')}
                  placeholder="000000"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  autoComplete="one-time-code"
                />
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
            <button type="submit" className="v-btn" disabled={busy}>
              {busy ? (
                'Please wait…'
              ) : register ? (
                <>
                  <Building2 size={16} /> Create partner account
                </>
              ) : verify ? (
                <>
                  Verify contact <ArrowRight size={15} />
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
            </button>
            {verify && (
              <button
                type="button"
                className="text-button centered-action"
                onClick={resendOtp}
                disabled={busy}
              >
                Resend verification code
              </button>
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
                Already verified? <Link to="/vendor/login">Sign in</Link>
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
