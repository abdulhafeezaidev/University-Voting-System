
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../services/api";
import Navbar from "../../components/layout/Navbar";

interface CandidateResult {
  candidateId: string;
  candidateName: string;
  totalVotes: number;
  percentage: number;
}

interface ElectionResult {
  election: {
    id: string;
    title: string;
    status: string;
    targetClass: string | null;
    targetSection: string | null;
  };
  totalCandidates: number;
  totalVotes: number;
  resultStatus: string;
  winners: CandidateResult[];
  candidates: CandidateResult[];
}

function AdminResults() {
  const [results, setResults] = useState<ElectionResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadResults = async () => {
      try {
        const response = await api.get("/results");

        if (active && response.data.success) {
          setResults(response.data.data);
        }
      } catch (err: unknown) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load election results."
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
  }, []);

  const panelStyle = {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "12px",
    padding: "20px",
    marginBottom: "20px"
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f4f7fb" }}>
      <Navbar />

      <main style={{ maxWidth: "1150px", margin: "auto", padding: "28px 20px" }}>
        <div style={{ marginBottom: "24px" }}>
          <Link to="/dashboard" style={{ color: "#2563eb" }}>
            ← Dashboard
          </Link>
          <h1 style={{ color: "#142f52", marginBottom: "6px" }}>
            Election Results
          </h1>
          <p style={{ color: "#64748b" }}>
            Review candidate votes and election outcomes.
          </p>
        </div>

        {loading && <p>Loading election results...</p>}

        {error && (
          <div style={{ ...panelStyle, color: "#b91c1c" }}>
            {error}
          </div>
        )}

        {!loading && !error && results.length === 0 && (
          <div style={panelStyle}>No elections found.</div>
        )}

        {results.map((item) => (
          <section key={item.election.id} style={panelStyle}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "12px"
              }}
            >
              <div>
                <h2 style={{ color: "#142f52", margin: "0 0 8px" }}>
                  {item.election.title}
                </h2>
                <p style={{ color: "#64748b", margin: 0 }}>
                  {item.election.targetClass || "All Classes"}
                  {item.election.targetSection
                    ? ` / Section ${item.election.targetSection}`
                    : ""}
                </p>
              </div>

              <span
                style={{
                  background:
                    item.election.status === "completed"
                      ? "#dcfce7"
                      : "#e2e8f0",
                  color:
                    item.election.status === "completed"
                      ? "#166534"
                      : "#334155",
                  padding: "7px 12px",
                  borderRadius: "18px",
                  height: "fit-content",
                  textTransform: "capitalize"
                }}
              >
                {item.election.status}
              </span>
            </div>

            <div
              style={{
                display: "flex",
                gap: "25px",
                flexWrap: "wrap",
                margin: "18px 0"
              }}
            >
              <strong>Total Votes: {item.totalVotes}</strong>
              <strong>Total Candidates: {item.totalCandidates}</strong>
            </div>

            {item.election.status === "completed" && (
              <div
                style={{
                  background: "#eff6ff",
                  borderRadius: "9px",
                  padding: "13px",
                  marginBottom: "15px"
                }}
              >
                <strong style={{ color: "#1e40af" }}>
                  {item.resultStatus === "no_votes"
                    ? "No votes were cast"
                    : item.resultStatus === "tie"
                      ? "Election result: Tie"
                      : `Winner: ${item.winners[0]?.candidateName}`}
                </strong>
                {item.winners.length > 0 && (
                  <p style={{ margin: "5px 0 0", color: "#1e40af" }}>
                    {item.winners.map((winner) => winner.candidateName).join(", ")}
                    {" — "}
                    {item.winners[0].totalVotes} votes
                  </p>
                )}
              </div>
            )}

            {item.candidates.length === 0 ? (
              <p style={{ color: "#64748b" }}>No candidates in this election.</p>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    minWidth: "450px"
                  }}
                >
                  <thead>
                    <tr style={{ background: "#f1f5f9", textAlign: "left" }}>
                      <th style={{ padding: "12px" }}>Candidate</th>
                      <th style={{ padding: "12px" }}>Votes</th>
                      <th style={{ padding: "12px" }}>Percentage</th>
                    </tr>
                  </thead>
                  <tbody>
                    {item.candidates.map((candidate) => (
                      <tr key={candidate.candidateId}>
                        <td style={{ padding: "12px", borderBottom: "1px solid #e2e8f0" }}>
                          {candidate.candidateName}
                        </td>
                        <td style={{ padding: "12px", borderBottom: "1px solid #e2e8f0" }}>
                          {candidate.totalVotes}
                        </td>
                        <td style={{ padding: "12px", borderBottom: "1px solid #e2e8f0" }}>
                          {candidate.percentage}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {item.election.status !== "completed" && (
              <p style={{ color: "#64748b", fontSize: "13px", marginBottom: 0 }}>
                This election is not completed. Results are visible to admins only.
              </p>
            )}
          </section>
        ))}
      </main>
    </div>
  );
}

export default AdminResults;
