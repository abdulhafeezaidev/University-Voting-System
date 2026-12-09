
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../services/api";
import Navbar from "../../components/layout/Navbar";

interface CandidateResult {
  candidateId: string;
  candidateName: string;
  manifesto: string | null;
  totalVotes: number;
  percentage: number;
}

interface ElectionResultsData {
  election: {
    id: string;
    title: string;
    status: string;
  };
  totalVotes: number;
  resultStatus: string;
  winners: CandidateResult[];
  candidates: CandidateResult[];
}

function ElectionResults() {
  const { electionId } = useParams<{ electionId: string }>();

  const [data, setData] = useState<ElectionResultsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadResults = async () => {
      if (!electionId) {
        setError("Election ID is missing.");
        setLoading(false);
        return;
      }

      try {
        const response = await api.get(
          `/results/election/${electionId}/published`
        );

        if (active && response.data.success) {
          setData(response.data.data);
        }
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Results are not available."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadResults();

    return () => {
      active = false;
    };
  }, [electionId]);

  const panelStyle = {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "22px"
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f4f7fb" }}>
      <Navbar />

      <main style={{ maxWidth: "950px", margin: "auto", padding: "28px 20px" }}>
        <Link to="/voter/elections" style={{ color: "#2563eb" }}>
          ← Available Elections
        </Link>

        <h1 style={{ color: "#142f52" }}>Election Results</h1>

        {loading && <p>Loading results...</p>}

        {error && (
          <div style={{ ...panelStyle, color: "#b91c1c" }}>
            {error}
          </div>
        )}

        {data && (
          <>
            <section style={{ ...panelStyle, marginBottom: "20px" }}>
              <h2 style={{ color: "#142f52", marginTop: 0 }}>
                {data.election.title}
              </h2>
              <p style={{ color: "#64748b" }}>
                Election status: {data.election.status}
              </p>
              <h3 style={{ color: "#059669" }}>
                Total Votes: {data.totalVotes}
              </h3>

              <div
                style={{
                  background: "#eff6ff",
                  borderRadius: "9px",
                  padding: "14px"
                }}
              >
                <strong style={{ color: "#1e40af" }}>
                  {data.resultStatus === "no_votes"
                    ? "No votes were recorded."
                    : data.resultStatus === "tie"
                      ? "The election ended in a tie."
                      : `Winner: ${data.winners[0]?.candidateName}`}
                </strong>

                {data.winners.length > 0 && (
                  <p style={{ color: "#1e40af", marginBottom: 0 }}>
                    {data.winners.map((winner) => winner.candidateName).join(", ")}
                    {" — "}
                    {data.winners[0].totalVotes} votes
                  </p>
                )}
              </div>
            </section>

            <section style={panelStyle}>
              <h2 style={{ color: "#142f52", marginTop: 0 }}>
                Candidate Results
              </h2>

              {data.candidates.length === 0 ? (
                <p>No candidates were registered for this election.</p>
              ) : (
                <div style={{ display: "grid", gap: "15px" }}>
                  {data.candidates.map((candidate) => (
                    <div
                      key={candidate.candidateId}
                      style={{
                        borderBottom: "1px solid #e2e8f0",
                        paddingBottom: "14px"
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "12px",
                          flexWrap: "wrap"
                        }}
                      >
                        <strong style={{ color: "#142f52" }}>
                          {candidate.candidateName}
                        </strong>
                        <strong>
                          {candidate.totalVotes} votes ({candidate.percentage}%)
                        </strong>
                      </div>

                      <div
                        style={{
                          height: "9px",
                          background: "#e2e8f0",
                          borderRadius: "10px",
                          marginTop: "10px",
                          overflow: "hidden"
                        }}
                      >
                        <div
                          style={{
                            width: `${candidate.percentage}%`,
                            height: "100%",
                            background: "#2563eb",
                            borderRadius: "10px"
                          }}
                        />
                      </div>

                      {candidate.manifesto && (
                        <p style={{ color: "#64748b", fontSize: "13px" }}>
                          {candidate.manifesto}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default ElectionResults;
