
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

interface Election {
  id: string;
  title: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
  isActive?: boolean;
}

function AvailableElections() {
  const navigate = useNavigate();

  const [elections, setElections] = useState<Election[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchElections = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/elections");
        const data = response.data?.data;

        if (!Array.isArray(data)) {
          throw new Error("Invalid election data received.");
        }

        setElections(data);
      } catch (err: any) {
        setError(
          err.response?.data?.message ||
          err.message ||
          "Unable to load elections."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchElections();
  }, []);

  const activeElections = elections.filter(
    (election) =>
      election.status?.toLowerCase() === "active" ||
      election.isActive === true
  );

  const formatDate = (date?: string) => {
    if (!date) return "Not specified";

    return new Date(date).toLocaleDateString();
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
        <h2 className="fw-bold">Available Elections</h2>

        <p className="text-muted mb-4">
          Explore university elections and participate in voting.
        </p>

        <div className="row g-3 mb-4">
          <div className="col-md-6">
            <div className="card border-0 shadow-sm p-3">
              <p className="text-muted mb-1">Total Elections</p>
              <h3 className="fw-bold">{elections.length}</h3>
            </div>
          </div>

          <div className="col-md-6">
            <div className="card border-0 shadow-sm p-3">
              <p className="text-muted mb-1">Active Elections</p>
              <h3 className="fw-bold text-success">
                {activeElections.length}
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
            <p className="mt-2">Loading elections...</p>
          </div>
        ) : activeElections.length === 0 ? (
          <div className="card border-0 shadow-sm text-center p-5">
            <h5>No Active Elections</h5>
            <p className="text-muted mb-0">
              There are currently no active elections available.
            </p>
          </div>
        ) : (
          <div className="row g-4">
            {activeElections.map((election) => (
              <div className="col-md-6 col-lg-4" key={election.id}>
                <div className="card border-0 shadow-sm h-100">
                  <div className="card-body p-4 d-flex flex-column">
                    <span className="badge bg-success align-self-start mb-3">
                      Active
                    </span>

                    <h5 className="fw-bold">{election.title}</h5>

                    <p className="text-muted">
                      {election.description ||
                        "Participate in this university election."}
                    </p>

                    <div className="small mb-3">
                      <p>
                        <strong>Start Date:</strong>{" "}
                        {formatDate(election.startDate)}
                      </p>

                      <p className="mb-0">
                        <strong>End Date:</strong>{" "}
                        {formatDate(election.endDate)}
                      </p>
                    </div>

                    <button
                      className="btn btn-primary mt-auto"
                      onClick={() =>
                        navigate(
                          `/voter/elections/${election.id}/candidates`
                        )
                      }
                    >
                      View Candidates →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default AvailableElections;
