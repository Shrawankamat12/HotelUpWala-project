import { Bell, CheckCheck } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import EmptyState from "../../components/ui/EmptyState.jsx";
import ErrorState from "../../components/ui/ErrorState.jsx";
import { PageLoader } from "../../components/ui/LoadingState.jsx";
import { useSocket } from "../../context/SocketContext.jsx";
import { engagementService } from "../../services/engagementService.js";
import { extractError, formatDateTime } from "../../utils/format.js";
import { valueOf, listOf } from "../utils/customerUtils.js";
import { CustomerFrame } from "../components/CustomerFrame.jsx";

export function NotificationsPage() {
  const { subscribe, setUnreadCount } = useSocket("customer");
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await engagementService.notifications("customer", {
        page: 1,
        limit: 100,
      });
      setNotifications(listOf(res));
      if (typeof res?.meta?.unread === "number")
        setUnreadCount(res.meta.unread);
    } catch (err) {
      setError(extractError(err, "Notifications could not be loaded."));
    } finally {
      setLoading(false);
    }
  }, [setUnreadCount]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(
    () =>
      subscribe((ev) => {
        if (ev === "notification") load();
      }),
    [subscribe, load],
  );
  const markOne = async (item) => {
    try {
      await engagementService.markRead("customer", valueOf(item));
      setNotifications((rows) =>
        rows.map((n) =>
          valueOf(n) === valueOf(item)
            ? { ...n, readAt: new Date().toISOString() }
            : n,
        ),
      );
    } catch (err) {
      toast.error(extractError(err, "Could not mark notification as read."));
    }
  };
  const markAll = async () => {
    try {
      await engagementService.markAllRead("customer");
      setNotifications((rows) =>
        rows.map((n) => ({
          ...n,
          readAt: n.readAt || new Date().toISOString(),
        })),
      );
      toast.success("All notifications marked as read.");
    } catch (err) {
      toast.error(extractError(err, "Could not mark notifications as read."));
    }
  };
  const unread = notifications.filter((item) => !item.readAt).length;
  return (
    <CustomerFrame
      title="Notifications"
      description="Updates about your stays and account."
      actions={
        unread > 0 && (
          <button className="huw-btn line" type="button" onClick={markAll}>
            <CheckCheck size={15} /> Mark all read
          </button>
        )
      }
    >
      {loading ? (
        <PageLoader message="Loading notifications..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : notifications.length ? (
        <div className="customer-notifications">
          {notifications.map((item) => (
            <article
              className={`customer-panel notification-card ${item.readAt ? "read" : "unread"}`}
              key={valueOf(item)}
            >
              <div className="notification-mark">
                <Bell size={18} />
              </div>
              <div className="notification-copy">
                <div className="customer-inline">
                  <h2>{item.title}</h2>
                  {!item.readAt && <span className="unread-dot" />}
                </div>
                <p>{item.message}</p>
                <time>{formatDateTime(item.createdAt)}</time>
              </div>
              {!item.readAt && (
                <button
                  className="text-button"
                  type="button"
                  onClick={() => markOne(item)}
                >
                  Mark read
                </button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="You're all caught up"
          description="New booking and account updates will appear here."
        />
      )}
    </CustomerFrame>
  );
}
