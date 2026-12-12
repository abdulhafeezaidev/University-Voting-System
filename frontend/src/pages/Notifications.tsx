import { useState } from "react";
import { CheckCheck, Check } from "lucide-react";

import { announceNotificationsChanged } from "../components/layout/shell-events";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import Skeleton from "../components/ui/Skeleton";
import { useToast } from "../components/ui/toast-context";
import StatusBadge from "../components/vms/StatusBadge";
import { useAsync } from "../hooks/useAsync";
import api, { getErrorMessage } from "../services/api";
import type { AppNotification, NotificationType } from "../types/api";
import { formatDateTime, formatNumber, formatRelative, type BadgeTone } from "../utils/format";

interface NotificationsData {
  unreadCount: number;
  notifications: AppNotification[];
}

type Filter = "all" | "unread";

const typeMeta: Record<NotificationType, { label: string; tone: BadgeTone }> = {
  vote_confirmation: { label: "Ballot recorded", tone: "active" },
  results_published: { label: "Results published", tone: "closed" },
  announcement: { label: "Announcement", tone: "scheduled" },
  election: { label: "Election", tone: "scheduled" },
  reminder: { label: "Reminder", tone: "pending" },
  important: { label: "Important", tone: "closed" },
};

function Notifications() {
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const { data, loading, error, reload } = useAsync<NotificationsData>(
    async (signal) => {
      const response = await api.get("/notifications", { signal });
      const payload = response.data?.data ?? {};
      return {
        unreadCount: Number(payload.unreadCount ?? 0),
        notifications: Array.isArray(payload.notifications) ? payload.notifications : [],
      };
    },
    [],
    "Unable to load notifications."
  );

  const markRead = async (id: string) => {
    setBusyId(id);
    try {
      await api.patch(`/notifications/${id}/read`);
      announceNotificationsChanged();
      reload();
    } catch (err: unknown) {
      toast.notify("error", getErrorMessage(err, "Unable to mark the notification as read."));
    } finally {
      setBusyId(null);
    }
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await api.patch("/notifications/read-all");
      toast.notify("success", "All notifications marked as read.");
      announceNotificationsChanged();
      reload();
    } catch (err: unknown) {
      toast.notify("error", getErrorMessage(err, "Unable to update notifications."));
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = data?.unreadCount ?? 0;

  const header = (
    <PageHeader
      title="Notifications"
      description="Election announcements and confirmations for your account."
      actions={
        <Button
          variant="secondary"
          icon={<CheckCheck size={20} strokeWidth={1.5} aria-hidden="true" />}
          loading={markingAll}
          disabled={unreadCount === 0}
          onClick={markAllRead}
        >
          Mark all as read
        </Button>
      }
    />
  );

  if (loading && !data) {
    return (
      <>
        {header}
        <Skeleton rows={5} />
      </>
    );
  }

  if (error && !data) {
    return (
      <>
        {header}
        <Alert tone="error" title="Notifications unavailable" onRetry={reload}>
          {error}
        </Alert>
      </>
    );
  }

  const all = data?.notifications ?? [];
  const visible = filter === "unread" ? all.filter((item) => !item.isRead) : all;

  return (
    <div className="vg-stack">
      {header}

      {error && (
        <Alert tone="error" title="Could not refresh notifications" onRetry={reload}>
          {error}
        </Alert>
      )}

      <section className="vg-card" aria-label="Notification list">
        <div className="vg-card-body" style={{ paddingBottom: 0 }}>
          <div className="vg-tabs" role="tablist" aria-label="Filter notifications">
            <button
              type="button"
              role="tab"
              className="vg-tab"
              aria-selected={filter === "all"}
              onClick={() => setFilter("all")}
            >
              All ({formatNumber(all.length)})
            </button>
            <button
              type="button"
              role="tab"
              className="vg-tab"
              aria-selected={filter === "unread"}
              onClick={() => setFilter("unread")}
            >
              Unread ({formatNumber(unreadCount)})
            </button>
          </div>
        </div>

        {visible.length === 0 ? (
          filter === "unread" ? (
            <EmptyState title="You're all caught up" hint="You have no unread notifications." />
          ) : (
            <EmptyState title="No notifications yet" hint="Announcements and confirmations will appear here." />
          )
        ) : (
          <div role="tabpanel">
            {visible.map((item) => {
              const meta = typeMeta[item.type] ?? { label: item.type, tone: "neutral" as const };
              return (
                <article key={item.id} className="vg-notif" data-unread={!item.isRead}>
                  <span
                    className="vg-notif-dot"
                    aria-hidden="true"
                    style={item.isRead ? { visibility: "hidden" } : undefined}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="vg-row" style={{ gap: 8 }}>
                      <h2 className="vg-notif-title">{item.title}</h2>
                      <StatusBadge tone={meta.tone} label={meta.label} plain />
                      {!item.isRead && <span className="vg-sr-only">Unread</span>}
                    </div>
                    <p style={{ marginTop: 4, overflowWrap: "anywhere" }}>{item.message}</p>
                    <time
                      className="vg-notif-time"
                      dateTime={item.createdAt}
                      title={formatDateTime(item.createdAt)}
                    >
                      {formatRelative(item.createdAt)}
                    </time>
                  </div>
                  {!item.isRead && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Check size={20} strokeWidth={1.5} aria-hidden="true" />}
                      loading={busyId === item.id}
                      disabled={markingAll}
                      onClick={() => markRead(item.id)}
                    >
                      Mark read
                    </Button>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default Notifications;
