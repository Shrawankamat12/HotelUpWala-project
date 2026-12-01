import { ImagePlus, KeyRound } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { authApi } from "../../services/authService.js";
import { customerService } from "../../services/customerService.js";
import { extractError, resolveMediaUrl } from "../../utils/format.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";

export function ProfilePage() {
  const auth = useAuth("customer");
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", mobile: "" });
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await customerService.getProfile();
      setProfile(data);
      setForm({
        name: data.name || "",
        email: data.email || "",
        mobile: data.mobile || "",
      });
    } catch (err) {
      setError(extractError(err, "Your profile could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await customerService.updateProfile(form);
      setProfile(result.user);
      auth.setUser(result.user);
      toast.success(
        result.verificationRequired?.length
          ? `Updated. Verify your new ${result.verificationRequired.join(" and ")}.`
          : "Profile updated.",
      );
    } catch (err) {
      setError(extractError(err, "Profile changes could not be saved."));
    } finally {
      setBusy(false);
    }
  };
  const uploadPhoto = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const res = await customerService.uploadProfileImage(file);
      setProfile((p) => ({ ...p, profileImage: res.profileImage }));
      toast.success("Profile photo updated.");
    } catch (err) {
      toast.error(extractError(err, "Could not upload photo."));
    } finally {
      setBusy(false);
      event.target.value = "";
    }
  };
  const changePassword = async (event) => {
    event.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }
    setPwBusy(true);
    try {
      await authApi.changePassword("customer", {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      toast.success("Password updated. Other devices were signed out.");
      setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      toast.error(extractError(err, "Could not change password."));
    } finally {
      setPwBusy(false);
    }
  };
  if (loading) return <PageLoader message="Loading your profile..." />;
  return (
    <CustomerFrame
      title="Profile"
      description="Keep the contact details for your bookings up to date."
    >
      {error && <ErrorState message={error} onRetry={load} />}
      <div className="customer-columns">
        <form
          className="customer-panel customer-form profile-form"
          onSubmit={save}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginBottom: 8,
            }}
          >
            {profile?.profileImage?.url ? (
              <img
                src={resolveMediaUrl(profile.profileImage.url)}
                alt={profile.name}
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: "50%",
                  objectFit: "cover",
                }}
              />
            ) : (
              <div
                className="avc"
                style={{ width: 56, height: 56, fontSize: 20 }}
              >
                {profile?.name?.slice(0, 1)?.toUpperCase() || "U"}
              </div>
            )}
            <label
              className="huw-btn line sm"
              style={{ cursor: "pointer", margin: 0 }}
            >
              <ImagePlus size={14} /> Upload photo
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: "none" }}
                onChange={uploadPhoto}
                disabled={busy}
              />
            </label>
          </div>
          <label>
            Full name
            <input
              className="huw-input"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              minLength="2"
              required
            />
          </label>
          <label>
            Email
            <input
              className="huw-input"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              required
            />
          </label>
          <label>
            Mobile
            <input
              className="huw-input"
              type="tel"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              required
            />
          </label>
          <div className="customer-verification">
            <span>
              Email: {profile?.emailVerified ? "Verified" : "Not verified"}
            </span>
            <span>
              Mobile: {profile?.mobileVerified ? "Verified" : "Not verified"}
            </span>
          </div>
          <button className="huw-btn" type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save profile"}
          </button>
        </form>
        <form
          className="customer-panel customer-form"
          onSubmit={changePassword}
        >
          <h2>
            <KeyRound size={18} style={{ display: "inline", marginRight: 6 }} />
            Change password
          </h2>
          <label>
            Current password
            <input
              className="huw-input"
              type="password"
              value={pwForm.currentPassword}
              onChange={(e) =>
                setPwForm({ ...pwForm, currentPassword: e.target.value })
              }
              required
            />
          </label>
          <label>
            New password (min 8 chars)
            <input
              className="huw-input"
              type="password"
              minLength="8"
              value={pwForm.newPassword}
              onChange={(e) =>
                setPwForm({ ...pwForm, newPassword: e.target.value })
              }
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              className="huw-input"
              type="password"
              minLength="8"
              value={pwForm.confirmPassword}
              onChange={(e) =>
                setPwForm({ ...pwForm, confirmPassword: e.target.value })
              }
              required
            />
          </label>
          <button className="huw-btn navy" type="submit" disabled={pwBusy}>
            {pwBusy ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </CustomerFrame>
  );
}
