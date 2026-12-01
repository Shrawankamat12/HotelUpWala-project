import AdminResourcePage from "../components/resources/AdminResourcePage.jsx";
import { adminService } from "../../services/adminService.js";
import { reason, statusFilter } from "../utils/adminManagement.js";

export function HotelsPage() {
  const actions = [
    { label: 'Approve', confirm: true, disabled: (row) => row.approvalStatus !== 'pending', run: (row) => adminService.approveHotel(row._id || row.id) },
    { label: 'Reject', tone: 'danger', confirm: true, disabled: (row) => row.approvalStatus !== 'pending', run: (row) => { const note = reason('Reason for rejection'); return note ? adminService.rejectHotel(row._id || row.id, note) : false; } },
    { label: 'Suspend', tone: 'danger', confirm: true, disabled: (row) => row.approvalStatus !== 'approved', run: (row) => { const note = reason('Reason for suspension'); return note ? adminService.suspendHotel(row._id || row.id, note) : false; } },
    { label: 'Reactivate', confirm: true, disabled: (row) => row.approvalStatus !== 'suspended', run: (row) => adminService.reactivateHotel(row._id || row.id) },
    { label: 'Feature', run: (row) => adminService.setHotelFeatured(row._id || row.id, !row.featured) },
    { label: 'Clear flag', run: (row) => adminService.clearHotelReviewFlag(row._id || row.id) },
  ];
  return <AdminResourcePage title="Hotel moderation" subtitle="Approve listings and keep the guest-facing catalogue accurate." fetcher={adminService.listHotels} filters={statusFilter(['pending', 'approved', 'suspended', 'rejected'])} columns={[{ key: 'hotelName', label: 'Property' }, { key: 'cityKey', label: 'City' }, { key: 'vendorId.businessName', label: 'Vendor' }, { key: 'approvalStatus', label: 'Status', status: true }, { key: 'featured', label: 'Featured' }, { key: 'reviewFlag', label: 'Review flag' }]} actions={actions} />;
}
