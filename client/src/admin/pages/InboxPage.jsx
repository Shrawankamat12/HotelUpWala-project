import { useCallback, useState } from "react";
import AdminResourcePage from "../components/resources/AdminResourcePage.jsx";
import { adminService } from "../../services/adminService.js";

export function InboxPage() {
  const [type, setType] = useState('messages');
  const fetcher = useCallback((params) => {
    if (type === 'messages') return adminService.listContactMessages(params);
    if (type === 'tickets') return adminService.listTickets(params);
    return adminService.listAnnouncements(params);
  }, [type]);
  const actions = type === 'messages' ? [
    { label: 'Mark in progress', run: (row) => adminService.updateContactMessage(row._id || row.id, { status: 'in_progress' }) },
    { label: 'Resolve', confirm: true, run: (row) => adminService.updateContactMessage(row._id || row.id, { status: 'resolved' }) },
  ] : type === 'tickets' ? [
    { label: 'Reply', run: (row) => { const message = window.prompt('Write a reply to the customer'); return message?.trim() ? adminService.replyTicket(row._id || row.id, message.trim()) : false; } },
    { label: 'Resolve', confirm: true, run: (row) => adminService.updateTicket(row._id || row.id, { status: 'resolved' }) },
  ] : [];
  const createBroadcast = type === 'announcements' ? {
    label: 'Send broadcast',
    confirm: true,
    submit: (payload) => adminService.broadcastNotification(payload),
    fields: [
      { name: 'audience', label: 'Audience', type: 'select', options: [{ value: 'all', label: 'All customers & vendors' }, { value: 'customer', label: 'Customers only' }, { value: 'vendor', label: 'Vendors only' }] },
      { name: 'title', label: 'Title' },
      { name: 'message', label: 'Message', type: 'textarea' },
    ],
  } : undefined;
  const cols = type === 'messages'
    ? [{ key: 'name', label: 'From' }, { key: 'email', label: 'Email' }, { key: 'subject', label: 'Subject' }, { key: 'message', label: 'Message' }, { key: 'status', label: 'Status', status: true }, { key: 'createdAt', label: 'Received', date: true }]
    : type === 'tickets'
      ? [{ key: 'ticketNumber', label: 'Ticket' }, { key: 'subject', label: 'Subject' }, { key: 'userId.name', label: 'Customer' }, { key: 'priority', label: 'Priority' }, { key: 'status', label: 'Status', status: true }, { key: 'createdAt', label: 'Opened', date: true }]
      : [{ key: 'title', label: 'Title' }, { key: 'message', label: 'Message' }, { key: 'recipients', label: 'Recipients' }, { key: 'read', label: 'Read' }, { key: 'sentAt', label: 'Sent at', date: true }];
  return <div className="admin-page"><div className="admin-segmented"><button className={type === 'messages' ? 'selected' : ''} onClick={() => setType('messages')}>Contact messages</button><button className={type === 'tickets' ? 'selected' : ''} onClick={() => setType('tickets')}>Support tickets</button><button className={type === 'announcements' ? 'selected' : ''} onClick={() => setType('announcements')}>Broadcasts</button></div><AdminResourcePage key={type} title={type === 'messages' ? 'Contact messages' : type === 'tickets' ? 'Support tickets' : 'Platform announcements'} subtitle="Respond to customer questions and broadcast platform notifications." fetcher={fetcher} searchable={false} columns={cols} actions={actions} create={createBroadcast} /></div>;
}
