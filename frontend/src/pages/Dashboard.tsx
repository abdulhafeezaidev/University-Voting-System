import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import {
  ArrowRight,
  Bell,
  ChartColumn,
  History,
  Megaphone,
  Trophy,
  Users,
  Vote,
} from "lucide-react";

import type { RootState } from "../app/store";
import Alert from "../components/ui/Alert";
import EmptyState from "../components/ui/EmptyState";
import PageHeader from "../components/ui/PageHeader";
import ProgressBar from "../components/ui/ProgressBar";
import Skeleton from "../components/ui/Skeleton";
import LiveVotingPanel from "../components/vms/LiveVotingPanel";
import StatusBadge from "../components/vms/StatusBadge";
import VoterVerificationBox from "../components/vms/VoterVerificationBox";
import { useAsync } from "../hooks/useAsync";
import api from "../services/api";
import type {
  Election,
  ElectionStatus,
  ReportElectionRow,
  ReportSummary,
  VoteHistoryItem,
} from "../types/api";
import { formatDateTime, formatNumber, formatPercent } from "../utils/format";

interface ReportsPayload {
  summary: ReportSummary;
  elections: (ReportElectionRow & { status?: ElectionStatus })[];
}

interface Kpi {
  label: string;
  value: string;
  sub?: string;
  progress?: number;
}

function KpiRow({ items }: { items: Kpi[] }) {
  return (
    <div className="vg-grid">
      {items.map((item) => (
        <div key={item.label} className="vg-card vg-kpi vg-col-3">
          <span className="vg-kpi-label">{item.label}</span>
          <span className="vg-kpi-value">{item.value}</span>
          {item.progress !== undefined && <ProgressBar value={item.progress} label={item.label} />}
          {item.sub && <span className="vg-kpi-sub">{item.sub}</span>}
        </div>
      ))}
    </div>
  );
}

function QuickLink({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="vg-quick">
      {icon}
      {label}
      <ArrowRight className="vg-chev" size={16} strokeWidth={1.5} aria-hidden="true" />
    </Link>
  );
}

function AdminDashboard() {
  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const response = await api.get<{ data: ReportsPayload }>("/reports", { signal });
      return response.data.data;
    },
    [],
    "Couldn't load the election reports."
  );

  const summary = data?.summary;
  const elections = data?.elections ?? [];
  const eligible = elections.reduce((sum, row) => sum + (row.eligibleVoters ?? 0), 0);
  const participated = elections.reduce((sum, row) => sum + (row.totalVotersParticipated ?? 0), 0);
  const turnout = eligible > 0 ? (participated / eligible) * 100 : 0;

  return (
    <div className="vg-stack">
      <PageHeader
        title="Election Dashboard"
        description="Live participation across all elections. Candidate tallies stay sealed until you publish them."
      />

      <LiveVotingPanel compact />

      {error && <Alert tone="error" title="Couldn't load the dashboard" onRetry={reload}>{error}</Alert>}

      {loading && !data ? (
        <Skeleton variant="card" rows={1} />
      ) : (
        summary && (
          <KpiRow
            items={[
              {
                label: "Total Voters",
                value: formatNumber(summary.approvedVoters),
                sub: `${formatNumber(summary.totalStudents)} student accounts on the registry`,
              },
              {
                label: "Ballots Cast",
                value: formatNumber(summary.totalVotersParticipated),
                sub: `${formatNumber(summary.totalBallotsCast)} position votes recorded`,
              },
              {
                label: "Turnout Rate",
                value: formatPercent(turnout),
                progress: turnout,
                sub: `${formatNumber(participated)} of ${formatNumber(eligible)} eligible (all elections)`,
              },
              {
                label: "Active Elections",
                value: formatNumber(summary.activeElections),
                sub: `${formatNumber(summary.totalElections)} total · ${formatNumber(summary.completedElections)} completed`,
              },
            ]}
          />
        )
      )}

      <section aria-labelledby="quick-actions">
        <h2 id="quick-actions" style={{ fontSize: 16, color: "var(--text-primary)", marginBottom: 12 }}>
          Quick actions
        </h2>
        <div className="vg-quick-grid">
          <QuickLink to="/admin/elections" icon={<Vote size={20} strokeWidth={1.5} />} label="Manage elections" />
          <QuickLink to="/admin/candidates" icon={<Users size={20} strokeWidth={1.5} />} label="Manage candidates" />
          <QuickLink to="/admin/results" icon={<Trophy size={20} strokeWidth={1.5} />} label="Review & publish results" />
          <QuickLink to="/admin/reports" icon={<ChartColumn size={20} strokeWidth={1.5} />} label="Turnout reports" />
          <QuickLink to="/admin/announcements" icon={<Megaphone size={20} strokeWidth={1.5} />} label="Send announcement" />
        </div>
      </section>

      <section className="vg-card" aria-labelledby="turnout-table">
        <div className="vg-card-head">
          <h2 id="turnout-table">Turnout by election</h2>
          <Link to="/admin/reports">Full reports</Link>
        </div>
        {loading && !data ? (
          <div className="vg-card-body">
            <Skeleton rows={4} />
          </div>
        ) : elections.length === 0 ? (
          <EmptyState
            title="No elections yet"
            hint="Create your first election to start collecting ballots."
            action={
              <Link to="/admin/elections" className="vg-btn vg-mt-2">
                Create election
              </Link>
            }
          />
        ) : (
          <div className="vg-table-wrap">
            <table className="vg-table">
              <caption className="vg-sr-only">Turnout by election</caption>
              <thead>
                <tr>
                  <th scope="col">Election</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">Eligible</th>
                  <th scope="col" className="num">Voted</th>
                  <th scope="col" className="num">Turnout</th>
                </tr>
              </thead>
              <tbody>
                {elections.map((row) => (
                  <tr key={row.id ?? row.title}>
                    <td>{row.title}</td>
                    <td>
                      {row.status ? (
                        <StatusBadge
                          election={{ status: row.status, resultsPublished: row.resultsPublished }}
                        />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="num">{formatNumber(row.eligibleVoters)}</td>
                    <td className="num">{formatNumber(row.totalVotersParticipated)}</td>
                    <td className="num">{formatPercent(row.turnoutPercentage)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function VoterDashboard() {
  const user = useSelector((state: RootState) => state.auth.user);

  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const [elections, history] = await Promise.all([
        api.get<{ data: Election[] }>("/elections", { signal }),
        api.get<{ data: VoteHistoryItem[] }>("/votes/history", { signal }),
      ]);
      return { elections: elections.data.data, history: history.data.data };
    },
    [],
    "Couldn't load your elections."
  );

  const elections = data?.elections ?? [];
  const history = data?.history ?? [];
  const votedIds = new Set(history.map((item) => item.electionId));
  const active = elections.filter((election) => election.status === "active");
  const awaiting = active.filter((election) => !votedIds.has(election.id));

  return (
    <div className="vg-stack">
      <PageHeader
        title="Student Dashboard"
        description="Cast your ballot in the elections open to your class and keep your audit receipts."
      />

      <VoterVerificationBox
        name={user?.fullName}
        rollNumber={user?.rollNumber}
        className={user?.className}
        section={user?.section}
      />

      <LiveVotingPanel compact />

      {error && <Alert tone="error" title="Couldn't load your elections" onRetry={reload}>{error}</Alert>}

      {loading && !data ? (
        <Skeleton variant="card" rows={1} />
      ) : (
        data && (
          <KpiRow
            items={[
              { label: "Active Elections", value: formatNumber(active.length), sub: "Open to you right now" },
              { label: "Awaiting Your Vote", value: formatNumber(awaiting.length), sub: "Active and not yet cast" },
              { label: "Ballots Cast", value: formatNumber(history.length), sub: "Receipts in your history" },
              { label: "Elections Visible", value: formatNumber(elections.length), sub: "For your class & section" },
            ]}
          />
        )
      )}

      <section className="vg-card" aria-labelledby="open-elections">
        <div className="vg-card-head">
          <h2 id="open-elections">Elections awaiting your vote</h2>
          <Link to="/voter/elections">All elections</Link>
        </div>
        {loading && !data ? (
          <div className="vg-card-body">
            <Skeleton rows={2} />
          </div>
        ) : awaiting.length === 0 ? (
          <EmptyState
            title="You're all caught up"
            hint="There are no active elections waiting for your ballot."
          />
        ) : (
          <ul>
            {awaiting.map((election) => (
              <li
                key={election.id}
                className="vg-card-body vg-row vg-row--between"
                style={{ borderBottom: "1px solid var(--border-default)" }}
              >
                <div>
                  <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{election.title}</div>
                  <div className="num" style={{ fontSize: 12 }}>
                    Closes {formatDateTime(election.endDate)}
                  </div>
                </div>
                <div className="vg-row">
                  <StatusBadge election={election} />
                  <Link to={`/voter/elections/${election.id}/vote`} className="vg-btn vg-btn--lg">
                    Vote now
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="voter-quick">
        <h2 id="voter-quick" style={{ fontSize: 16, color: "var(--text-primary)", marginBottom: 12 }}>
          Quick actions
        </h2>
        <div className="vg-quick-grid">
          <QuickLink to="/voter/elections" icon={<Vote size={20} strokeWidth={1.5} />} label="Available elections" />
          <QuickLink to="/voter/history" icon={<History size={20} strokeWidth={1.5} />} label="Voting history & receipts" />
          <QuickLink to="/voter/results" icon={<Trophy size={20} strokeWidth={1.5} />} label="Election results" />
          <QuickLink to="/notifications" icon={<Bell size={20} strokeWidth={1.5} />} label="Notifications" />
        </div>
      </section>
    </div>
  );
}

function Dashboard() {
  const role = useSelector((state: RootState) => state.auth.user?.role);
  return role === "admin" ? <AdminDashboard /> : <VoterDashboard />;
}

export default Dashboard;
