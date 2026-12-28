import { useCallback, useEffect, useState } from "react";
import AdminResourcePage from "../components/resources/AdminResourcePage.jsx";
import { adminService } from "../../../services/adminService.js";
import { reason, statusFilter } from "../utils/adminManagement.js";
import toast from "react-hot-toast";
import { extractError } from "../../../utils/format.js";

const hotelImagePreview = (row) => row.images?.[0]?.url
  ? <img className="w-14 h-[38px] block object-cover rounded bg-admin-surface" src={row.images[0].url} alt={`${row.hotelName} preview`} loading="lazy" />
  : <span className="text-admin-muted">No image</span>;

function PendingHotelReviews() {
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await adminService.listHotelChangeRequests());
    } catch (err) {
      setError(extractError(err, 'Could not load property change requests.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const decide = async (item, decision) => {
    let note;
    if (decision === 'reject') {
      note = reason('Reason for rejecting this submission');
      if (!note) return;
    }
    try {
      if (item.type === 'privacy_policy') {
        await adminService.decideHotelPrivacyPolicy(item.hotel.id, item.version.version, decision, note);
      } else {
        await adminService.decideHotelChangeRequest(item.hotel.id, item.request._id, decision, note);
      }
      toast.success(decision === 'approve' ? 'Submission approved.' : 'Submission rejected.');
      await load();
    } catch (err) {
      toast.error(extractError(err, 'Could not review this submission.'));
    }
  };

  return (
    <section className="min-w-0 border border-admin-border rounded-lg bg-admin-white p-4 shadow-[0_1px_2px_rgb(16_24_40_/_5%)]">
      <header className="mb-3 flex items-start justify-between gap-3">
        <div><h2 className="m-0 text-base font-semibold text-admin-ink">Property & policy reviews</h2><p className="mt-1 mb-0 text-[13px] text-admin-muted">Review submitted property changes and hotel Privacy Policy versions.</p></div>
        <button type="button" className="min-h-[34px] rounded-md border border-admin-border px-3 text-[13px] text-admin-text" onClick={load}>Refresh</button>
      </header>
      {loading ? <p className="text-[13px] text-admin-muted">Loading review queue…</p>
        : error ? <p role="alert" className="text-[13px] text-admin-danger">{error}</p>
          : items.length === 0 ? <p className="text-[13px] text-admin-muted">No property or policy changes are awaiting review.</p>
            : <div className="grid gap-3">
              {items.map((item) => {
                const title = item.type === 'privacy_policy'
                  ? `Privacy Policy v${item.version.version}`
                  : 'Property change request';
                const submitted = item.type === 'privacy_policy' ? item.version : item.request;
                const content = item.type === 'privacy_policy'
                  ? item.version.content
                  : JSON.stringify({ ...item.request.changes, ...(item.policy ? { privacyPolicy: item.policy.content } : {}) }, null, 2);
                const key = `${item.type}-${item.hotel.id}-${submitted._id || submitted.version}`;
                return (
                  <article key={key} className="rounded-lg border border-admin-border-muted p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><strong className="text-[14px] text-admin-ink">{item.hotel.hotelName}</strong><p className="m-0 text-[12.5px] text-admin-muted">{item.hotel.city} · {item.hotel.vendorName || 'Partner'} · {title}</p></div>
                      <div className="flex gap-2">
                        <button type="button" className="rounded-md bg-admin-ink px-3 py-1.5 text-[12.5px] text-white" onClick={() => decide(item, 'approve')}>Approve</button>
                        <button type="button" className="rounded-md border border-admin-danger-border bg-admin-danger-bg px-3 py-1.5 text-[12.5px] text-admin-danger" onClick={() => decide(item, 'reject')}>Reject</button>
                      </div>
                    </div>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-[12.5px] font-medium text-admin-ink">Review proposed content</summary>
                      <pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-admin-surface p-3 text-xs text-admin-text">{content}</pre>
                      {item.type === 'property_change' && item.request.changes?.images?.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {item.request.changes.images.map((image) => <img key={image.publicId || image.url} className="h-20 w-28 rounded-md border border-admin-border object-cover" src={image.url} alt={image.alt || item.hotel.hotelName} />)}
                        </div>
                      )}
                    </details>
                  </article>
                );
              })}
            </div>}
    </section>
  );
}

export function HotelsPage() {
  const actions = [
    { label: 'View approval history', run: async (row) => {
      const details = await adminService.getHotel(row._id || row.id);
      const history = details?.hotel?.approvalHistory || [];
      window.alert(history.length
        ? history.map((entry) => `${entry.status.toUpperCase()} · ${entry.changedAt ? new Date(entry.changedAt).toLocaleString('en-IN') : 'date unavailable'}${entry.reason ? ` · ${entry.reason}` : ''}`).join('\n')
        : 'No approval history has been recorded.');
      return false;
    } },
    { label: 'Approve', confirm: true, disabled: (row) => row.approvalStatus !== 'pending', run: (row) => adminService.approveHotel(row._id || row.id) },
    { label: 'Reject', tone: 'danger', confirm: true, disabled: (row) => row.approvalStatus !== 'pending', run: (row) => { const note = reason('Reason for rejection'); return note ? adminService.rejectHotel(row._id || row.id, note) : false; } },
    { label: 'Suspend', tone: 'danger', confirm: true, disabled: (row) => row.approvalStatus !== 'approved', run: (row) => { const note = reason('Reason for suspension'); return note ? adminService.suspendHotel(row._id || row.id, note) : false; } },
    { label: 'Reactivate', confirm: true, disabled: (row) => row.approvalStatus !== 'suspended', run: (row) => adminService.reactivateHotel(row._id || row.id) },
    { label: 'Feature', disabled: (row) => row.featured || row.approvalStatus !== 'approved' || !row.isActive || !row.vendorActive || row.publiclyVisible === false, run: (row) => adminService.setHotelFeatured(row._id || row.id, true) },
    { label: 'Unfeature', disabled: (row) => !row.featured, run: (row) => adminService.setHotelFeatured(row._id || row.id, false) },
    { label: 'Set order', disabled: (row) => !row.featured, run: (row) => {
      const input = window.prompt('Featured display order (0 appears first)', String(row.featuredOrder ?? 0));
      if (input === null) return false;
      const order = Number(input);
      if (!Number.isInteger(order) || order < 0) {
        toast.error('Enter a non-negative whole number.');
        return false;
      }
      return adminService.setHotelFeatured(row._id || row.id, true, order);
    } },
    { label: 'Hide from site', disabled: (row) => row.publiclyVisible === false, run: (row) => adminService.setHotelPublicVisibility(row._id || row.id, false) },
    { label: 'Make public', disabled: (row) => row.publiclyVisible !== false || row.approvalStatus !== 'approved' || !row.isActive || !row.vendorActive, run: (row) => adminService.setHotelPublicVisibility(row._id || row.id, true) },
    { label: 'Clear flag', run: (row) => adminService.clearHotelReviewFlag(row._id || row.id) },
  ];
  return (
    <div className="grid gap-4.5">
      <AdminResourcePage
        title="Hotel moderation"
        subtitle="Approve listings and keep the guest-facing catalogue accurate."
        fetcher={adminService.listHotels}
        filters={statusFilter(['pending', 'approved', 'suspended', 'rejected'])}
        columns={[{ key: 'hotelName', label: 'Property' }, { key: 'images.0.url', label: 'Image', render: hotelImagePreview }, { key: 'cityKey', label: 'City' }, { key: 'vendorId.businessName', label: 'Vendor' }, { key: 'approvalStatus', label: 'Status', status: true }, { key: 'publiclyVisible', label: 'Public', render: (row) => row.publiclyVisible === false ? 'Hidden' : 'Visible' }, { key: 'featured', label: 'Featured' }, { key: 'featuredOrder', label: 'Order' }, { key: 'reviewFlag', label: 'Review flag' }]}
        actions={actions}
        edit={{
          label: 'Edit property',
          fields: [
            { name: 'hotelName', label: 'Property name' },
            { name: 'description', label: 'Description', type: 'textarea', required: false },
            { name: 'city', label: 'City' },
            { name: 'state', label: 'State' },
            { name: 'starRating', label: 'Star rating', type: 'number', min: 1, max: 5 },
          ],
          submit: adminService.updateHotel,
        }}
      />
      <PendingHotelReviews />
    </div>
  );
}
