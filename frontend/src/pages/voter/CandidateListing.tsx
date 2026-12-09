
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";

import type { RootState, AppDispatch } from "../../app/store";
import { fetchCandidates } from "../../features/candidates/candidateSlice";

const API_ORIGIN = "http://localhost:5000";

const getCandidateImage = (candidate: unknown): string | null => {
  const item = candidate as { imageUrl?: string | null };

  if (!item.imageUrl) return null;

  return item.imageUrl.startsWith("http")
    ? item.imageUrl
    : `${API_ORIGIN}${item.imageUrl.startsWith("/") ? "" : "/"}${item.imageUrl}`;
};

function CandidateListing() {
  const { electionId } = useParams<{ electionId: string }>();

  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  const { candidates, loading, error } = useSelector(
    (state: RootState) => state.candidates
  );

  useEffect(() => {
    if (electionId) {
      dispatch(fetchCandidates(electionId));
    }
  }, [dispatch, electionId]);

  const electionCandidates = candidates.filter(
    (candidate) => candidate.electionId === electionId
  );

  return (
    <div className="min-vh-100 bg-light">
      <nav
        className="navbar navbar-dark px-3 px-md-4 py-3"
        style={{ background: "#142f52" }}
      >
        <span className="navbar-brand fw-bold">
          University Voting System
        </span>

        <button
          className="btn btn-outline-light btn-sm"
          onClick={() => navigate("/voter/elections")}
        >
          Back to Elections
        </button>
      </nav>

      <main className="container py-4 py-md-5">
        <div className="mb-4">
          <h2 className="fw-bold">Election Candidates</h2>
          <p className="text-muted">
            Review candidate profiles and manifestos before voting.
          </p>
        </div>

        {loading && (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
            <p className="mt-2">Loading candidates...</p>
          </div>
        )}

        {error && (
          <div className="alert alert-danger">{error}</div>
        )}

        {!loading && !error && electionCandidates.length === 0 && (
          <div className="card border-0 shadow-sm p-5 text-center">
            <h5>No Candidates Available</h5>
            <p className="text-muted mb-0">
              No candidates have been added to this election yet.
            </p>
          </div>
        )}

        {!loading && !error && electionCandidates.length > 0 && (
          <>
            <div className="row g-4">
              {electionCandidates.map((candidate, index) => {
                const imageUrl = getCandidateImage(candidate);

                return (
                  <div
                    className="col-12 col-md-6 col-lg-4"
                    key={candidate.id}
                  >
                    <div className="card border-0 shadow-sm h-100 overflow-hidden">
                      <div
                        className="text-center pt-4 pb-3"
                        style={{ background: "#eaf0f8" }}
                      >
                        {imageUrl ? (
                          <img
                            src={imageUrl}
                            alt={candidate.fullName}
                            className="rounded-circle border border-3 border-white shadow-sm"
                            style={{
                              width: 145,
                              height: 145,
                              objectFit: "cover"
                            }}
                          />
                        ) : (
                          <div
                            className="rounded-circle mx-auto d-flex align-items-center justify-content-center border border-3 border-white shadow-sm"
                            style={{
                              width: 145,
                              height: 145,
                              background: "#142f52",
                              color: "white",
                              fontSize: 48,
                              fontWeight: "bold"
                            }}
                          >
                            {candidate.fullName.charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div className="card-body p-4 d-flex flex-column">
                        <span className="text-muted small mb-2">
                          Candidate #{index + 1}
                        </span>

                        <h5 className="fw-bold">
                          {candidate.fullName}
                        </h5>

                        <p className="text-muted flex-grow-1">
                          {candidate.manifesto
                            ? candidate.manifesto.length > 140
                              ? `${candidate.manifesto.slice(0, 140)}...`
                              : candidate.manifesto
                            : "No manifesto available."}
                        </p>

                        <div className="d-grid gap-2 mt-3">
                          <button
                            className="btn btn-outline-primary"
                            onClick={() =>
                              navigate(
                                `/voter/elections/${electionId}/candidates/${candidate.id}`
                              )
                            }
                          >
                            View Candidate Details
                          </button>

                          <button
                            className="btn btn-primary"
                            onClick={() =>
                              navigate(
                                `/voter/elections/${electionId}/vote`,
                                {
                                  state: {
                                    candidateId: candidate.id,
                                    candidateName: candidate.fullName
                                  }
                                }
                              )
                            }
                          >
                            Vote in This Election
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="alert alert-info mt-4">
              <strong>Important:</strong> You can cast only one vote
              per election. Review your selection carefully.
            </div>
          </>
        )}
      </main>
    </div>
  );
}

export default CandidateListing;
