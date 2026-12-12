import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Lock, RefreshCw, ShieldAlert, Trophy } from "lucide-react";

import { announceNotificationsChanged } from "../../components/layout/shell-events";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import ProgressBar from "../../components/ui/ProgressBar";
import Skeleton from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toast-context";
import StatusBadge from "../../components/vms/StatusBadge";
import TallyCard from "../../components/vms/TallyCard";
import { useAsync } from "../../hooks/useAsync";
import api, { getErrorMessage } from "../../services/api";
import type { ElectionResultData } from "../../types/api";
import { formatDateTime, formatNumber, formatPercent } from "../../utils/format";

type ResultsFilter = "all" | "pending_audit" | "active" | "published";

const FILTERS: { id: ResultsFilter; label: string }[] = [
  { id: "all", label: "All elections" },
  { id: "pending_audit", label: "Pending Audit" },
  { id: "active", label: "Active" },
  { id: "published", label: "Published" },
];

function AdminResults() {
  const { notify } = useToast();
  const [filter, setFilter] = useState<ResultsFilter>("all");
  const [selectedId, setSelectedId] = useState<string>("");
  const [publishTarget, setPublishTarget] = useState<ElectionResultData | null>(null);
  const [publishing, setPublishing] = useState(false);

  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const response = await api.get<{ data: ElectionResultData[] }>("/results", { signal });
      return Array.isArray(response.data?.data) ? response.data.data : [];
    },
    [],
    "Couldn't load election results."
  );

  const results = useMemo(() => data ?? [], [data]);

  const filtered = useMemo(
    () =>
      results.filter((item) => {
        const { status, resultsPublished } = item.election;
        if (filter === "pending_audit") return status === "completed" && !resultsPublished;
        if (filter === "active") return status === "active";
        if (filter === "published") return status === "completed" && resultsPublished;
        return true;
      }),
    [results, filter]
  );

  const activeItem = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((item) => item.election.id === selectedId) ?? filtered[0];
  }, [filtered, selectedId]);

  const handlePublish = async () => {
    if (!publishTarget) return;
    setPublishing(true);
    try {
      const res = await api.patch<{ data?: { notificationsSent?: number } }>(
        `/elections/${publishTarget.election.id}/publish-results`
      );
      const sent = res.data?.data?.notificationsSent;
      notify(
        "success",
        sent !== undefined
          ? `Official results published (${formatNumber(sent)} voters notified).`
          : "Official results published."
      );
      announceNotificationsChanged();
      setPublishTarget(null);
      reload();
    } catch (err) {
      notify("error", getErrorMessage(err, "Could not publish results."));
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="vg-stack">
      <PageHeader
        title="Results & Audit Console"
        description="Inspect per-position tallies, verify winners, and unseal official results once auditing completes."
        actions={
          <>
            <Link to="/admin/elections" className="vg-btn vg-btn--secondary">
              Manage elections
            </Link>
            <Button
              variant="secondary"
              icon={<RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" />}
              onClick={reload}
              loading={loading}
            >
              Refresh
            </Button>
          </>
        }
      />

      {error && (
        <Alert tone="error" title="Couldn't load results" onRetry={reload}>
          {error}
        </Alert>
      )}

      <div className="vg-tabs" role="tablist" aria-label="Filter results by publication status">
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

      {loading && !data ? (
        <div className="vg-stack">
          <Skeleton variant="card" rows={1} />
          <Skeleton variant="card" rows={2} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="vg-card">
          <EmptyState
            icon={<Trophy size={40} strokeWidth={1.5} aria-hidden="true" />}
            title={results.length === 0 ? "No elections found" : "No elections match this filter"}
            hint={
              results.length === 0
                ? "Create and run an election to inspect tallies here."
                : "Select another tab to view other elections."
            }
          />
        </div>
      ) : (
        <>
          <section className="vg-card" aria-label="Select election">
            <div className="vg-card-body vg-row vg-row--between">
              <div className="vg-field" style={{ flex: 1, minWidth: 260, maxWidth: 520 }}>
                <label className="vg-label" htmlFor="admin-results-election-select">
                  Election
                </label>
                <select
                  id="admin-results-election-select"
                  className="vg-select"
                  value={activeItem?.election.id ?? ""}
                  onChange={(event) => setSelectedId(event.target.value)}
                >
                  {filtered.map((item) => (
                    <option key={item.election.id} value={item.election.id}>
                      {item.election.title} (
                      {item.election.resultsPublished
                        ? "Published"
                        : item.election.status === "completed"
                          ? "Pending Audit · Sealed"
                          : item.election.status.toUpperCase()}
                      )
                    </option>
                  ))}
                </select>
              </div>

              {activeItem && (
                <div className="vg-row">
                  <StatusBadge election={activeItem.election} />
                  {activeItem.election.status === "completed" &&
                    !activeItem.election.resultsPublished && (
                      <Button
                        icon={<Trophy size={16} strokeWidth={1.5} aria-hidden="true" />}
                        onClick={() => setPublishTarget(activeItem)}
                      >
                        Publish Official Results
                      </Button>
                    )}
                </div>
              )}
            </div>
          </section>

          {activeItem && (
            <div className="vg-stack">
              {activeItem.election.resultsPublished ? (
                <Alert tone="success" title="Official results published">
                  Voters can view full per-position tallies and winners.
                  {activeItem.resultsPublishedAt
                    ? ` Published ${formatDateTime(activeItem.resultsPublishedAt)}.`
                    : ""}
                </Alert>
              ) : activeItem.election.status === "completed" ? (
                <Alert tone="warning" title="Sealed — Pending Official Publication">
                  Voters currently see the Sealed Results screen (turnout only). Review the
                  per-position tallies below, then publish official results when audit checks pass.
                </Alert>
              ) : (
                <Alert tone="info" title="Admin audit preview (results sealed from voters)">
                  This election is <strong>{activeItem.election.status}</strong>. Voters cannot see
                  candidate vote counts until the election is closed and results are published.
                </Alert>
              )}

              <div className="vg-grid">
                <div className="vg-card vg-kpi vg-col-3">
                  <span className="vg-kpi-label">Turnout Rate</span>
                  <span className="vg-kpi-value">
                    {formatPercent(activeItem.turnout.turnoutPercentage)}
                  </span>
                  <ProgressBar
                    value={activeItem.turnout.turnoutPercentage}
                    label="Election turnout"
                  />
                  <span className="vg-kpi-sub num">
                    {formatNumber(activeItem.turnout.totalVotersParticipated)} of{" "}
                    {formatNumber(activeItem.turnout.eligibleVoters)} eligible
                  </span>
                </div>

                <div className="vg-card vg-kpi vg-col-3">
                  <span className="vg-kpi-label">Voters Participated</span>
                  <span className="vg-kpi-value">
                    {formatNumber(activeItem.turnout.totalVotersParticipated)}
                  </span>
                  <span className="vg-kpi-sub">Unique verified voters</span>
                </div>

                <div className="vg-card vg-kpi vg-col-3">
                  <span className="vg-kpi-label">Position Votes Cast</span>
                  <span className="vg-kpi-value">
                    {formatNumber(activeItem.totalBallotsCast ?? 0)}
                  </span>
                  <span className="vg-kpi-sub">
                    {formatNumber(activeItem.totalCandidates)} candidates across{" "}
                    {formatNumber(activeItem.positions.length)} positions
                  </span>
                </div>

                <div className="vg-card vg-kpi vg-col-3">
                  <span className="vg-kpi-label">Publication State</span>
                  <span
                    className="vg-kpi-value vg-row"
                    style={{ fontSize: 20, gap: 8, marginTop: 4 }}
                  >
                    {activeItem.election.resultsPublished ? (
                      <>
                        <CheckCircle2
                          size={22}
                          strokeWidth={1.75}
                          style={{ color: "var(--success)" }}
                          aria-hidden="true"
                        />
                        Published
                      </>
                    ) : (
                      <>
                        <Lock
                          size={20}
                          strokeWidth={1.75}
                          style={{ color: "var(--warning)" }}
                          aria-hidden="true"
                        />
                        Sealed
                      </>
                    )}
                  </span>
                  <span className="vg-kpi-sub">
                    {activeItem.election.targetClass
                      ? `${activeItem.election.targetClass}${activeItem.election.targetSection ? ` · Section ${activeItem.election.targetSection}` : ""}`
                      : "Campus-wide"}
                  </span>
                </div>
              </div>

              <section className="vg-card" aria-labelledby="winners-summary-heading">
                <div className="vg-card-head">
                  <h2 id="winners-summary-heading">Per-Position Winner Breakdown</h2>
                  {activeItem.election.status === "completed" &&
                    !activeItem.election.resultsPublished && (
                      <span
                        className="vg-row"
                        style={{ gap: 6, fontSize: 12, color: "var(--warning-text)" }}
                      >
                        <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" />
                        Unpublished audit preview
                      </span>
                    )}
                </div>

                {activeItem.positions.length === 0 ? (
                  <EmptyState
                    title="No positions recorded"
                    hint="Add candidates to this election to track position tallies."
                  />
                ) : (
                  <div className="vg-table-wrap">
                    <table className="vg-table">
                      <caption className="vg-sr-only">
                        Per-position winners for {activeItem.election.title}
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Position</th>
                          <th scope="col">Leading / Winner</th>
                          <th scope="col">Status</th>
                          <th scope="col" className="num">
                            Winning Votes
                          </th>
                          <th scope="col" className="num">
                            Total Position Votes
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {activeItem.positions.map((pos) => {
                          const isTie =
                            pos.resultStatus.toLowerCase().includes("tie") ||
                            pos.winners.length > 1;
                          const noVotes = pos.totalVotes === 0;
                          const winnerNames =
                            pos.winners.length > 0
                              ? pos.winners.map((w) => w.candidateName).join(", ")
                              : "—";
                          const topVotes = pos.winners[0]?.totalVotes ?? 0;

                          return (
                            <tr key={pos.position}>
                              <td style={{ fontWeight: 600 }}>{pos.position}</td>
                              <td>{noVotes ? "—" : winnerNames}</td>
                              <td>
                                {noVotes ? (
                                  <StatusBadge tone="neutral" label="No votes" />
                                ) : isTie ? (
                                  <StatusBadge tone="pending" label="Tie" />
                                ) : (
                                  <StatusBadge tone="active" label="Winner" />
                                )}
                              </td>
                              <td className="num mono">{formatNumber(topVotes)}</td>
                              <td className="num mono">{formatNumber(pos.totalVotes)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {activeItem.positions.length > 0 && (
                <div className="vg-grid">
                  {activeItem.positions.map((pos) => (
                    <div key={pos.position} className="vg-col-6">
                      <TallyCard result={pos} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={Boolean(publishTarget)}
        title="Publish Official Results?"
        confirmLabel="Publish Official Results"
        loading={publishing}
        onConfirm={handlePublish}
        onCancel={() => setPublishTarget(null)}
      >
        <p>
          You are about to unseal and publish official results for{" "}
          <strong>{publishTarget?.election.title}</strong>.
        </p>
        <Alert tone="warning">
          All eligible voters will receive a notification and gain access to the full 5-position
          candidate tallies and winners.
        </Alert>
      </ConfirmDialog>
    </div>
  );
}

export default AdminResults;
