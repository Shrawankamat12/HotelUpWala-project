export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.PROD
    ? 'https://hotelupwala-project-production.up.railway.app/api/v1'
    : 'http://localhost:5000/api/v1');

export const SOCKET_URL = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export const VENDOR_PORTAL_URL = (
  import.meta.env.VITE_VENDOR_PORTAL_URL ||
  (import.meta.env.PROD ? 'https://www.upwalaextranet.com' : 'http://localhost:5174')
).replace(/\/$/, '');

export const CUSTOMER_PORTAL_URL = (
  import.meta.env.VITE_CUSTOMER_PORTAL_URL ||
  (import.meta.env.PROD ? 'https://www.hotelupwala.com' : 'http://localhost:5173')
).replace(/\/$/, '');

export const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID || '';

export const PROPERTY_TYPES = [
  'Hotel',
  'Resort',
  'Boutique Hotel',
  'Budget Inn',
  'Homestay',
  'Villa',
  'Hostel',
  'Guest House',
];

export const MEAL_PLAN_LABELS = {
  room_only: 'Room Only',
  breakfast: 'Breakfast Included',
  half_board: 'Half Board (Breakfast + Dinner)',
  full_board: 'Full Board (All Meals)',
  all_inclusive: 'All Inclusive',
};

export const KYC_DOC_TYPE_LABELS = {
  pan_card: 'PAN Card',
  gst_certificate: 'GST Certificate',
  business_registration: 'Business Registration',
  address_proof: 'Address Proof',
  cancelled_cheque: 'Cancelled Cheque',
  owner_id_proof: 'Owner ID Proof',
  property_license: 'Property License',
  other: 'Other Document',
};

export const REQUIRED_KYC_DOCS = ['pan_card', 'address_proof', 'cancelled_cheque'];

export const BOOKING_STATUS_META = {
  payment_pending: { label: 'Payment Pending', cls: 'bg-amber-100 text-amber-800' },
  pending: { label: 'Awaiting Hotel', cls: 'bg-blue-100 text-blue-800' },
  confirmed: { label: 'Confirmed', cls: 'bg-emerald-100 text-emerald-800' },
  completed: { label: 'Completed', cls: 'bg-teal-100 text-teal-800' },
  cancelled: { label: 'Cancelled', cls: 'bg-rose-100 text-rose-800' },
  refund_pending: { label: 'Refund Pending', cls: 'bg-orange-100 text-orange-800' },
  refunded: { label: 'Refunded', cls: 'bg-purple-100 text-purple-800' },
  failed: { label: 'Failed', cls: 'bg-rose-100 text-rose-800' },
  expired: { label: 'Expired', cls: 'bg-slate-100 text-slate-700' },
};

export const APPROVAL_STATUS_META = {
  draft: { label: 'Draft', cls: 'bg-slate-100 text-slate-700' },
  pending: { label: 'Pending', cls: 'bg-amber-100 text-amber-800' },
  under_review: { label: 'Under Review', cls: 'bg-blue-100 text-blue-800' },
  approved: { label: 'Approved', cls: 'bg-emerald-100 text-emerald-800' },
  verified: { label: 'Verified', cls: 'bg-emerald-100 text-emerald-800' },
  submitted: { label: 'Submitted', cls: 'bg-blue-100 text-blue-800' },
  not_submitted: { label: 'Not Submitted', cls: 'bg-slate-100 text-slate-700' },
  rejected: { label: 'Rejected', cls: 'bg-rose-100 text-rose-800' },
  suspended: { label: 'Suspended', cls: 'bg-red-100 text-red-900' },
};

export const CANCELLATION_PRESETS = {
  free: 'Free cancellation up to 24h before check-in (100% refund)',
  moderate: '100% refund ≥ 72h, 50% refund ≥ 24h before check-in',
  strict: '100% refund ≥ 7 days, 50% refund ≥ 72h before check-in',
  non_refundable: 'Non-refundable',
  custom: 'Custom cancellation rules',
};
