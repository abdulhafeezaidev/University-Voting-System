
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

function Notifications() {
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchNotifications = useCallback(async () => {
    try {
      setError("");

      const response = await api.get("/notifications");

      setNotifications(
        response.data.data?.notifications || []
      );

      setUnreadCount(
        response.data.data?.unreadCount || 0
      );
    } catch (err: unknown) {
      const error = err as {
        response?: { data?: { message?: string } };
      };

      setError(
        error.response?.data?.message ||
        "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const markRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === id
            ? { ...item, isRead: true }
            : item
        )
      );

      setUnreadCount((previous) => Math.max(0, previous - 1));
    } catch {
      setError("Unable to mark notification as read.");
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch("/notifications/read-all");

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          isRead: true
        }))
      );

      setUnreadCount(0);
    } catch {
      setError("Unable to update notifications.");
    }
  };

  return (
    <div className="min-vh-100 bg-light">
      <nav
        className="navbar navbar-dark px-3 px-md-4 py-3"
        style={{ background: "#142f52" }}
      >
        <span className="navbar-brand fw-bold">
          University Voting System
        </span>

        <button
          className="btn btn-outline-light btn-sm"
          onClick={() => navigate("/dashboard")}
        >
          Dashboard
        </button>
      </nav>

      <main className="container py-4 py-md-5">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h2 className="fw-bold mb-1">Notifications</h2>
            <p className="text-muted mb-0">
              Stay updated with university election announcements.
            </p>
          </div>

          <button
            className="btn btn-outline-primary"
            disabled={unreadCount === 0}
            onClick={markAllRead}
          >
            Mark all as read
          </button>
        </div>

        <div className="card border-0 shadow-sm p-3 mb-4">
          <div className="d-flex justify-content-between">
            <span className="fw-semibold">Unread notifications</span>
            <span className="badge bg-primary">
              {unreadCount}
            </span>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger">{error}</div>
        )}

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
            <p className="mt-2">Loading notifications...</p>
          </div>
        ) : notifications.length === 0 ? (
          <div className="card border-0 shadow-sm text-center p-5">
            <h5>No notifications yet</h5>
            <p className="text-muted mb-0">
              University announcements will appear here.
            </p>
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {notifications.map((item) => (
              <div
                className="card border-0 shadow-sm"
                key={item.id}
              >
                <div className="card-body p-3 p-md-4">
                  <div className="d-flex justify-content-between gap-3">
                    <div className="flex-grow-1">
                      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
                        <h5 className="fw-bold mb-0">
                          {item.title}
                        </h5>

                        {!item.isRead && (
                          <span className="badge bg-primary">
                            New
                          </span>
                        )}
                      </div>

                      <p className="text-muted mb-2">
                        {item.message}
                      </p>

                      <div className="d-flex flex-wrap gap-2 align-items-center">
                        <span className="badge bg-light text-dark">
                          {item.type}
                        </span>

                        <small className="text-muted">
                          {new Date(item.createdAt).toLocaleString()}
                        </small>
                      </div>
                    </div>

                    {!item.isRead && (
                      <button
                        className="btn btn-outline-primary btn-sm align-self-start"
                        onClick={() => markRead(item.id)}
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default Notifications;
