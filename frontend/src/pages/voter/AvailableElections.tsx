import { useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, CircleCheck, Users } from "lucide-react";

import Alert from "../../components/ui/Alert";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import LiveTurnoutPill from "../../components/vms/LiveTurnoutPill";
import StatusBadge from "../../components/vms/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import api from "../../services/api";
import type { Election, VoteHistoryItem } from "../../types/api";
import { formatDateTime } from "../../utils/format";

type Filter = "all" | "active" | "scheduled" | "closed";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "scheduled", label: "Scheduled" },
  { id: "closed", label: "Closed & results" },
];

function matches(filter: Filter, election: Election): boolean {
  if (filter === "all") return true;
  if (filter === "active") return election.status === "active";
  if (filter === "scheduled") return election.status === "scheduled" || election.status === "draft";
  return election.status === "completed";
}

function AvailableElections() {
  const [filter, setFilter] = useState<Filter>("all");

  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const [elections, history] = await Promise.all([
        api.get<{ data: Election[] }>("/elections", { signal }),
        api.get<{ data: VoteHistoryItem[] }>("/votes/history", { signal }),
      ]);
      return { elections: elections.data.data, history: history.data.data };
    },
    [],
    "Couldn't load the available elections."
  );

  const votedIds = new Set((data?.history ?? []).map((item) => item.electionId));
  const visible = (data?.elections ?? []).filter((election) => matches(filter, election));

  return (
    <div className="vg-stack">
      <PageHeader
        title="Available Elections"
        description="Elections open to your class and section. You can cast one ballot per election."
      />

      <div className="vg-tabs" role="tablist" aria-label="Filter elections">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            className="vg-tab"
            aria-selected={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error && <Alert tone="error" title="Couldn't load elections" onRetry={reload}>{error}</Alert>}

      {loading && !data ? (
        <div className="vg-grid">
          {[0, 1, 2].map((key) => (
            <div key={key} className="vg-col-4">
              <Skeleton variant="card" rows={1} />
            </div>
          ))}
        </div>
      ) : visible.length === 0 && !error ? (
        <div className="vg-card">
          <EmptyState
            title="No elections here"
            hint={
              filter === "all"
                ? "No elections have been assigned to your class and section yet."
                : "Nothing matches this filter. Try another tab."
            }
          />
        </div>
      ) : (
        <div className="vg-grid">
          {visible.map((election) => {
            const voted = votedIds.has(election.id);
            return (
              <article key={election.id} className="vg-card vg-election-card vg-col-4">
                <div className="vg-row vg-row--between">
                  <StatusBadge election={election} />
                  {voted && (
                    <span className="vg-row" style={{ gap: 4, color: "var(--success-text)", fontWeight: 600, fontSize: 12 }}>
                      <CircleCheck size={16} strokeWidth={1.5} aria-hidden="true" />
                      Ballot cast
                    </span>
                  )}
                </div>
                <h3>{election.title}</h3>
                {election.status === "active" && (
                  <div>
                    <LiveTurnoutPill electionId={election.id} />
                  </div>
                )}
                {election.description && (
                  <p style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                    {election.description}
                  </p>
                )}
                <div className="vg-meta">
                  <span className="vg-meta-row num">
                    <Calendar size={16} strokeWidth={1.5} aria-hidden="true" />
                    {formatDateTime(election.startDate)} → {formatDateTime(election.endDate)}
                  </span>
                  <span className="vg-meta-row">
                    <Users size={16} strokeWidth={1.5} aria-hidden="true" />
                    {election.targetClass
                      ? `${election.targetClass}${election.targetSection ? ` · Section ${election.targetSection}` : ""}`
                      : "Campus-wide"}
                  </span>
                </div>
                <div className="vg-card-actions">
                  {election.status === "active" && !voted && (
                    <Link to={`/voter/elections/${election.id}/vote`} className="vg-btn vg-btn--lg">
                      Vote now
                    </Link>
                  )}
                  {voted && (
                    <Link to="/voter/history" className="vg-btn vg-btn--secondary vg-btn--lg">
                      View receipt
                    </Link>
                  )}
                  <Link to={`/voter/elections/${election.id}/candidates`} className="vg-btn vg-btn--secondary vg-btn--lg">
                    Candidates
                  </Link>
                  {(election.status === "completed" || election.status === "active") && (
                    <Link to={`/voter/elections/${election.id}/results`} className="vg-btn vg-btn--link vg-btn--lg">
                      Results
                    </Link>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default AvailableElections;
