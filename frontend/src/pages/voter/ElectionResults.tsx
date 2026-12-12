import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, RefreshCw, Table } from "lucide-react";

import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import ProgressBar from "../../components/ui/ProgressBar";
import Skeleton from "../../components/ui/Skeleton";
import SealedResultsCard from "../../components/vms/SealedResultsCard";
import StatusBadge from "../../components/vms/StatusBadge";
import TallyCard from "../../components/vms/TallyCard";
import { useAsync } from "../../hooks/useAsync";
import api from "../../services/api";
import type { ElectionResultData } from "../../types/api";
import { formatDateTime, formatNumber, formatPercent } from "../../utils/format";

function ElectionResults() {
  const { electionId = "" } = useParams<{ electionId: string }>();
  const [tableView, setTableView] = useState(false);

  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const response = await api.get<{ data: ElectionResultData }>(
        `/results/${encodeURIComponent(electionId)}`,
        { signal }
      );
      return response.data.data;
    },
    [electionId],
    "Couldn't load the results for this election."
  );

  // CRITICAL: Never render candidate tallies unless results are explicitly unmasked & published.
  const isMasked =
    !data ||
    data.masked === true ||
    !data.resultsPublished ||
    data.election.status !== "completed";

  return (
    <div className="vg-stack">
      <PageHeader
        title={data?.election.title ? `Results — ${data.election.title}` : "Election Results"}
        description={
          data?.election.description ??
          "Official per-position results and voter turnout certified by the Election Commission."
        }
        actions={
          <>
            <Link to="/voter/elections" className="vg-btn vg-btn--secondary">
              <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
              Available elections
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
        <Alert tone="error" title="Couldn't load election results" onRetry={reload}>
          {error}
        </Alert>
      )}

      {loading && !data ? (
        <div className="vg-stack">
          <Skeleton variant="card" rows={1} />
          <Skeleton variant="card" rows={2} />
        </div>
      ) : !data ? null : isMasked ? (
        <SealedResultsCard
          election={data.election}
          turnout={data.turnout}
          sealReason={data.sealReason}
        />
      ) : (
        <>
          <section className="vg-card" aria-labelledby="turnout-summary-heading">
            <div className="vg-card-head">
              <div className="vg-row">
                <h2 id="turnout-summary-heading">Official Certified Results</h2>
                <StatusBadge election={data.election} />
              </div>
              <div className="vg-row">
                {data.resultsPublishedAt && (
                  <span className="num" style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Published {formatDateTime(data.resultsPublishedAt)}
                  </span>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<Table size={16} strokeWidth={1.5} aria-hidden="true" />}
                  onClick={() => setTableView((v) => !v)}
                  aria-pressed={tableView}
                >
                  {tableView ? "Card view" : "View as table"}
                </Button>
              </div>
            </div>

            <div className="vg-card-body">
              <div className="vg-grid">
                <div className="vg-col-4">
                  <div className="vg-kpi" style={{ padding: 0 }}>
                    <span className="vg-kpi-label">Turnout Rate</span>
                    <span className="vg-kpi-value">
                      {formatPercent(data.turnout.turnoutPercentage)}
                    </span>
                    <ProgressBar value={data.turnout.turnoutPercentage} label="Voter turnout" />
                    <span className="vg-kpi-sub num">
                      {formatNumber(data.turnout.totalVotersParticipated)} of{" "}
                      {formatNumber(data.turnout.eligibleVoters)} eligible voters
                    </span>
                  </div>
                </div>

                <div className="vg-col-4">
                  <div className="vg-kpi" style={{ padding: 0 }}>
                    <span className="vg-kpi-label">Voters Participated</span>
                    <span className="vg-kpi-value">
                      {formatNumber(data.turnout.totalVotersParticipated)}
                    </span>
                    <span className="vg-kpi-sub">Verified 5-position ballots submitted</span>
                  </div>
                </div>

                <div className="vg-col-4">
                  <div className="vg-kpi" style={{ padding: 0 }}>
                    <span className="vg-kpi-label">Position Votes Tallied</span>
                    <span className="vg-kpi-value">
                      {formatNumber(data.totalBallotsCast ?? 0)}
                    </span>
                    <span className="vg-kpi-sub">
                      Across {formatNumber(data.positions.length)} positions ·{" "}
                      {formatNumber(data.totalCandidates)} candidates
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {data.positions.length === 0 ? (
            <div className="vg-card">
              <EmptyState
                title="No position tallies available"
                hint="No candidates or ballots were recorded for this election."
              />
            </div>
          ) : tableView ? (
            <section className="vg-card" aria-label="Full results table">
              <div className="vg-table-wrap">
                <table className="vg-table">
                  <caption className="vg-sr-only">
                    Official candidate tallies for {data.election.title}
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Position</th>
                      <th scope="col">Candidate</th>
                      <th scope="col">Outcome</th>
                      <th scope="col" className="num">
                        Votes
                      </th>
                      <th scope="col" className="num">
                        Share
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.positions.flatMap((pos) => {
                      const isTie =
                        pos.resultStatus.toLowerCase().includes("tie") || pos.winners.length > 1;
                      const sorted = [...pos.candidates].sort(
                        (a, b) => b.totalVotes - a.totalVotes
                      );
                      return sorted.map((candidate) => (
                        <tr key={`${pos.position}-${candidate.candidateId}`}>
                          <td style={{ fontWeight: 600 }}>{pos.position}</td>
                          <td>{candidate.candidateName}</td>
                          <td>
                            {pos.totalVotes === 0 ? (
                              <StatusBadge tone="neutral" label="No votes" />
                            ) : candidate.isWinner ? (
                              <StatusBadge
                                tone={isTie ? "pending" : "active"}
                                label={isTie ? "Tie" : "Winner"}
                              />
                            ) : (
                              "—"
                            )}
                          </td>
                          <td className="num mono">{formatNumber(candidate.totalVotes)}</td>
                          <td className="num mono">{formatPercent(candidate.percentage)}</td>
                        </tr>
                      ));
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          ) : (
            <div className="vg-grid">
              {data.positions.map((pos) => (
                <div key={pos.position} className="vg-col-6">
                  <TallyCard result={pos} />
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default ElectionResults;
