import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { vendorService } from "../../services/vendorService.js";
import { publicApi } from "../../services/publicService.js";
import { extractError } from "../../utils/format.js";
import { Card, CardBody, ErrorBox, Field, Loading, PageHeader, oneFrom, recordId, rowsFrom } from "../components/shared.jsx";
import { initialForm } from "../utils/propertyForm.js";
import { hotelFrom } from "../utils/hotelResponse.js";

export function PropertyFormPage() {
  const { hotelId } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [categories, setCategories] = useState([]);
  const [amenitiesList, setAmenitiesList] = useState([]);
  const [categoriesError, setCategoriesError] = useState('');
  const [busy, setBusy] = useState(false);
  const [pageError, setPageError] = useState('');
  const [approvalStatus, setApprovalStatus] = useState('');
  const [latestPolicyStatus, setLatestPolicyStatus] = useState('');
  const [approvedPolicy, setApprovedPolicy] = useState('');
  const [loading, setLoading] = useState(Boolean(hotelId));
  const edit = Boolean(hotelId);
  const policyCorrection = edit && approvalStatus === 'pending' && latestPolicyStatus === 'rejected';
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    let active = true;
    Promise.all([publicApi.categories(), publicApi.amenities()])
      .then(([catItems, amenItems]) => {
        if (!active) return;
        setCategories(rowsFrom(catItems));
        setAmenitiesList(rowsFrom(amenItems));
      })
      .catch((error) => {
        if (active) setCategoriesError(extractError(error, 'Could not load property catalogue.'));
      });

    if (hotelId) {
      vendorService
        .getHotel(hotelId)
        .then((result) => {
          if (!active) return;
          const hotel = hotelFrom(result);
          const address = hotel.address || {};
          const contact = hotel.contact || {};
          const latestPolicy = hotel.privacyPolicyVersions?.[hotel.privacyPolicyVersions.length - 1];
          setApprovalStatus(hotel.approvalStatus || '');
          setLatestPolicyStatus(latestPolicy?.status || '');
          setApprovedPolicy(hotel.privacyPolicy?.content || '');
          setForm({
            hotelName: hotel.hotelName || '',
            category: hotel.category?.id || hotel.category?._id || hotel.category || '',
            propertyType: hotel.propertyType || 'Hotel',
            description: hotel.description || '',
            highlightsText: Array.isArray(hotel.highlights) ? hotel.highlights.join('\n') : '',
            line1: address.line1 || '',
            line2: address.line2 || '',
            locality: address.locality || '',
            city: hotel.city || '',
            state: hotel.state || '',
            postalCode: hotel.postalCode || '',
            latitude: String(hotel.latitude ?? ''),
            longitude: String(hotel.longitude ?? ''),
            starRating: String(hotel.starRating || 3),
            checkInTime: hotel.checkInTime || '14:00',
            checkOutTime: hotel.checkOutTime || '11:00',
            contactPhone: contact.phone || '',
            contactEmail: contact.email || '',
            cancellationType: hotel.cancellationPolicy?.type || 'free',
            privacyPolicyDraft: hotel.privacyPolicyDraft || latestPolicy?.content || hotel.privacyPolicy?.content || '',
            amenities: Array.isArray(hotel.amenities)
              ? hotel.amenities.map((a) => String(a._id || a.id || a))
              : [],
            coupleFriendly: Boolean(hotel.coupleFriendly),
            instantBooking: hotel.instantBooking !== false,
            facilitiesText: (hotel.facilities || []).join('\n'),
            idRequired: hotel.policies?.idRequired !== false,
            petsAllowed: Boolean(hotel.policies?.petsAllowed),
            smokingAllowed: Boolean(hotel.policies?.smokingAllowed),
            childPolicy: hotel.policies?.childPolicy || '',
            extraBedPolicy: hotel.policies?.extraBedPolicy || '',
            otherRulesText: (hotel.policies?.other || []).join('\n'),
          });
        })
        .catch((error) => {
          if (active) setPageError(extractError(error));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }
    return () => {
      active = false;
    };
  }, [hotelId]);

  const toggleAmenity = (id) => {
    setForm((current) => ({
      ...current,
      amenities: current.amenities.includes(id)
        ? current.amenities.filter((x) => x !== id)
        : [...current.amenities, id],
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setPageError('');
    if (edit && approvalStatus === 'pending' && latestPolicyStatus === 'rejected') {
      try {
        await vendorService.resubmitHotelPrivacyPolicy(hotelId, form.privacyPolicyDraft.trim());
        toast.success('Privacy Policy resubmitted for review.');
        navigate(`/vendor/properties/${hotelId}`);
      } catch (error) {
        setPageError(extractError(error));
      } finally {
        setBusy(false);
      }
      return;
    }
    const highlights = form.highlightsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 10);
    const lines = (text, max) => text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, max);
    const payload = {
      facilities: lines(form.facilitiesText, 40),
      policies: {
        idRequired: form.idRequired,
        petsAllowed: form.petsAllowed,
        smokingAllowed: form.smokingAllowed,
        childPolicy: form.childPolicy.trim(),
        extraBedPolicy: form.extraBedPolicy.trim(),
        other: lines(form.otherRulesText, 15),
      },
      hotelName: form.hotelName.trim(),
      category: form.category,
      propertyType: form.propertyType,
      description: form.description.trim(),
      highlights,
      address: {
        line1: form.line1.trim(),
        ...(form.line2.trim() ? { line2: form.line2.trim() } : {}),
        ...(form.locality.trim() ? { locality: form.locality.trim() } : {}),
      },
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim() || undefined,
      latitude: form.latitude !== '' ? Number(form.latitude) : undefined,
      longitude: form.longitude !== '' ? Number(form.longitude) : undefined,
      starRating: Number(form.starRating),
      privacyPolicyDraft: form.privacyPolicyDraft.trim(),
      amenities: form.amenities,
      checkInTime: form.checkInTime,
      checkOutTime: form.checkOutTime,
      cancellationPolicy: { type: form.cancellationType },
      coupleFriendly: form.coupleFriendly,
      instantBooking: form.instantBooking,
      contact: {
        phone: form.contactPhone.trim() || undefined,
        email: form.contactEmail.trim() || undefined,
      },
    };
    try {
      let saved;
      if (edit && approvalStatus === 'approved') {
        const changes = { ...payload };
        delete changes.privacyPolicyDraft;
        if (form.privacyPolicyDraft.trim() !== approvedPolicy) changes.privacyPolicy = form.privacyPolicyDraft.trim();
        saved = await vendorService.requestHotelChange(hotelId, changes);
      } else if (edit) {
        saved = await vendorService.updateHotel(hotelId, payload);
      } else {
        saved = await vendorService.createHotel(payload);
      }
      const id = recordId(oneFrom(saved)) || hotelId;
      toast.success(edit && approvalStatus === 'approved'
        ? 'Change request submitted for admin review.'
        : edit ? 'Property details saved.' : 'Property created.');
      navigate(id ? `/vendor/properties/${id}` : '/vendor/properties');
    } catch (error) {
      setPageError(extractError(error));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <><PageHeader title="Edit property" /><Loading /></>;
  if (pageError && edit && !form.hotelName) {
    return (
      <>
        <PageHeader title="Edit property" />
        <ErrorBox message={pageError} onRetry={() => window.location.reload()} />
      </>
    );
  }
  const categoryOptions = categories
    .map((item) => ({ value: item.id || item._id, label: item.name || item.title || 'Category' }))
    .filter((item) => item.value);

  if (policyCorrection) {
    return (
      <>
        <PageHeader title="Correct Privacy Policy" back={<Link className="vendor-auth-back" to={`/vendor/properties/${hotelId}`}><ArrowLeft size={14} /> Back to property</Link>} />
        {pageError && <div className="v-alert error" role="alert">{pageError}</div>}
        <Card title="Resubmit hotel Privacy Policy">
          <CardBody>
            <form onSubmit={submit}>
              <Field
                label="Hotel Privacy Policy"
                value={form.privacyPolicyDraft}
                onChange={set('privacyPolicyDraft')}
                rows={10}
                required
                className="full"
                hint="The previous version was rejected. Submit the corrected text for a new admin review."
              />
              <div className="v-form-actions">
                <Link className="v-btn secondary" to={`/vendor/properties/${hotelId}`}>Cancel</Link>
                <button className="v-btn" disabled={busy}>{busy ? 'Submitting…' : 'Resubmit Privacy Policy'}</button>
              </div>
            </form>
          </CardBody>
        </Card>
      </>
    );
  }

  if (edit && !['draft', 'rejected', 'approved'].includes(approvalStatus) && !policyCorrection) {
    return (
      <>
        <PageHeader title="Property details" back={<Link className="vendor-auth-back" to={`/vendor/properties/${hotelId}`}><ArrowLeft size={14} /> Back to property</Link>} />
        <div className="v-alert">This property is under review and cannot be edited until the review is complete.</div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={edit && approvalStatus === 'approved' ? 'Request property changes' : edit ? 'Edit property' : 'Add a property'}
        description={edit && approvalStatus === 'approved'
          ? 'Propose important property changes for admin approval. Approved details remain live until the request is reviewed.'
          : 'Complete all required details including location coordinates so you can submit for approval.'}
        back={
          <Link
            className="vendor-auth-back"
            to={edit ? `/vendor/properties/${hotelId}` : '/vendor/properties'}
          >
            <ArrowLeft size={14} /> Back to properties
          </Link>
        }
      />
      {categoriesError && <div className="v-alert">We couldn’t load categories: {categoriesError}</div>}
      {pageError && (
        <div className="v-alert error" role="alert">
          {pageError}
        </div>
      )}
      <Card title="Property details">
        <CardBody>
          <form onSubmit={submit}>
            <div className="v-form-grid">
              <Field
                label="Property name"
                value={form.hotelName}
                onChange={set('hotelName')}
                required
                placeholder="The name guests will see"
              />
              <Field
                label="Category"
                value={form.category}
                onChange={set('category')}
                options={categoryOptions}
                required
              />
              <Field
                label="Property type"
                value={form.propertyType}
                onChange={set('propertyType')}
                options={['Hotel', 'Resort', 'Boutique Hotel', 'Budget Inn', 'Homestay', 'Villa', 'Hostel', 'Guest House']}
              />
              <Field
                label="Star rating"
                value={form.starRating}
                onChange={set('starRating')}
                options={['1', '2', '3', '4', '5']}
              />
              <Field
                label="Street address"
                value={form.line1}
                onChange={set('line1')}
                required
                placeholder="Building, street and area"
                className="full"
              />
              <Field label="Address line 2 (optional)" value={form.line2} onChange={set('line2')} />
              <Field label="Locality (optional)" value={form.locality} onChange={set('locality')} />
              <Field label="City" value={form.city} onChange={set('city')} required />
              <Field label="State" value={form.state} onChange={set('state')} required />
              <Field
                label="PIN code"
                value={form.postalCode}
                onChange={set('postalCode')}
                placeholder="6-digit PIN"
                inputMode="numeric"
                maxLength={6}
              />
              <Field
                label="Latitude (required to submit)"
                type="number"
                step="0.0001"
                value={form.latitude}
                onChange={set('latitude')}
                required
              />
              <Field
                label="Longitude (required to submit)"
                type="number"
                step="0.0001"
                value={form.longitude}
                onChange={set('longitude')}
                required
              />
              <Field
                label="Cancellation policy"
                value={form.cancellationType}
                onChange={set('cancellationType')}
                options={[
                  { value: 'free', label: 'Free cancellation (24h prior)' },
                  { value: 'moderate', label: 'Moderate (72h / 24h)' },
                  { value: 'strict', label: 'Strict (7d / 72h)' },
                  { value: 'non_refundable', label: 'Non-refundable' },
                ]}
              />
              <Field
                label="Hotel Privacy Policy"
                value={form.privacyPolicyDraft}
                onChange={set('privacyPolicyDraft')}
                rows={8}
                className="full"
                required
                hint="This policy belongs to this property. Initial submissions and later changes require admin approval."
                placeholder="Describe how this hotel collects, uses, stores, and protects guest information."
              />
              <Field
                label="Description (min 50 chars to submit)"
                value={form.description}
                onChange={set('description')}
                rows={4}
                className="full"
                placeholder="What makes a stay at your property special?"
              />
              <Field
                label="Highlights (one per line)"
                value={form.highlightsText}
                onChange={set('highlightsText')}
                rows={3}
                className="full"
                placeholder="Prime central location&#10;Complimentary airport assistance"
              />
              <Field label="Check-in time" value={form.checkInTime} onChange={set('checkInTime')} type="time" />
              <Field label="Check-out time" value={form.checkOutTime} onChange={set('checkOutTime')} type="time" />
              <Field label="Contact phone" value={form.contactPhone} onChange={set('contactPhone')} type="tel" />
              <Field label="Contact email" value={form.contactEmail} onChange={set('contactEmail')} type="email" />
              {amenitiesList.length > 0 && (
                <div className="v-field full">
                  <span>Amenities</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                    {amenitiesList.map((a) => {
                      const id = String(a._id || a.id);
                      return (
                        <label key={id} className="v-inline" style={{ margin: 0 }}>
                          <input
                            type="checkbox"
                            checked={form.amenities.includes(id)}
                            onChange={() => toggleAmenity(id)}
                          />
                          <span>{a.name}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
              <label className="v-inline">
                <input
                  type="checkbox"
                  checked={form.coupleFriendly}
                  onChange={(event) => set('coupleFriendly')(event.target.checked)}
                />{' '}
                Couple-friendly property
              </label>
              <label className="v-inline">
                <input
                  type="checkbox"
                  checked={form.instantBooking}
                  onChange={(event) => set('instantBooking')(event.target.checked)}
                />{' '}
                Enable instant booking
              </label>
              <Field label="Facilities and services (one per line)" value={form.facilitiesText} onChange={set('facilitiesText')} rows={4} className="full" hint="Up to 40, 100 characters each." />
              {[['idRequired', 'Photo ID required at check-in'], ['petsAllowed', 'Pets allowed'], ['smokingAllowed', 'Smoking allowed']].map(([key, label]) => (
                <label key={key} className="v-inline">
                  <input type="checkbox" checked={form[key]} onChange={(event) => set(key)(event.target.checked)} />{' '}
                  {label}
                </label>
              ))}
              <Field label="Child policy" value={form.childPolicy} onChange={set('childPolicy')} rows={2} maxLength={500} className="full" />
              <Field label="Extra bed policy" value={form.extraBedPolicy} onChange={set('extraBedPolicy')} rows={2} maxLength={500} className="full" />
              <Field label="Other property rules (one per line)" value={form.otherRulesText} onChange={set('otherRulesText')} rows={3} className="full" hint="Up to 15, 200 characters each." />
            </div>
            <div className="v-form-actions">
              <Link className="v-btn secondary" to={edit ? `/vendor/properties/${hotelId}` : '/vendor/properties'}>
                Cancel
              </Link>
              <button className="v-btn" disabled={busy || categories.length === 0}>
                {busy ? 'Saving…' : edit && approvalStatus === 'approved' ? 'Submit change request' : edit ? 'Save changes' : 'Create property'}
              </button>
            </div>
          </form>
        </CardBody>
      </Card>
    </>
  );
}