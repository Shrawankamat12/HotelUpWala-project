import { useState, useEffect } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSocket } from '../../context/SocketContext.jsx';
import { engagementService } from '../../services/engagementService.js';
import { formatDateTime } from '../../utils/format.js';

export default function NotificationBell({ audience, viewAllPath }) {
  const { unreadCount, setUnreadCount, subscribe, connected } = useSocket(audience);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadRecent = async () => {
    setLoading(true);
    try {
      const res = await engagementService.notifications(audience, { page: 1, limit: 6 });
      setItems(res.data || []);
      if (typeof res.meta?.unread === 'number') setUnreadCount(res.meta.unread);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const unsub = subscribe((ev) => {
      if (ev === 'notification' && open) loadRecent();
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subscribe, open]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) loadRecent();
  };

  const markOne = async (id) => {
    try {
      await engagementService.markRead(audience, id);
      setItems((prev) => prev.map((x) => (x._id === id ? { ...x, readAt: new Date().toISOString() } : x)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  const markAll = async () => {
    try {
      await engagementService.markAllRead(audience);
      setItems((prev) => prev.map((x) => ({ ...x, readAt: x.readAt || new Date().toISOString() })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        className="relative p-2 rounded-full border border-slate-200 bg-white hover:bg-surface text-navy transition"
        aria-label="Notifications"
        title={connected ? 'Live notifications connected' : 'Notifications'}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-brand text-white text-[10px] font-bold flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-slate-100 border-t-4 border-t-brand z-50 overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-navy text-sm">Notifications</span>
                {connected && <span className="w-2 h-2 rounded-full bg-emerald-500" title="Live" />}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAll}
                  className="text-xs text-brand hover:underline flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                </button>
              )}
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
              {loading ? (
                <div className="p-6 text-center text-xs text-slate-400">Loading...</div>
              ) : items.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">No notifications yet</div>
              ) : (
                items.map((n) => (
                  <div
                    key={n._id}
                    onClick={() => !n.readAt && markOne(n._id)}
                    className={`px-4 py-3 text-xs cursor-pointer transition ${
                      n.readAt ? 'bg-white' : 'bg-brand-soft/40'
                    } hover:bg-surface`}
                  >
                    <div className="flex justify-between gap-2">
                      <span className="font-semibold text-navy">{n.title}</span>
                      {!n.readAt && <span className="w-2 h-2 rounded-full bg-brand mt-1 shrink-0" />}
                    </div>
                    <p className="text-slate-600 mt-0.5">{n.message}</p>
                    <span className="text-[11px] text-slate-400 mt-1 block">{formatDateTime(n.createdAt)}</span>
                  </div>
                ))
              )}
            </div>
            {viewAllPath && (
              <Link
                to={viewAllPath}
                onClick={() => setOpen(false)}
                className="block text-center py-2.5 text-xs font-semibold text-brand bg-surface hover:bg-slate-100 border-t border-slate-100"
              >
                View all notifications
              </Link>
            )}
          </div>
        </>
      )}
    </div>
  );
}
