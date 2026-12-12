import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";

import Alert from "../../components/ui/Alert";
import Avatar from "../../components/ui/Avatar";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import { useAsync } from "../../hooks/useAsync";
import api from "../../services/api";
import type { Candidate } from "../../types/api";

function CandidateDetails() {
  const { electionId = "", candidateId = "" } = useParams();

  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const response = await api.get<{ data: Candidate }>(`/candidates/${candidateId}`, { signal });
      return response.data.data;
    },
    [candidateId],
    "Couldn't load this candidate."
  );

  return (
    <div className="vg-stack">
      <PageHeader
        title={data?.fullName ?? "Candidate profile"}
        actions={
          <Link to={`/voter/elections/${electionId}/candidates`} className="vg-btn vg-btn--secondary">
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            All candidates
          </Link>
        }
      />

      {error && <Alert tone="error" title="Couldn't load candidate" onRetry={reload}>{error}</Alert>}

      {loading && !data ? (
        <Skeleton variant="card" rows={2} />
      ) : (
        data && (
          <article className="vg-card">
            <div className="vg-card-head" style={{ justifyContent: "flex-start", gap: 16 }}>
              <Avatar name={data.fullName} imageUrl={data.imageUrl} size="lg" />
              <div>
                <h2 style={{ color: "var(--text-primary)", fontSize: 22 }}>{data.fullName}</h2>
                <p>Candidate for {data.position}</p>
              </div>
            </div>
            <div className="vg-card-body">
              <h3 style={{ marginBottom: 8 }}>Manifesto</h3>
              <p style={{ maxWidth: "70ch", whiteSpace: "pre-wrap" }}>
                {data.manifesto?.trim() || "This candidate has not published a manifesto."}
              </p>
            </div>
          </article>
        )
      )}
    </div>
  );
}

export default CandidateDetails;
