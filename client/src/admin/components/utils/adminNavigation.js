import {
  Activity, Banknote, BarChart3, Building2, CalendarRange, ClipboardList, CreditCard,
  FileText, Hotel, LayoutDashboard, LifeBuoy, Layers, MessageSquare, Network, PanelsTopLeft,
  Settings, ShieldCheck, TicketPercent, Users, Wallet, ListChecks,
} from 'lucide-react';

/**
 * Every entry points at a route that already exists in AdminRoutes.jsx.
 * `search` lets one page (Master data & CMS, Inbox) appear in more than one group
 * with its own deep link. `perm` reuses the permission codes the previous sidebar used.
 */
export const adminNavigation = [
  {
    id: 'overview',
    title: 'Overview',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard.view', end: true },
    ],
  },
  {
    id: 'partners',
    title: 'Partners',
    items: [
      { to: '/admin/vendors', label: 'Partners & KYC', icon: Building2, perm: 'vendors.view' },
    ],
  },
  {
    id: 'properties',
    title: 'Properties',
    items: [
      { to: '/admin/hotels', label: 'All properties', icon: Hotel, perm: 'hotels.view' },
      { to: '/admin/catalogue', search: 'resource=categories', label: 'Categories', icon: Layers, perm: 'content.manage' },
      { to: '/admin/catalogue', search: 'resource=propertyTypes', label: 'Property types', icon: Layers, perm: 'content.manage' },
      { to: '/admin/catalogue', search: 'resource=amenities', label: 'Amenities', icon: ListChecks, perm: 'content.manage' },
      { to: '/admin/catalogue', search: 'resource=cities', label: 'Cities & locations', icon: Layers, perm: 'content.manage' },
    ],
  },
  {
    id: 'bookings',
    title: 'Bookings',
    items: [
      { to: '/admin/bookings', label: 'Bookings', icon: ClipboardList, perm: 'bookings.view' },
      { to: '/admin/customers', label: 'Customers', icon: Users, perm: 'customers.view' },
      { to: '/admin/inbox', label: 'Support inbox', icon: LifeBuoy, perm: 'support.manage', exactSearch: true },
    ],
  },
  {
    id: 'finance',
    title: 'Finance',
    items: [
      { to: '/admin/payments', label: 'Payments & refunds', icon: CreditCard, perm: 'payments.view' },
      { to: '/admin/payouts', label: 'Settlements', icon: Wallet, perm: 'payouts.manage' },
      { to: '/admin/ledger', label: 'Vendor ledger', icon: Banknote, perm: 'payouts.manage' },
    ],
  },
  {
    id: 'inventory',
    title: 'Distribution',
    items: [
      { to: '/admin/inventory', label: 'Inventory monitor', icon: CalendarRange, perm: 'hotels.view' },
      { to: '/admin/ota', label: 'OTA & channels', icon: Network, perm: 'settings.manage' },
      { to: '/admin/google-hotels', label: 'Google Hotels', icon: Hotel, perm: 'settings.manage' },
    ],
  },
  {
    id: 'marketing',
    title: 'Marketing',
    items: [
      { to: '/admin/coupons', label: 'Coupons', icon: TicketPercent, perm: 'coupons.manage' },
      { to: '/admin/homepage', label: 'Homepage', icon: PanelsTopLeft, perm: 'content.manage' },
      { to: '/admin/catalogue', search: 'resource=banners', label: 'Banners', icon: PanelsTopLeft, perm: 'content.manage' },
      { to: '/admin/catalogue', search: 'resource=pages', label: 'CMS pages', icon: FileText, perm: 'content.manage' },
      { to: '/admin/catalogue', search: 'resource=faqs', label: 'FAQs', icon: FileText, perm: 'content.manage' },
      { to: '/admin/reviews', label: 'Reviews', icon: MessageSquare, perm: 'content.manage' },
      { to: '/admin/inbox', search: 'tab=announcements', label: 'Broadcasts', icon: MessageSquare, perm: 'support.manage' },
    ],
  },
  {
    id: 'reports',
    title: 'Insights',
    items: [
      { to: '/admin/reports', label: 'Reports', icon: BarChart3, perm: 'reports.view' },
    ],
  },
  {
    id: 'system',
    title: 'System',
    items: [
      { to: '/admin/admins', label: 'Administrators', icon: ShieldCheck, perm: 'admins.manage' },
      { to: '/admin/audit', label: 'Activity log', icon: Activity, perm: 'audit.view' },
      { to: '/admin/settings', label: 'Platform settings', icon: Settings, perm: 'settings.manage' },
    ],
  },
];

const flat = adminNavigation.flatMap((group) => group.items.map((item) => ({ ...item, group: group.title })));

export function isNavItemActive(item, location) {
  const path = location.pathname.replace(/\/$/, '') || '/';
  const target = item.to.replace(/\/$/, '') || '/';
  if (item.end ? path !== target : !(path === target || path.startsWith(`${target}/`))) return false;
  const params = new URLSearchParams(location.search);
  if (item.search) {
    const wanted = new URLSearchParams(item.search);
    return [...wanted.entries()].every(([key, value]) => params.get(key) === value);
  }
  if (item.exactSearch) return !params.get('tab') || params.get('tab') === 'messages' || params.get('tab') === 'tickets';
  // The default tab of a shared page belongs to its first sidebar entry.
  if (item.to === '/admin/catalogue') return false;
  return true;
}

export function resolveNavContext(location) {
  const sharedDefault = location.pathname.startsWith('/admin/catalogue') && !new URLSearchParams(location.search).get('resource')
    ? flat.find((item) => item.search === 'resource=categories')
    : null;
  const match = sharedDefault || flat.find((item) => isNavItemActive(item, location));
  if (match) return { group: match.group, label: match.label };
  const loose = flat.find((item) => location.pathname.startsWith(item.to) && item.to !== '/admin');
  return loose ? { group: loose.group, label: loose.label } : { group: 'Overview', label: 'Dashboard' };
}

export function searchNavigation(groups, query) {
  const needle = query.trim().toLowerCase();
  if (!needle) return [];
  return groups
    .flatMap((group) => group.items.map((item) => ({ ...item, group: group.title })))
    .filter((item) => `${item.label} ${item.group}`.toLowerCase().includes(needle));
}