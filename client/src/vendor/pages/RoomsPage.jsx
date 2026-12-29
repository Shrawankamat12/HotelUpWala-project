import { useEffect, useState } from 'react';
import { ArrowLeft, DoorOpen, ImagePlus, Pencil, Plus, Trash2 } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { vendorService } from '../../services/vendorService.js';
import { publicApi } from '../../services/publicService.js';
import { hotelFrom } from '../utils/hotelResponse.js';
import { extractError, resolveMediaUrl } from '../../utils/format.js';
import {
  Card, CardBody, ErrorBox, Field, Loading, PageHeader, Table, money, oneFrom, recordId, rowsFrom, useRemote,
} from '../components/shared.jsx';

const blankRoom = {
  roomName: '',
  roomDescription: '',
  bedType: '',
  roomSize: '',
  maxAdults: 2,
  maxChildren: 0,
  maxGuests: 2,
  baseOccupancy: 2,
  totalRooms: 1,
  basePrice: '',
  compareAtPrice: '',
  extraGuestPrice: '0',
  mealPlan: 'room_only',
  amenities: [],
  inclusionsText: '',
};

export default function RoomsPage() {
  const { hotelId } = useParams();
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(blankRoom);
  const [editingRoom, setEditingRoom] = useState('');
  const [busy, setBusy] = useState('');
  const propertyState = useRemote(() => vendorService.getHotel(hotelId), [hotelId]);
  const roomsState = useRemote(() => vendorService.listRooms(hotelId), [hotelId]);
  const hotel = oneFrom(propertyState.data) || {};
  const rooms = rowsFrom(roomsState.data);
  const set = (key) => (value) => setForm((current) => ({ ...current, [key]: value }));
  const [amenityList, setAmenityList] = useState([]);
  useEffect(() => {
    publicApi.amenities()
      .then((items) => setAmenityList(rowsFrom(items).filter((item) => item.group !== 'hotel')))
      .catch((error) => toast.error(extractError(error, 'Could not load room amenities.')));
  }, []);
  // After submission only rates and room count may be edited directly (enforced by the server).
  const status = hotelFrom(propertyState.data)?.approvalStatus;
  const detailsLocked = Boolean(status) && !['draft', 'rejected'].includes(status);
  const toggleAmenity = (id) => setForm((current) => ({
    ...current,
    amenities: current.amenities.includes(id) ? current.amenities.filter((x) => x !== id) : [...current.amenities, id],
  }));

  const addRoom = async (event) => {
    event.preventDefault();
    setBusy('create');
    const payload = {
      roomName: form.roomName.trim(),
      roomDescription: form.roomDescription.trim() || undefined,
      bedType: form.bedType.trim() || undefined,
      roomSize: form.roomSize.trim() || undefined,
      maxAdults: Number(form.maxAdults),
      maxChildren: Number(form.maxChildren),
      maxGuests: Number(form.maxGuests),
      baseOccupancy: Number(form.baseOccupancy || form.maxAdults),
      totalRooms: Number(form.totalRooms),
      basePrice: Number(form.basePrice),
      ...(form.compareAtPrice !== '' ? { compareAtPrice: Number(form.compareAtPrice) } : {}),
      extraGuestPrice: Number(form.extraGuestPrice || 0),
      mealPlan: form.mealPlan,
      amenities: form.amenities,
      inclusions: form.inclusionsText.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 15),
      ...(editingRoom ? { syncInventory: true } : {}),
    };
    try {
      if (editingRoom) {
        const { basePrice, extraGuestPrice, totalRooms } = payload;
        await vendorService.updateRoom(editingRoom, detailsLocked ? { basePrice, extraGuestPrice, totalRooms, syncInventory: true } : payload);
        toast.success('Room type updated.');
      } else {
        await vendorService.createRoom(hotelId, payload);
        toast.success('Room type added.');
      }
      setForm(blankRoom);
      setEditingRoom('');
      setFormOpen(false);
      roomsState.reload();
    } catch (error) {
      toast.error(extractError(error));
    } finally {
      setBusy('');
    }
  };

  const editRoom = (room) => {
    setEditingRoom(recordId(room));
    setForm({
      roomName: room.roomName || '',
      roomDescription: room.roomDescription || '',
      bedType: room.bedType || '',
      roomSize: room.roomSize || '',
      maxAdults: room.maxAdults ?? 2,
      maxChildren: room.maxChildren ?? 0,
      maxGuests: room.maxGuests ?? 2,
      baseOccupancy: room.baseOccupancy ?? 2,
      totalRooms: room.totalRooms ?? 1,
      basePrice: room.basePrice ?? '',
      compareAtPrice: room.compareAtPrice ?? '',
      extraGuestPrice: room.extraGuestPrice ?? '0',
      mealPlan: room.mealPlan || 'room_only',
      amenities: (room.amenities || []).map((a) => String(a._id || a.id || a)),
      inclusionsText: (room.inclusions || []).join('\n'),
    });
    setFormOpen(true);
  };

  const removeRoom = async (room) => {
    if (!window.confirm(`Remove “${room.roomName || 'this room type'}”?`)) return;
    const id = recordId(room);
    setBusy(id);
    try {
      await vendorService.deleteRoom(id);
      toast.success('Room type removed.');
      roomsState.reload();
    } catch (error) {
      toast.error(extractError(error));
    } finally {
      setBusy('');
    }
  };

  const uploadPhotos = async (roomId, event) => {
    const files = event.target.files;
    if (!files?.length) return;
    setBusy(`img-${roomId}`);
    try {
      await vendorService.uploadRoomImages(roomId, files);
      toast.success('Room photos uploaded.');
      roomsState.reload();
    } catch (error) {
      toast.error(extractError(error));
    } finally {
      setBusy('');
      event.target.value = '';
    }
  };

  const deletePhoto = async (roomId, imageId) => {
    setBusy(`img-${roomId}`);
    try {
      await vendorService.deleteRoomImage(roomId, imageId);
      toast.success('Room photo deleted.');
      roomsState.reload();
    } catch (error) {
      toast.error(extractError(error));
    } finally {
      setBusy('');
    }
  };

  const columns = [
    {
      key: 'roomName',
      label: 'Room type',
      render: (room) => (
        <>
          <b className="v-table-primary">{room.roomName || 'Room'}</b>
          <span className="v-table-sub">{[room.bedType, room.roomSize].filter(Boolean).join(' · ') || '—'}</span>
          {room.images?.length > 0 && (
            <div style={{ display: 'flex', gap: 4, marginTop: 6, flexWrap: 'wrap' }}>
              {room.images.slice(0, 4).map((im) => (
                <div key={im._id || im.url} style={{ position: 'relative' }}>
                  <img
                    src={resolveMediaUrl(im.url)}
                    alt=""
                    style={{ width: 38, height: 28, objectFit: 'cover', borderRadius: 4 }}
                  />
                  {im._id && (
                    <button
                      type="button"
                      onClick={() => deletePhoto(recordId(room), im._id)}
                      title="Delete photo"
                      style={{
                        position: 'absolute',
                        top: -4,
                        right: -4,
                        width: 14,
                        height: 14,
                        borderRadius: '50%',
                        border: 0,
                        background: '#d64545',
                        color: '#fff',
                        fontSize: 9,
                        cursor: 'pointer',
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      ),
    },
    {
      key: 'capacity',
      label: 'Guests',
      render: (room) => `${room.maxAdults ?? '—'} adults${room.maxChildren ? ` · ${room.maxChildren} children` : ''}`,
    },
    { key: 'totalRooms', label: 'Rooms', render: (room) => room.totalRooms ?? '—' },
    { key: 'basePrice', label: 'Base rate / night', render: (room) => money(room.basePrice) },
    {
      key: 'mealPlan',
      label: 'Meal plan',
      render: (room) => String(room.mealPlan || '—').replace(/_/g, ' '),
    },
    { key: 'active', label: 'Status', render: (room) => (room.active === false ? 'Inactive' : 'Active') },
    {
      key: 'actions',
      label: '',
      render: (room) => {
        const rid = recordId(room);
        return (
          <div className="vendor-actions">
            <label className="v-btn secondary small" style={{ cursor: 'pointer' }} title="Upload room photos">
              <ImagePlus size={13} /> Photos
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                style={{ display: 'none' }}
                onChange={(e) => uploadPhotos(rid, e)}
                disabled={busy === `img-${rid}`}
              />
            </label>
            <button className="v-btn secondary small" disabled={busy === rid} onClick={() => editRoom(room)}>
              <Pencil size={13} /> Edit
            </button>
            <button
              className="v-btn danger small"
              disabled={busy === rid}
              onClick={() => removeRoom(room)}
              aria-label={`Delete ${room.roomName || 'room'}`}
            >
              <Trash2 size={13} /> Remove
            </button>
          </div>
        );
      },
    },
  ];

  if (propertyState.loading) return <><PageHeader title="Rooms" /><Loading /></>;
  if (propertyState.error) {
    return (
      <>
        <PageHeader title="Rooms" />
        <ErrorBox message={propertyState.error} onRetry={propertyState.reload} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={`${hotel.hotelName || 'Property'} · rooms`}
        description="Define the room types guests can book at this property."
        back={
          <Link className="vendor-auth-back" to={`/vendor/properties/${hotelId}`}>
            <ArrowLeft size={14} /> Back to property
          </Link>
        }
        actions={
          <button
            className="v-btn"
            onClick={() => {
              setEditingRoom('');
              setForm(blankRoom);
              setFormOpen((v) => !v);
            }}
          >
            <Plus size={15} /> Add room type
          </button>
        }
      />
      {formOpen && (
        <Card title={editingRoom ? 'Edit room type' : 'New room type'} className="vendor-form-card">
          <CardBody>
            <form onSubmit={addRoom}>
              <div className="v-form-grid">
                <Field
                  label="Room type name"
                  value={form.roomName}
                  onChange={set('roomName')}
                  required
                  placeholder="e.g. Deluxe King Room"
                />
                <Field
                  label="Bed type"
                  value={form.bedType}
                  onChange={set('bedType')}
                  placeholder="King bed, twin beds…"
                />
                <Field label="Room size" value={form.roomSize} onChange={set('roomSize')} placeholder="e.g. 340 sq ft" />
                <Field
                  label="Meal plan"
                  value={form.mealPlan}
                  onChange={set('mealPlan')}
                  options={['room_only', 'breakfast', 'half_board', 'full_board', 'all_inclusive']}
                />
                <Field
                  label="Description"
                  value={form.roomDescription}
                  onChange={set('roomDescription')}
                  rows={3}
                  className="full"
                />
                <Field label="Maximum adults" type="number" min="1" max="20" value={form.maxAdults} onChange={set('maxAdults')} required />
                <Field label="Maximum children" type="number" min="0" max="20" value={form.maxChildren} onChange={set('maxChildren')} />
                <Field label="Maximum guests" type="number" min="1" max="30" value={form.maxGuests} onChange={set('maxGuests')} required />
                <Field label="Base occupancy (included in price)" type="number" min="1" max="30" value={form.baseOccupancy} onChange={set('baseOccupancy')} />
                <Field label="Number of rooms" type="number" min="1" max="500" value={form.totalRooms} onChange={set('totalRooms')} required />
                <Field label="Base price per night (₹)" type="number" min="0" step="0.01" value={form.basePrice} onChange={set('basePrice')} required />
                <Field label="Compare-at price (₹, optional)" type="number" min="0" step="0.01" value={form.compareAtPrice} onChange={set('compareAtPrice')} />
                <Field label="Extra guest price / night (₹)" type="number" min="0" step="0.01" value={form.extraGuestPrice} onChange={set('extraGuestPrice')} />
                <Field label="Room inclusions (one per line)" value={form.inclusionsText} onChange={set('inclusionsText')} rows={3} className="full" hint="Up to 15, 80 characters each." disabled={Boolean(editingRoom) && detailsLocked} />
                {amenityList.length > 0 && (
                  <div className="v-field full">
                    <span>Room amenities</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                      {amenityList.map((a) => {
                        const id = String(a._id || a.id);
                        return (
                          <label key={id} className="v-inline" style={{ margin: 0 }}>
                            <input type="checkbox" checked={form.amenities.includes(id)} disabled={Boolean(editingRoom) && detailsLocked} onChange={() => toggleAmenity(id)} />
                            <span>{a.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
                {editingRoom && detailsLocked && <p className="full">This property has been submitted, so only price, extra guest price and room count will be saved.</p>}
              </div>
              <div className="v-form-actions">
                <button
                  type="button"
                  className="v-btn secondary"
                  onClick={() => {
                    setFormOpen(false);
                    setEditingRoom('');
                    setForm(blankRoom);
                  }}
                >
                  Cancel
                </button>
                <button className="v-btn" disabled={busy === 'create'}>
                  {busy === 'create' ? 'Saving…' : editingRoom ? 'Save room type' : 'Add room type'}
                </button>
              </div>
            </form>
          </CardBody>
        </Card>
      )}
      {roomsState.loading ? (
        <Loading message="Loading room types…" />
      ) : roomsState.error ? (
        <ErrorBox message={roomsState.error} onRetry={roomsState.reload} />
      ) : (
        <Card>
          <Table
            columns={columns}
            rows={rooms}
            empty={{
              icon: DoorOpen,
              title: 'No room types added',
              description: 'Add the rooms and rates guests can book at this property.',
              action: (
                <button
                  className="v-btn"
                  onClick={() => {
                    setEditingRoom('');
                    setForm(blankRoom);
                    setFormOpen(true);
                  }}
                >
                  <Plus size={14} /> Add room type
                </button>
              ),
            }}
          />
        </Card>
      )}
    </>
  );
}
