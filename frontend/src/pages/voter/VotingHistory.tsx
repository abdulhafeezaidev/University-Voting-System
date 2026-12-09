
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

interface VotingRecord {
  id: string;
  electionId: string;
  electionTitle: string;
  status: string;
  participatedAt: string;
}

function VotingHistory() {
  const navigate = useNavigate();

  const [records, setRecords] = useState<VotingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    const fetchHistory = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/votes/history");
        const data = response.data?.data;

        if (!Array.isArray(data)) {
          throw new Error("Invalid voting history received.");
        }

        if (mounted) {
          setRecords(data);
        }
      } catch (err: any) {
        if (mounted) {
          setError(
            err.response?.data?.message ||
            err.message ||
            "Unable to load voting history."
          );
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    fetchHistory();

    return () => {
      mounted = false;
    };
  }, []);

  const formatDate = (date: string) => {
    return new Date(date).toLocaleString();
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
          onClick={() => navigate("/dashboard")}
        >
          Dashboard
        </button>
      </nav>

      <main className="container py-5">
        <div className="mb-4">
          <h2 className="fw-bold">My Voting History</h2>
          <p className="text-muted">
            View your previously submitted election participation records.
          </p>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-md-6">
            <div className="card border-0 shadow-sm p-3">
              <p className="text-muted mb-1">Total Votes Submitted</p>
              <h3 className="fw-bold text-primary">
                {records.length}
              </h3>
            </div>
          </div>

          <div className="col-md-6">
            <div className="card border-0 shadow-sm p-3">
              <p className="text-muted mb-1">Participation Status</p>
              <h3 className="fw-bold text-success">
                {records.length > 0 ? "Participated" : "No Record"}
              </h3>
            </div>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger">{error}</div>
        )}

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
            <p className="mt-2">Loading voting history...</p>
          </div>
        ) : !error && records.length === 0 ? (
          <div className="card border-0 shadow-sm p-5 text-center">
            <h5>No Voting History</h5>
            <p className="text-muted">
              You have not submitted any votes yet.
            </p>

            <button
              className="btn btn-primary mx-auto"
              onClick={() => navigate("/voter/elections")}
            >
              Explore Elections
            </button>
          </div>
        ) : !error ? (
          <div className="card border-0 shadow-sm">
            <div className="card-body p-0">
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th className="p-3">#</th>
                      <th>Election</th>
                      <th>Participation Date</th>
                      <th>Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {records.map((record, index) => (
                      <tr key={record.id}>
                        <td className="p-3">{index + 1}</td>

                        <td className="fw-semibold">
                          {record.electionTitle}
                        </td>

                        <td>
                          {formatDate(record.participatedAt)}
                        </td>

                        <td>
                          <span className="badge bg-success">
                            {record.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}

        <div className="alert alert-info mt-4">
          <strong>Privacy:</strong> This page shows your participation
          records only. It does not reveal which candidate you selected.
        </div>
      </main>
    </div>
  );
}

export default VotingHistory;
