import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

import Alert from "../../components/ui/Alert";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import StatusBadge from "../../components/vms/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import api from "../../services/api";
import type { Election } from "../../types/api";
import { formatDateTime } from "../../utils/format";

interface ElectionDirectoryProps {
  target: "candidates" | "results";
}

/** Entry point for the "Candidates" and "Results" nav items: pick an election first. */
function ElectionDirectory({ target }: ElectionDirectoryProps) {
  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const response = await api.get<{ data: Election[] }>("/elections", { signal });
      return response.data.data;
    },
    [],
    "Couldn't load elections."
  );

  const isCandidates = target === "candidates";
  const elections = data ?? [];

  return (
    <div className="vg-stack">
      <PageHeader
        title={isCandidates ? "Candidates" : "Election Results"}
        description={
          isCandidates
            ? "Choose an election to read each candidate's manifesto before you vote."
            : "Results stay sealed until the Election Commission publishes them."
        }
      />

      {error && <Alert tone="error" title="Couldn't load elections" onRetry={reload}>{error}</Alert>}

      <section className="vg-card" aria-label="Elections">
        {loading && !data ? (
          <div className="vg-card-body">
            <Skeleton rows={4} />
          </div>
        ) : elections.length === 0 ? (
          <EmptyState title="No elections available" hint="Elections assigned to your class and section appear here." />
        ) : (
          <ul>
            {elections.map((election) => (
              <li key={election.id} style={{ borderBottom: "1px solid var(--border-default)" }}>
                <Link
                  to={`/voter/elections/${election.id}/${target}`}
                  className="vg-card-body vg-row vg-row--between"
                  style={{ color: "inherit", minHeight: 64 }}
                >
                  <div>
                    <div style={{ fontWeight: 600, color: "var(--text-primary)" }}>{election.title}</div>
                    <div className="num" style={{ fontSize: 12 }}>
                      {formatDateTime(election.startDate)} → {formatDateTime(election.endDate)}
                    </div>
                  </div>
                  <div className="vg-row">
                    <StatusBadge election={election} />
                    <ChevronRight size={20} strokeWidth={1.5} aria-hidden="true" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export default ElectionDirectory;
