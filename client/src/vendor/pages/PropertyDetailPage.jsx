import { useState } from "react";
import { ArrowLeft, ArrowRight, Building2, ImagePlus, Pencil, Send, Star, Trash2 } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { vendorService } from "../../services/vendorService.js";
import { extractError, resolveMediaUrl } from "../../utils/format.js";
import { Card, CardBody, ErrorBox, Loading, PageHeader, Status, useRemote } from "../components/shared.jsx";
import { Detail } from "../components/PropertyDetail.jsx";
import { hotelFrom } from "../utils/hotelResponse.js";

export function PropertyDetailPage() {
  const { hotelId } = useParams();
  const state = useRemote(() => vendorService.getHotel(hotelId), [hotelId]);
  const [busy, setBusy] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const hotel = hotelFrom(state.data);
  const rooms = state.data?.rooms || [];
  const listingEditable = ['draft', 'rejected'].includes(hotel.approvalStatus);
  const latestPolicy = hotel.privacyPolicyVersions?.[hotel.privacyPolicyVersions.length - 1];
  const policySubmitted = Boolean(hotel.privacyPolicy?.content || latestPolicy);
  const pendingChangeRequest = hotel.changeRequests?.some((request) => request.status === 'pending');
  const policyNeedsCorrection = hotel.approvalStatus === 'pending' && latestPolicy?.status === 'rejected' && !latestPolicy.changeRequestId;

  const submit = async () => {
    setBusy(true);
    try {
      await vendorService.submitHotel(hotelId);
      toast.success('Property submitted for review.');
      state.reload();
    } catch (error) {
      toast.error(extractError(error));
    } finally {
      setBusy(false);
    }
  };

  const uploadImages = async (event) => {
    const files = event.target.files;
    if (!files?.length) return;
    setBusy(true);
    setUploadPct(0);
    try {
      if (hotel.approvalStatus === 'approved') {
        await vendorService.requestHotelImageChange(hotelId, files, (e) => {
          if (e.total) setUploadPct(Math.round((e.loaded * 100) / e.total));
        });
      } else {
        await vendorService.uploadHotelImages(hotelId, files, (e) => {
          if (e.total) setUploadPct(Math.round((e.loaded * 100) / e.total));
        });
      }
      toast.success(hotel.approvalStatus === 'approved' ? 'Photos submitted for admin review.' : 'Property images uploaded.');
      state.reload();
    } catch (error) {
      toast.error(extractError(error));
    } finally {
      setBusy(false);
      setUploadPct(0);
      event.target.value = '';
    }
  };

  const setCategory = async (imageId, category) => {
    try {
      await vendorService.arrangeHotelImages(hotelId, { categories: { [imageId]: category } });
      toast.success('Photo category saved.');
      state.reload();
    } catch (error) {
      toast.error(extractError(error));
    }
  };

  const setPrimary = async (imageId) => {
    setBusy(true);
    try {
      await vendorService.arrangeHotelImages(hotelId, { primaryImageId: imageId });
      toast.success('Primary photo updated.');
      state.reload();
    } catch (error) {
      toast.error(extractError(error));
    } finally {
      setBusy(false);
    }
  };

  const deleteImage = async (imageId) => {
    if (!window.confirm('Remove this image?')) return;
    setBusy(true);
    try {
      await vendorService.deleteHotelImage(hotelId, imageId);
      toast.success('Image removed.');
      state.reload();
    } catch (error) {
      toast.error(extractError(error));
    } finally {
      setBusy(false);
    }
  };

  if (state.loading) return <><PageHeader title="Property details" /><Loading /></>;
  if (state.error) return <><PageHeader title="Property details" /><ErrorBox message={state.error} onRetry={state.reload} /></>;

  const images = hotel.images || [];
  const checklist = [
    { ok: (hotel.description || '').length >= 50, label: 'Description (min 50 characters)' },
    { ok: images.length >= 3, label: `Photos (${images.length}/3 minimum)` },
    { ok: rooms.some((r) => r.active !== false), label: `Active room types (${rooms.length})` },
    { ok: typeof hotel.latitude === 'number', label: 'Map coordinates (latitude/longitude)' },
    { ok: policySubmitted, label: 'Hotel Privacy Policy submitted' },
  ];

  return (
    <>
      <PageHeader
        title={hotel.hotelName || 'Property details'}
        description={[hotel.city, hotel.state].filter(Boolean).join(', ')}
        back={
          <Link className="vendor-auth-back" to="/vendor/properties">
            <ArrowLeft size={14} /> All properties
          </Link>
        }
        actions={
          <>
            {listingEditable && (
              <Link className="v-btn secondary" to={`/vendor/properties/${hotelId}/edit`}>
                <Pencil size={14} /> Edit details
              </Link>
            )}
            {hotel.approvalStatus === 'approved' && !pendingChangeRequest && (
              <Link className="v-btn secondary" to={`/vendor/properties/${hotelId}/edit`}>
                <Pencil size={14} /> Request changes
              </Link>
            )}
            {policyNeedsCorrection && (
              <Link className="v-btn secondary" to={`/vendor/properties/${hotelId}/edit`}>
                <Pencil size={14} /> Correct Privacy Policy
              </Link>
            )}
            <Link className="v-btn secondary" to={`/vendor/properties/${hotelId}/rooms`}>
              Manage rooms <ArrowRight size={14} />
            </Link>
            {['draft', 'rejected'].includes(hotel.approvalStatus) && (
              <button className="v-btn" onClick={submit} disabled={busy}>
                <Send size={14} /> {busy ? 'Submitting…' : 'Submit for review'}
              </button>
            )}
          </>
        }
      />
      <div className="v-grid-two">
        <Card title="Listing overview">
          <CardBody>
            <Detail label="Review status" value={<Status value={hotel.approvalStatus || hotel.status} />} />
            <Detail label="Visibility" value={<Status value={hotel.isActive ? 'active' : 'paused'} />} />
            <Detail label="Property type" value={hotel.propertyType || '—'} />
            <Detail label="Star rating" value={`${hotel.starRating || '—'} stars`} />
            <Detail
              label="Address"
              value={[hotel.address?.line1, hotel.address?.locality, hotel.city, hotel.state, hotel.postalCode]
                .filter(Boolean)
                .join(', ') || '—'}
            />
            <Detail
              label="Check-in / out"
              value={`${hotel.checkInTime || '14:00'} / ${hotel.checkOutTime || '11:00'}`}
            />
            <Detail label="Description" value={hotel.description || 'No description provided.'} />
          </CardBody>
        </Card>
        <div style={{ display: 'grid', alignContent: 'start', gap: 16 }}>
          <Card title="Submission checklist">
            <CardBody>
              {checklist.map((item) => (
                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 12 }}>
                  <span>{item.label}</span>
                  <b style={{ color: item.ok ? '#1b7a3d' : '#c0392b' }}>{item.ok ? 'Ready' : 'Needed'}</b>
                </div>
              ))}
              <div style={{ marginTop: 12 }}>
                <Link className="v-btn" to={`/vendor/properties/${hotelId}/rooms`}>
                  <Building2 size={15} /> Manage rooms ({rooms.length})
                </Link>
              </div>
            </CardBody>
          </Card>
          {hotel.rejectionReason && (
            <Card title="Review feedback">
              <CardBody>
                <div className="v-alert error">{hotel.rejectionReason}</div>
              </CardBody>
            </Card>
          )}
          <Card title="Hotel Privacy Policy">
            <CardBody>
              <Detail label="Approved version" value={hotel.privacyPolicy?.version ? `Version ${hotel.privacyPolicy.version}` : 'No approved version'} />
              <Detail label="Latest submission" value={latestPolicy?.status || (hotel.privacyPolicy?.content ? 'approved' : 'Not submitted')} />
              {latestPolicy?.rejectionReason && <div className="v-alert error">{latestPolicy.rejectionReason}</div>}
              {hotel.changeRequests?.filter((request) => request.status === 'pending').map((request) => (
                <div key={request._id} className="v-alert">Property changes submitted for admin review on {new Date(request.submittedAt).toLocaleDateString('en-IN')}.</div>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>

      <Card
        title={`Property gallery (${images.length} photos)`}
        style={{ marginTop: 16 }}
        action={
          listingEditable || (hotel.approvalStatus === 'approved' && !pendingChangeRequest)
            ? <label className="v-btn secondary small" style={{ cursor: 'pointer' }}>
              <ImagePlus size={14} /> {uploadPct ? `Uploading ${uploadPct}%` : hotel.approvalStatus === 'approved' ? 'Request photo changes' : 'Upload photos'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                style={{ display: 'none' }}
                onChange={uploadImages}
                disabled={busy}
              />
            </label>
            : <span className="text-sm text-slate-500">{pendingChangeRequest ? 'A property change request is awaiting admin review.' : 'Photos are locked while this property is under review.'}</span>
        }
      >
        <CardBody>
          {images.length === 0 ? (
            <p style={{ margin: 0, color: '#728094', fontSize: 12 }}>
              Upload at least 3 high-quality JPEG, PNG, or WEBP photos (max 5MB each) before submitting for approval.
            </p>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 12 }}>
              {images.map((img) => {
                const imgId = img._id || img.id;
                return (
                  <div key={imgId || img.url} style={{ border: '1px solid #e2e8f0', borderRadius: 10, overflow: 'hidden' }}>
                    <img
                      src={resolveMediaUrl(img.url)}
                      alt={img.alt || hotel.hotelName}
                      style={{ width: '100%', height: 120, objectFit: 'cover' }}
                    />
                    {listingEditable && (
                      <select aria-label="Photo category" value={img.category || ''} onChange={(event) => setCategory(imgId, event.target.value)} style={{ margin: '8px 8px 0', width: 'calc(100% - 16px)', textTransform: 'capitalize' }}>
                        <option value="" disabled>Choose category</option>
                        {['exterior', 'rooms', 'bathroom', 'dining', 'amenities', 'lobby', 'surroundings', 'other'].map((c) => <option key={c} value={c}>{c}</option>)}
                      </select>
                    )}
                    <div style={{ padding: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      {img.isPrimary ? (
                        <span className="v-pill confirmed" style={{ fontSize: 10 }}>
                          <Star size={11} /> Primary
                        </span>
                      ) : listingEditable ? (
                        <button
                          type="button"
                          className="v-btn secondary small"
                          disabled={busy}
                          onClick={() => setPrimary(imgId)}
                        >
                          Set primary
                        </button>
                      ) : <span style={{ fontSize: 10, color: '#728094' }}>Photo</span>}
                      {listingEditable && <button
                          type="button"
                          className="v-btn danger small"
                          disabled={busy}
                          onClick={() => deleteImage(imgId)}
                          aria-label="Delete photo"
                        >
                          <Trash2 size={12} />
                        </button>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardBody>
      </Card>
      {hotel.approvalHistory?.length > 0 && (
        <Card title="Approval history" style={{ marginTop: 16 }}>
          <CardBody>
            {hotel.approvalHistory.map((entry) => (
              <div key={entry._id || `${entry.status}-${entry.changedAt}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '7px 0', borderBottom: '1px solid #e2e8f0', fontSize: 12 }}>
                <span><Status value={entry.status} /> {entry.reason ? `— ${entry.reason}` : ''}</span>
                <time dateTime={entry.changedAt}>{entry.changedAt ? new Date(entry.changedAt).toLocaleString('en-IN') : '—'}</time>
              </div>
            ))}
          </CardBody>
        </Card>
      )}
    </>
  );
}
