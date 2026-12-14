import { Link } from "react-router-dom";
import { ShieldCheck, Users } from "lucide-react";

import { usePublicLive } from "../../hooks/usePublicLive";
import { formatDateTime, formatNumber, formatPercent } from "../../utils/format";
import Alert from "../ui/Alert";
import ProgressBar from "../ui/ProgressBar";
import Skeleton from "../ui/Skeleton";

interface LiveVotingPanelProps {
  /** Compact mode shows active elections only (used on Dashboard). */
  compact?: boolean;
}

/**
 * Reusable Redis-cached live voting turnout board.
 * Never displays candidate tallies — strictly turnout only while polls are active/sealed.
 */
function LiveVotingPanel({ compact = false }: LiveVotingPanelProps) {
  const { data, loading, error, reload } = usePublicLive(true);

  if (loading && !data) {
    return <Skeleton variant="card" rows={1} />;
  }

  if (error && !data) {
    return (
      <Alert tone="error" title="Live turnout unavailable" onRetry={reload}>
        {error}
      </Alert>
    );
  }

  const allElections = data?.elections ?? [];
  const items = compact
    ? allElections.filter((item) => item.status === "active")
    : allElections;

  if (compact && items.length === 0) {
    return null;
  }

  return (
    <section className="vg-card vg-animate-in" aria-label="Live voting turnout">
      <div className="vg-card-head">
        <div className="vg-row" style={{ gap: 10 }}>
          <span className="vg-live-pill">
            <span className="vg-live-dot" aria-hidden="true" />
            LIVE VOTING
          </span>
          <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
            Updates every {data?.ttlSeconds ?? 10}s
            {data?.cacheMode === "redis" ? " · Redis" : ""}
          </span>
        </div>
        {compact && (
          <Link to="/live" style={{ fontSize: 13, fontWeight: 600 }}>
            Open full monitor
          </Link>
        )}
      </div>

      <div className="vg-card-body vg-stack" style={{ gap: 16 }}>
        {items.length === 0 ? (
          <p style={{ margin: 0, color: "var(--text-muted)", fontSize: 14 }}>
            No active or recent elections to display right now.
          </p>
        ) : (
          <div className="vg-grid">
            {items.map((item) => {
              const isActive = item.status === "active";
              const scope = item.targetClass
                ? `${item.targetClass}${item.targetSection ? ` · Sec ${item.targetSection}` : ""}`
                : "All Students";

              return (
                <article
                  key={item.id}
                  className={compact ? "vg-card vg-col-6" : "vg-card vg-col-6"}
                  style={{ padding: 18, display: "flex", flexDirection: "column", gap: 12 }}
                >
                  <div className="vg-row vg-row--between" style={{ gap: 8 }}>
                    <strong style={{ fontSize: 15, color: "var(--text-primary)" }}>
                      {item.title}
                    </strong>
                    <span
                      className="vg-badge"
                      data-tone={isActive ? "active" : item.resultsPublished ? "scheduled" : "pending"}
                    >
                      {isActive ? "ACTIVE" : item.resultsPublished ? "PUBLISHED" : "SEALED"}
                    </span>
                  </div>

                  <div className="vg-row vg-row--between" style={{ alignItems: "baseline" }}>
                    <span
                      className="num"
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 26,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                      }}
                    >
                      {formatPercent(item.turnoutPercentage)}
                    </span>
                    <span
                      className="num"
                      style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: 13,
                        color: "var(--text-body)",
                      }}
                    >
                      {formatNumber(item.totalParticipants)} / {formatNumber(item.eligibleVoters)} voted
                    </span>
                  </div>

                  <ProgressBar value={item.turnoutPercentage} label={`${item.title} turnout`} />

                  <div
                    className="vg-row vg-row--between"
                    style={{ fontSize: 12, color: "var(--text-muted)", gap: 8 }}
                  >
                    <span className="vg-row" style={{ gap: 4 }}>
                      <Users size={14} strokeWidth={1.5} aria-hidden="true" />
                      {scope}
                    </span>
                    <span className="vg-row" style={{ gap: 4 }}>
                      <ShieldCheck size={14} strokeWidth={1.5} aria-hidden="true" />
                      {isActive ? `Closes ${formatDateTime(item.endDate)}` : "Ballots sealed"}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default LiveVotingPanel;
