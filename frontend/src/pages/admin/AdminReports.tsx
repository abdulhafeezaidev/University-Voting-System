import { Download, RefreshCw } from "lucide-react";

import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import ProgressBar from "../../components/ui/ProgressBar";
import Skeleton from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toast-context";
import StatusBadge from "../../components/vms/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import api from "../../services/api";
import type { Election, ReportElectionRow, ReportSummary } from "../../types/api";
import { downloadTextFile, formatNumber, formatPercent } from "../../utils/format";

interface ClassRow {
  className: string;
  totalStudents: number;
}

interface SectionRow {
  className: string;
  section: string;
  totalStudents: number;
}

interface ElectionReportRow extends ReportElectionRow {
  electionId?: string;
  targetClass?: string | null;
  targetSection?: string | null;
  totalCandidates?: number;
}

interface ReportData {
  summary: ReportSummary;
  classWise: ClassRow[];
  sectionWise: SectionRow[];
  elections: ElectionReportRow[];
}

/** RFC 4180 escaping, plus neutralising spreadsheet formula injection. */
function csvCell(value: string | number | boolean | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildElectionsCsv(rows: ElectionReportRow[]): string {
  const header = [
    "Election",
    "Status",
    "Eligible voters",
    "Voters participated",
    "Ballots cast",
    "Turnout %",
    "Results",
  ];
  const lines = rows.map((row) =>
    [
      row.title,
      row.status ?? "",
      row.eligibleVoters,
      row.totalVotersParticipated,
      row.totalBallotsCast,
      (row.turnoutPercentage ?? 0).toFixed(1),
      row.resultsPublished ? "Published" : "Sealed",
    ]
      .map(csvCell)
      .join(",")
  );
  return [header.map(csvCell).join(","), ...lines].join("\r\n");
}

function AdminReports() {
  const toast = useToast();
  const { data, loading, error, reload } = useAsync<ReportData>(
    async (signal) => {
      const response = await api.get("/reports", { signal });
      return response.data.data as ReportData;
    },
    [],
    "Unable to load reports."
  );

  const handleExport = () => {
    if (!data || data.elections.length === 0) {
      toast.notify("warning", "There are no elections to export.");
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(`voteguard-election-report-${stamp}.csv`, buildElectionsCsv(data.elections), "text/csv");
    toast.notify("success", "Election report exported.");
  };

  const actions = (
    <>
      <Button
        variant="secondary"
        icon={<RefreshCw size={20} strokeWidth={1.5} aria-hidden="true" />}
        onClick={reload}
        disabled={loading}
      >
        Refresh
      </Button>
      <Button
        icon={<Download size={20} strokeWidth={1.5} aria-hidden="true" />}
        onClick={handleExport}
        disabled={loading || !data || data.elections.length === 0}
      >
        Export CSV
      </Button>
    </>
  );

  const header = (
    <PageHeader
      title="Reports"
      description="Participation and turnout across elections, classes and sections."
      actions={actions}
    />
  );

  if (loading && !data) {
    return (
      <>
        {header}
        <Skeleton variant="card" rows={3} />
        <Skeleton rows={6} />
      </>
    );
  }

  if (error && !data) {
    return (
      <>
        {header}
        <Alert tone="error" title="Reports unavailable" onRetry={reload}>
          {error}
        </Alert>
      </>
    );
  }

  if (!data) return header;

  const { summary, classWise, sectionWise, elections } = data;
  const ballots = summary.totalBallotsCast ?? summary.totalVotes ?? 0;

  const kpis: { label: string; value: number; sub?: string }[] = [
    { label: "Total students", value: summary.totalStudents, sub: `${formatNumber(summary.approvedVoters)} approved voters` },
    {
      label: "Elections",
      value: summary.totalElections,
      sub: `${formatNumber(summary.activeElections)} active · ${formatNumber(summary.upcomingElections)} scheduled · ${formatNumber(summary.completedElections)} completed`,
    },
    { label: "Candidates", value: summary.totalCandidates },
    { label: "Voters participated", value: summary.totalVotersParticipated },
    { label: "Ballots cast", value: ballots },
    ...(summary.publishedElections !== undefined
      ? [{ label: "Results published", value: summary.publishedElections }]
      : []),
  ];

  return (
    <div className="vg-stack">
      {header}

      {error && (
        <Alert tone="error" title="Could not refresh reports" onRetry={reload}>
          {error}
        </Alert>
      )}

      <section aria-label="Summary" className="vg-grid">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="vg-card vg-kpi vg-col-4">
            <span className="vg-kpi-label">{kpi.label}</span>
            <span className="vg-kpi-value">{formatNumber(kpi.value)}</span>
            {kpi.sub && <span className="vg-kpi-sub">{kpi.sub}</span>}
          </div>
        ))}
      </section>

      <section className="vg-card" aria-labelledby="report-turnout">
        <div className="vg-card-head">
          <h2 id="report-turnout">Turnout by election</h2>
        </div>
        {elections.length === 0 ? (
          <EmptyState title="No elections yet" hint="Turnout figures appear once an election is created." />
        ) : (
          <div className="vg-table-wrap">
            <table className="vg-table">
              <thead>
                <tr>
                  <th scope="col">Election</th>
                  <th scope="col">Status</th>
                  <th scope="col" className="num">Eligible</th>
                  <th scope="col" className="num">Participated</th>
                  <th scope="col" className="num">Ballots</th>
                  <th scope="col" style={{ minWidth: 180 }}>Turnout</th>
                  <th scope="col">Results</th>
                </tr>
              </thead>
              <tbody>
                {elections.map((row, index) => {
                  const turnout = row.turnoutPercentage ?? 0;
                  return (
                    <tr key={row.id ?? row.electionId ?? index}>
                      <td>
                        {row.title}
                        {(row.targetClass || row.targetSection) && (
                          <span className="vg-cell-sub">
                            {[row.targetClass, row.targetSection].filter(Boolean).join(" · ")}
                          </span>
                        )}
                      </td>
                      <td>
                        {row.status ? (
                          <StatusBadge
                            election={{
                              status: row.status as Election["status"],
                              resultsPublished: Boolean(row.resultsPublished),
                            }}
                          />
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="num">{formatNumber(row.eligibleVoters)}</td>
                      <td className="num">{formatNumber(row.totalVotersParticipated)}</td>
                      <td className="num">{formatNumber(row.totalBallotsCast)}</td>
                      <td>
                        <div className="vg-stack" style={{ gap: 4 }}>
                          <span style={{ fontVariantNumeric: "tabular-nums" }}>{formatPercent(turnout)}</span>
                          <ProgressBar value={turnout} label={`Turnout for ${row.title}`} thin />
                        </div>
                      </td>
                      <td>
                        <StatusBadge
                          tone={row.resultsPublished ? "active" : "pending"}
                          label={row.resultsPublished ? "Published" : "Sealed"}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="vg-grid">
        <section className="vg-card vg-col-6" aria-labelledby="report-class">
          <div className="vg-card-head">
            <h2 id="report-class">Students by class</h2>
          </div>
          {classWise.length === 0 ? (
            <EmptyState title="No class data" hint="Add students to see class breakdowns." />
          ) : (
            <div className="vg-table-wrap">
              <table className="vg-table">
                <thead>
                  <tr>
                    <th scope="col">Class</th>
                    <th scope="col" className="num">Students</th>
                  </tr>
                </thead>
                <tbody>
                  {classWise.map((item) => (
                    <tr key={item.className}>
                      <td>{item.className}</td>
                      <td className="num">{formatNumber(item.totalStudents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="vg-card vg-col-6" aria-labelledby="report-section">
          <div className="vg-card-head">
            <h2 id="report-section">Students by section</h2>
          </div>
          {sectionWise.length === 0 ? (
            <EmptyState title="No section data" hint="Add students to see section breakdowns." />
          ) : (
            <div className="vg-table-wrap">
              <table className="vg-table">
                <thead>
                  <tr>
                    <th scope="col">Class</th>
                    <th scope="col">Section</th>
                    <th scope="col" className="num">Students</th>
                  </tr>
                </thead>
                <tbody>
                  {sectionWise.map((item) => (
                    <tr key={`${item.className}-${item.section}`}>
                      <td>{item.className}</td>
                      <td>{item.section || "—"}</td>
                      <td className="num">{formatNumber(item.totalStudents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default AdminReports;
