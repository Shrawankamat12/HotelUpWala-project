import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthContext.jsx";
import { authApi } from "../../services/authService.js";
import { extractError } from "../../utils/format.js";
import {
  forgotPasswordSchema,
  loginSchema,
  registerCustomerSchema,
  resetPasswordSchema,
} from "../../validations/schemas.js";

const schemaMessage = (schema, values) => {
  const result = schema.safeParse(values);
  return result.success
    ? ""
    : result.error.issues[0]?.message || "Check the information you entered.";
};

function AuthShell({ eyebrow, title, description, children, footer }) {
  return (
    <section className="auth-page wrap">
      <div className="auth-art">
        <div className="auth-art-mark">
          <span>HU</span>
        </div>
        <span className="eyebrow">HotelUpWala</span>
        <h1>Make room for a little wonder.</h1>
        <p>Your next lovely stay is closer than you think.</p>
        <div className="auth-art-bottom">
          <ShieldCheck size={17} /> Trusted hotel partners, thoughtful stays.
        </div>
      </div>
      <div className="auth-panel">
        <div className="auth-panel-inner">
          <span className="eyebrow">{eyebrow}</span>
          <h2>{title}</h2>
          {description && <p className="auth-intro">{description}</p>}
          {children}
          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </div>
    </section>
  );
}

function PasswordInput({
  label,
  value,
  onChange,
  autoComplete = "new-password",
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="form-field">
      {label}
      <span className="password-input">
        <input
          type={visible ? "text" : "password"}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </span>
    </label>
  );
}

export default function AuthPage({ mode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const auth = useAuth("customer");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [verificationPending, setVerificationPending] = useState(false);
  const [verificationChannel, setVerificationChannel] = useState("mobile");
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    identifier: searchParams.get("identifier") || "",
    channel: searchParams.get("channel") || "mobile",
    otp: "",
    password: "",
    confirmPassword: "",
    acceptTerms: false,
    token: searchParams.get("token") || "",
  });
  const set = (key) => (event) =>
    setForm((current) => ({
      ...current,
      [key]:
        event.target.type === "checkbox"
          ? event.target.checked
          : event.target.value,
    }));
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setVerificationPending(false);
    setBusy(true);
    try {
      if (mode === "login") {
        const message = schemaMessage(loginSchema, {
          identifier: form.identifier,
          password: form.password,
        });
        if (message) throw new Error(message);
        await auth.login({
          identifier: form.identifier.trim(),
          password: form.password,
        });
        toast.success("Welcome back.");
        navigate(location.state?.from?.pathname || "/account", {
          replace: true,
        });
      } else if (mode === "register") {
        const payload = {
          name: form.name,
          email: form.email,
          mobile: form.mobile,
          password: form.password,
          confirmPassword: form.confirmPassword,
          acceptTerms: form.acceptTerms,
        };
        const message = schemaMessage(registerCustomerSchema, payload);
        if (message) throw new Error(message);
        const data = await authApi.register("customer", {
          name: form.name.trim(),
          email: form.email.trim(),
          mobile: form.mobile.trim(),
          password: form.password,
          acceptTerms: true,
        });
        toast.success(data.message || "Registration successful. Verification is pending.");
        const smsQuery = data.smsEnabled === false ? "&smsEnabled=false" : "";
        navigate(`/login?registered=1${smsQuery}`, { replace: true });
      } else if (mode === "verify") {
        if (!/^\d{6}$/.test(form.otp))
          throw new Error("Enter the 6-digit code we sent you.");
        await authApi.verifyOtp("customer", {
          identifier: form.identifier.trim(),
          channel: form.channel,
          otp: form.otp,
        });
        toast.success("Contact verified. You can now sign in.");
        navigate("/login", { replace: true });
      } else if (mode === "forgot") {
        const message = schemaMessage(forgotPasswordSchema, {
          email: form.email,
        });
        if (message) throw new Error(message);
        await authApi.forgotPassword("customer", { email: form.email.trim() });
        toast.success(
          "If an account exists, password reset instructions are on their way.",
        );
        setError("");
      } else if (mode === "reset") {
        const message = schemaMessage(resetPasswordSchema, {
          token: form.token,
          password: form.password,
          confirmPassword: form.confirmPassword,
        });
        if (message) throw new Error(message);
        await authApi.resetPassword("customer", {
          token: form.token,
          password: form.password,
        });
        toast.success("Password reset. You can sign in now.");
        navigate("/login", { replace: true });
      }
    } catch (err) {
      const apiError = err.response?.data?.error;
      if (mode === "login" && apiError?.code === "UNVERIFIED_ACCOUNT") {
        setVerificationPending(true);
        setVerificationChannel(apiError.details?.recommendedChannel || "mobile");
      }
      let message =
        err.message && !err.response ? err.message : extractError(err);
      if (mode === "register" && apiError?.code === "ALREADY_REGISTERED") {
        message = `${message}. Sign in to continue; if verification is pending, continue from the login page.`;
      }
      setError(message);
      if (err.response) toast.error(message);
    } finally {
      setBusy(false);
    }
  };

  const resendOtp = async () => {
    setBusy(true);
    try {
      await authApi.resendOtp("customer", {
        identifier: form.identifier.trim(),
        channel: form.channel,
      });
      toast.success("If the contact is eligible, a new code is on its way.");
    } catch (err) {
      toast.error(extractError(err));
    } finally {
      setBusy(false);
    }
  };

  if (mode === "login")
    return (
      <AuthShell
        eyebrow="Welcome back"
        title="Sign in to your account."
        description="Pick up where your next journey begins."
        footer={
          <>
            New to HotelUpWala? <Link to="/register">Create an account</Link>
          </>
        }
      >
        <form className="auth-form" onSubmit={submit}>
          {searchParams.get("registered") === "1" && (
            <p className="auth-hint" role="status">
              {searchParams.get("smsEnabled") === "false"
                ? "Registration successful. Verification is pending. Phone verification is temporarily unavailable; email verification can still be requested."
                : "Registration successful. Verification is pending. Sign in after verifying your email or mobile number."}
            </p>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {verificationPending && (
            <p className="auth-hint">
              <Link
                to={`/verify-otp?identifier=${encodeURIComponent(form.identifier.trim())}&channel=${verificationChannel}`}
              >
                Continue account verification
              </Link>
            </p>
          )}
          <label className="form-field">
            Email or mobile number
            <span className="input-icon">
              <UserRound size={17} />
              <input
                autoComplete="username"
                value={form.identifier}
                onChange={set("identifier")}
                required
              />
            </span>
          </label>
          <PasswordInput
            label="Password"
            value={form.password}
            onChange={set("password")}
            autoComplete="current-password"
          />
          <div className="form-inline">
            <span>Keep your account safe.</span>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
          <button className="huw-btn auth-submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </AuthShell>
    );

  if (mode === "register")
    return (
      <AuthShell
        eyebrow="A warm welcome"
        title="Create your account."
        description="Save your favourite stays and plan a better getaway."
        footer={
          <>
            Already with us? <Link to="/login">Sign in</Link>
          </>
        }
      >
        <form className="auth-form" onSubmit={submit}>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <label className="form-field">
            Full name
            <span className="input-icon">
              <UserRound size={17} />
              <input
                value={form.name}
                onChange={set("name")}
                autoComplete="name"
                required
              />
            </span>
          </label>
          <label className="form-field">
            Email address
            <span className="input-icon">
              <Mail size={17} />
              <input
                type="email"
                value={form.email}
                onChange={set("email")}
                autoComplete="email"
                required
              />
            </span>
          </label>
          <label className="form-field">
            Mobile number
            <span className="input-icon">
              <span className="country-prefix">+91</span>
              <input
                type="tel"
                value={form.mobile}
                onChange={set("mobile")}
                autoComplete="tel-national"
                placeholder="10-digit number"
                required
              />
            </span>
          </label>
          <PasswordInput
            label="Create password"
            value={form.password}
            onChange={set("password")}
          />
          <PasswordInput
            label="Confirm password"
            value={form.confirmPassword}
            onChange={set("confirmPassword")}
          />
          <label className="check-row auth-terms">
            <input
              type="checkbox"
              checked={form.acceptTerms}
              onChange={set("acceptTerms")}
            />
            <span>
              I agree to the{" "}
              <Link to="/terms-conditions">Terms &amp; Conditions</Link> and{" "}
              <Link to="/privacy-policy">Privacy Policy</Link>.
            </span>
          </label>
          <button className="huw-btn auth-submit" disabled={busy}>
            {busy ? "Creating account…" : "Create account"}
          </button>
          <p className="auth-hint">
            <ShieldCheck size={15} /> Your account remains pending until you
            verify your email or mobile number.
          </p>
        </form>
      </AuthShell>
    );

  if (mode === "verify")
    return (
      <AuthShell
        eyebrow="One more little thing"
        title="Verify your contact."
        description="Enter the 6-digit code sent to your email or mobile number."
        footer={
          <>
            Not expecting a code?{" "}
            <Link to="/register">Create a new account</Link>
          </>
        }
      >
        <form className="auth-form" onSubmit={submit}>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <label className="form-field">
            Email or mobile number
            <input
              value={form.identifier}
              onChange={set("identifier")}
              required
            />
          </label>
          <label className="form-field">
            Send code to
            <select value={form.channel} onChange={set("channel")}>
              <option value="mobile">Mobile number</option>
              <option value="email">Email address</option>
            </select>
          </label>
          <label className="form-field">
            6-digit verification code
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={form.otp}
              onChange={set("otp")}
              required
            />
          </label>
          <button className="huw-btn auth-submit" disabled={busy}>
            {busy ? "Verifying…" : "Verify and continue"}
          </button>
          <button
            type="button"
            className="text-button centered-action"
            onClick={resendOtp}
            disabled={busy}
          >
            Resend verification code
          </button>
        </form>
      </AuthShell>
    );

  if (mode === "forgot")
    return (
      <AuthShell
        eyebrow="Account recovery"
        title="Let’s get you back in."
        description="Enter your account email and we’ll send password reset instructions."
        footer={
          <Link to="/login">
            <ArrowLeft size={15} /> Back to sign in
          </Link>
        }
      >
        <form className="auth-form" onSubmit={submit}>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <label className="form-field">
            Email address
            <span className="input-icon">
              <Mail size={17} />
              <input
                type="email"
                value={form.email}
                onChange={set("email")}
                autoComplete="email"
                required
              />
            </span>
          </label>
          <button className="huw-btn auth-submit" disabled={busy}>
            {busy ? "Sending…" : "Send reset instructions"}
          </button>
          <p className="auth-hint">
            <KeyRound size={15} /> For your security, we never reveal whether an
            email is registered.
          </p>
        </form>
      </AuthShell>
    );

  return (
    <AuthShell
      eyebrow="Choose a new password"
      title="A fresh start."
      description="Create a new password to continue."
      footer={
        <Link to="/login">
          <ArrowLeft size={15} /> Back to sign in
        </Link>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <label className="form-field">
          Reset token
          <input value={form.token} onChange={set("token")} required />
        </label>
        <PasswordInput
          label="New password"
          value={form.password}
          onChange={set("password")}
        />
        <PasswordInput
          label="Confirm new password"
          value={form.confirmPassword}
          onChange={set("confirmPassword")}
        />
        <p className="auth-hint">
          <CheckCircle2 size={15} /> Use at least 8 characters, including a
          letter and a number.
        </p>
        <button className="huw-btn auth-submit" disabled={busy}>
          {busy ? "Updating…" : "Reset password"}
        </button>
      </form>
    </AuthShell>
  );
}
