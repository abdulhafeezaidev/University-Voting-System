
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";

import type { RootState, AppDispatch } from "../../app/store";
import { fetchCandidates } from "../../features/candidates/candidateSlice";

const API_ORIGIN = "http://localhost:5000";

function CandidateDetails() {
  const { electionId, candidateId } = useParams<{
    electionId: string;
    candidateId: string;
  }>();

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

  const candidate = candidates.find(
    (item) =>
      item.id === candidateId &&
      item.electionId === electionId
  );

  const imagePath = candidate
    ? (candidate as typeof candidate & {
        imageUrl?: string | null;
      }).imageUrl
    : null;

  const imageUrl = imagePath
    ? imagePath.startsWith("http")
      ? imagePath
      : `${API_ORIGIN}${imagePath.startsWith("/") ? "" : "/"}${imagePath}`
    : null;

  return (
    <div className="min-vh-100 bg-light">
      <nav
        className="navbar navbar-dark px-4 py-3"
        style={{ background: "#142f52" }}
      >
        <span className="navbar-brand fw-bold">
          University Voting System
        </span>

        <button
          className="btn btn-outline-light"
          onClick={() =>
            navigate(`/voter/elections/${electionId}/candidates`)
          }
        >
          Back to Candidates
        </button>
      </nav>

      <main className="container py-5">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
            <p className="mt-2">Loading candidate details...</p>
          </div>
        ) : error ? (
          <div className="alert alert-danger">{error}</div>
        ) : !candidate ? (
          <div className="alert alert-warning">
            Candidate not found.
          </div>
        ) : (
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="card border-0 shadow-sm overflow-hidden">
                <div
                  className="text-center py-5 px-3"
                  style={{
                    background: "#142f52",
                    color: "white"
                  }}
                >
                  {imageUrl ? (
                    <img
                      src={imageUrl}
                      alt={candidate.fullName}
                      className="rounded-circle border border-4 border-white shadow mb-3"
                      style={{
                        width: 180,
                        height: 180,
                        objectFit: "cover"
                      }}
                    />
                  ) : (
                    <div
                      className="rounded-circle mx-auto mb-3 d-flex align-items-center justify-content-center"
                      style={{
                        height: 180,
                        width: 180,
                        background: "white",
                        color: "#142f52",
                        fontSize: 65,
                        fontWeight: "bold"
                      }}
                    >
                      {candidate.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}

                  <h2 className="fw-bold">
                    {candidate.fullName}
                  </h2>

                  <p className="mb-0">
                    University Election Candidate
                  </p>
                </div>

                <div className="card-body p-4 p-md-5">
                  <h5 className="fw-bold mb-3">
                    Candidate Manifesto
                  </h5>

                  <p className="text-muted">
                    {candidate.manifesto ||
                      "No manifesto has been provided."}
                  </p>

                  <hr />

                  <div className="d-flex flex-wrap gap-2">
                    <button
                      className="btn btn-outline-secondary"
                      onClick={() =>
                        navigate(
                          `/voter/elections/${electionId}/candidates`
                        )
                      }
                    >
                      Back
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
                      Select This Candidate
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default CandidateDetails;
