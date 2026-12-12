import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import Alert from "../../components/ui/Alert";
import Avatar from "../../components/ui/Avatar";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import StatusBadge from "../../components/vms/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import api from "../../services/api";
import { POSITIONS, type Candidate, type Election } from "../../types/api";

function CandidateListing() {
  const { electionId = "" } = useParams();

  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const [election, candidates] = await Promise.all([
        api.get<{ data: Election }>(`/elections/${electionId}`, { signal }),
        api.get<{ data: Candidate[] }>(`/candidates/election/${electionId}`, { signal }),
      ]);
      return { election: election.data.data, candidates: candidates.data.data };
    },
    [electionId],
    "Couldn't load the candidates for this election."
  );

  const election = data?.election;
  const candidates = data?.candidates ?? [];

  return (
    <div className="vg-stack">
      <PageHeader
        title={election ? `Candidates — ${election.title}` : "Candidates"}
        description="Read each manifesto carefully. You will confirm one candidate per position on the ballot."
        actions={
          <>
            <Link to="/voter/elections" className="vg-btn vg-btn--secondary">
              <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
              Elections
            </Link>
            {election?.status === "active" && (
              <Link to={`/voter/elections/${election.id}/vote`} className="vg-btn">
                Go to ballot
              </Link>
            )}
          </>
        }
      />

      {election && <StatusBadge election={election} />}
      {error && <Alert tone="error" title="Couldn't load candidates" onRetry={reload}>{error}</Alert>}

      {loading && !data ? (
        <Skeleton variant="card" rows={3} />
      ) : candidates.length === 0 && !error ? (
        <div className="vg-card">
          <EmptyState title="No candidates yet" hint="Candidates will appear here once the election office adds them." />
        </div>
      ) : (
        POSITIONS.map((position) => {
          const list = candidates.filter((candidate) => candidate.position === position);
          if (list.length === 0) return null;
          return (
            <section key={position} aria-labelledby={`pos-${position}`}>
              <h2 id={`pos-${position}`} style={{ marginBottom: 16 }}>
                {position}
              </h2>
              <div className="vg-grid">
                {list.map((candidate) => (
                  <Link
                    key={candidate.id}
                    to={`/voter/elections/${electionId}/candidates/${candidate.id}`}
                    className="vg-candidate vg-col-4"
                    style={{ color: "inherit" }}
                  >
                    <div className="vg-candidate-top">
                      <Avatar name={candidate.fullName} imageUrl={candidate.imageUrl} />
                      <div>
                        <div className="vg-candidate-name">{candidate.fullName}</div>
                        <div className="vg-candidate-sub">{candidate.position}</div>
                      </div>
                    </div>
                    <p className="vg-candidate-manifesto">
                      {candidate.manifesto?.trim() || "No manifesto published."}
                    </p>
                    <span style={{ color: "var(--action)", fontWeight: 600 }}>View profile</span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}

export default CandidateListing;
