import { Pencil, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import { customerService } from "../../services/customerService.js";
import { extractError } from "../../utils/format.js";
import { valueOf, listOf, emptyAddress } from "../utils/customerUtils.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";

export function AddressesPage() {
  const [addresses, setAddresses] = useState([]);
  const [form, setForm] = useState(emptyAddress);
  const [editing, setEditing] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setAddresses(listOf(await customerService.listAddresses()));
    } catch (err) {
      setError(extractError(err, "Saved addresses could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (editing) await customerService.updateAddress(editing, form);
      else await customerService.addAddress(form);
      setForm(emptyAddress);
      setEditing("");
      await load();
      toast.success("Address saved.");
    } catch (err) {
      setError(extractError(err, "Address could not be saved."));
    } finally {
      setBusy(false);
    }
  };
  const edit = (address) => {
    setEditing(valueOf(address));
    setForm({ ...emptyAddress, ...address });
  };
  const remove = async (address) => {
    try {
      await customerService.deleteAddress(valueOf(address));
      await load();
      toast.success("Address removed.");
    } catch (err) {
      toast.error(extractError(err, "Address could not be removed."));
    }
  };
  return (
    <CustomerFrame
      title="Saved addresses"
      description="Manage addresses associated with your account."
    >
      {loading ? (
        <PageLoader message="Loading addresses..." />
      ) : error && !addresses.length ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          {error && <ErrorState message={error} />}
          <div className="customer-address-list">
            {addresses.map((address) => (
              <article
                className="customer-panel address-card"
                key={valueOf(address)}
              >
                <div>
                  <div className="customer-inline">
                    <h2>{address.label || "Saved address"}</h2>
                    {address.isDefault && <span className="tag">Default</span>}
                  </div>
                  <p>
                    {address.line1}
                    {address.line2 ? `, ${address.line2}` : ""}
                  </p>
                  <p>
                    {[
                      address.city,
                      address.state,
                      address.postalCode,
                      address.country,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                <div className="customer-actions">
                  <button
                    className="text-button"
                    type="button"
                    onClick={() => edit(address)}
                  >
                    <Pencil size={14} /> Edit
                  </button>
                  <button
                    className="text-button danger-text"
                    type="button"
                    onClick={() => remove(address)}
                  >
                    <Trash2 size={14} /> Remove
                  </button>
                </div>
              </article>
            ))}
          </div>
          {!addresses.length && (
            <EmptyState
              title="No saved addresses"
              description="Add an address for easier account management."
            />
          )}
          <form
            className="customer-panel customer-form address-form"
            onSubmit={submit}
          >
            <h2>{editing ? "Edit address" : "Add an address"}</h2>
            <div className="customer-form-grid">
              <label>
                Label
                <input
                  className="huw-input"
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="Home, work…"
                />
              </label>
              <label>
                Address line 1
                <input
                  className="huw-input"
                  value={form.line1}
                  onChange={(e) => setForm({ ...form, line1: e.target.value })}
                  minLength="3"
                  required
                />
              </label>
              <label>
                Address line 2
                <input
                  className="huw-input"
                  value={form.line2}
                  onChange={(e) => setForm({ ...form, line2: e.target.value })}
                />
              </label>
              <label>
                City
                <input
                  className="huw-input"
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  minLength="2"
                  required
                />
              </label>
              <label>
                State
                <input
                  className="huw-input"
                  value={form.state}
                  onChange={(e) => setForm({ ...form, state: e.target.value })}
                  minLength="2"
                  required
                />
              </label>
              <label>
                PIN code
                <input
                  className="huw-input"
                  inputMode="numeric"
                  pattern="[0-9]{6}"
                  value={form.postalCode}
                  onChange={(e) =>
                    setForm({ ...form, postalCode: e.target.value })
                  }
                  required
                />
              </label>
              <label>
                Country
                <input
                  className="huw-input"
                  value={form.country}
                  onChange={(e) =>
                    setForm({ ...form, country: e.target.value })
                  }
                />
              </label>
            </div>
            <label className="check-label">
              <input
                type="checkbox"
                checked={Boolean(form.isDefault)}
                onChange={(e) =>
                  setForm({ ...form, isDefault: e.target.checked })
                }
              />{" "}
              Set as default address
            </label>
            <div className="customer-actions">
              <button className="huw-btn" type="submit" disabled={busy}>
                {busy ? "Saving…" : editing ? "Save changes" : "Add address"}
              </button>
              {editing && (
                <button
                  className="huw-btn line"
                  type="button"
                  onClick={() => {
                    setEditing("");
                    setForm(emptyAddress);
                  }}
                >
                  Cancel edit
                </button>
              )}
            </div>
          </form>
        </>
      )}
    </CustomerFrame>
  );
}
