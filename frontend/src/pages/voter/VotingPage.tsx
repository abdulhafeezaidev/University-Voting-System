
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import api from "../../services/api";

interface Candidate {
  id: string;
  fullName: string;
  manifesto?: string | null;
  electionId: string;
}

interface VotingHistory {
  electionId: string;
}

interface NavigationState {
  candidateId?: string;
  candidateName?: string;
}

function VotingPage() {
  const { electionId } = useParams<{ electionId: string }>();

  const navigate = useNavigate();
  const location = useLocation();

  const navigationState =
    location.state as NavigationState | null;

  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState(
    navigationState?.candidateId || ""
  );

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [hasVoted, setHasVoted] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let mounted = true;

    const loadVotingData = async () => {
      if (!electionId) {
        setError("Invalid election.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const response = await api.get(
          `/candidates?electionId=${encodeURIComponent(electionId)}`
        );

        const data = response.data?.data;

        if (!Array.isArray(data)) {
          throw new Error("Invalid candidate data received.");
        }

        if (mounted) {
          setCandidates(
            data.filter(
              (candidate: Candidate) =>
                candidate.electionId === electionId
            )
          );
        }
      } catch (err: any) {
        if (mounted) {
          setError(
            err.response?.data?.message ||
            err.message ||
            "Unable to load candidates."
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }

      // Check voting history to update the page.
      // Backend remains responsible for enforcing voting security.
      try {
        const historyResponse = await api.get("/votes/history");
        const history = historyResponse.data?.data;

        if (mounted && Array.isArray(history)) {
          const alreadyVoted = history.some(
            (record: VotingHistory) =>
              record.electionId === electionId
          );

          if (alreadyVoted) {
            setHasVoted(true);
          }
        }
      } catch {
        // History check is supplementary.
        // The backend still prevents duplicate voting.
      }
    };

    loadVotingData();

    return () => {
      mounted = false;
    };
  }, [electionId]);

  const submitVote = async () => {
    if (!electionId || !selectedCandidate) {
      setError("Please select a candidate first.");
      return;
    }

    if (submitting || hasVoted || success) {
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to submit your vote? You cannot vote again in this election."
    );

    if (!confirmed) {
      return;
    }

    try {
      setSubmitting(true);
      setError("");
      setSuccess("");

      const response = await api.post("/votes", {
        electionId,
        candidateId: selectedCandidate
      });

      setSuccess(
        response.data?.message ||
        "Your vote has been submitted successfully."
      );

      setHasVoted(true);
    } catch (err: any) {
      const status = err.response?.status;

      const message =
        err.response?.data?.message ||
        "Unable to submit your vote. Please try again.";

      if (status === 409 || message.toLowerCase().includes("already voted")) {
        setHasVoted(true);
      }

      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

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
            navigate(
              `/voter/elections/${electionId}/candidates`
            )
          }
        >
          Back to Candidates
        </button>
      </nav>

      <main className="container py-5">
        <div className="row justify-content-center">
          <div className="col-lg-9">

            <div className="mb-4">
              <h2 className="fw-bold">Cast Your Vote</h2>

              <p className="text-muted">
                Select one candidate carefully before submitting
                your vote.
              </p>
            </div>

            {error && (
              <div className="alert alert-danger">
                {error}
              </div>
            )}

            {success && (
              <div className="alert alert-success">
                <h5 className="fw-bold">
                  Vote Submitted Successfully!
                </h5>

                <p className="mb-0">{success}</p>
              </div>
            )}

            {hasVoted && !success && (
              <div className="alert alert-warning">
                <h5 className="fw-bold">
                  Already Voted
                </h5>

                <p className="mb-0">
                  You have already submitted your vote
                  in this election.
                </p>
              </div>
            )}

            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" />
                <p className="mt-2">
                  Loading candidates...
                </p>
              </div>
            ) : candidates.length === 0 ? (
              <div className="card border-0 shadow-sm p-5 text-center">
                <h5>No Candidates Available</h5>

                <p className="text-muted mb-0">
                  No candidates have been added to this election.
                </p>
              </div>
            ) : (
              <>
                <div className="card border-0 shadow-sm mb-4">
                  <div className="card-body p-4">
                    <h5 className="fw-bold mb-3">
                      Select Your Candidate
                    </h5>

                    {candidates.map((candidate, index) => (
                      <label
                        key={candidate.id}
                        className="d-flex align-items-start gap-3 border rounded p-3 mb-3"
                        style={{
                          cursor: hasVoted ? "not-allowed" : "pointer",
                          background:
                            selectedCandidate === candidate.id
                              ? "#eef4ff"
                              : "white",
                          borderColor:
                            selectedCandidate === candidate.id
                              ? "#0d6efd"
                              : "#dee2e6"
                        }}
                      >
                        <input
                          type="radio"
                          name="candidate"
                          className="form-check-input mt-1"
                          value={candidate.id}
                          checked={
                            selectedCandidate === candidate.id
                          }
                          disabled={hasVoted || submitting}
                          onChange={() =>
                            setSelectedCandidate(candidate.id)
                          }
                        />

                        <div className="flex-grow-1">
                          <h6 className="fw-bold mb-1">
                            {candidate.fullName}
                          </h6>

                          <p className="text-muted small mb-0">
                            Candidate #{index + 1}
                          </p>

                          <p className="mt-2 mb-0">
                            {candidate.manifesto ||
                              "No manifesto available."}
                          </p>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="alert alert-info">
                  <strong>Important:</strong> You can vote only
                  once in this election. Your ballot is stored
                  separately from your voting participation record.
                </div>

                <div className="d-grid gap-2">
                  <button
                    className="btn btn-primary btn-lg"
                    onClick={submitVote}
                    disabled={
                      !selectedCandidate ||
                      submitting ||
                      hasVoted ||
                      Boolean(success)
                    }
                  >
                    {submitting
                      ? "Submitting Vote..."
                      : hasVoted
                      ? "Already Voted"
                      : "Confirm and Submit Vote"}
                  </button>

                  <button
                    className="btn btn-outline-secondary"
                    onClick={() =>
                      navigate("/voter/history")
                    }
                  >
                    View Voting History
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default VotingPage;
