
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

interface Voter {
  id: string;
  fullName: string;
  email: string;
  role: "voter";
  isActive: boolean;
  createdAt: string;
}

function VoterManagement() {
  const navigate = useNavigate();

  const [voters, setVoters] = useState<Voter[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchVoters = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/users/voters");

      // Backend response: { success: true, data: [...] }
      const voterData = response.data?.data;

      if (!Array.isArray(voterData)) {
        throw new Error("Unexpected response received from server.");
      }

      setVoters(voterData);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to load voters."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVoters();
  }, []);

  const filteredVoters = useMemo(() => {
    const value = search.toLowerCase().trim();

    if (!value) return voters;

    return voters.filter(
      (voter) =>
        voter.fullName.toLowerCase().includes(value) ||
        voter.email.toLowerCase().includes(value)
    );
  }, [voters, search]);

  const handleStatusChange = async (voter: Voter) => {
    const newStatus = !voter.isActive;

    try {
      setUpdatingId(voter.id);
      setError("");
      setMessage("");

      await api.patch(`/users/${voter.id}/status`, {
        isActive: newStatus,
      });

      setVoters((currentVoters) =>
        currentVoters.map((item) =>
          item.id === voter.id
            ? { ...item, isActive: newStatus }
            : item
        )
      );

      setMessage(
        `${voter.fullName}'s account has been ${
          newStatus ? "activated" : "deactivated"
        }.`
      );
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        "Unable to update voter status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const activeCount = voters.filter((voter) => voter.isActive).length;
  const inactiveCount = voters.length - activeCount;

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
          Back to Dashboard
        </button>
      </nav>

      <main className="container py-5">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h2 className="fw-bold mb-1">Voter Management</h2>
            <p className="text-muted mb-0">
              View and manage registered voter accounts.
            </p>
          </div>

          <button
            className="btn btn-primary"
            onClick={fetchVoters}
            disabled={loading}
          >
            {loading ? "Loading..." : "Refresh List"}
          </button>
        </div>

        <div className="row g-3 mb-4">
          <div className="col-md-4">
            <div className="card border-0 shadow-sm p-3">
              <p className="text-muted mb-1">Total Voters</p>
              <h3 className="fw-bold mb-0">{voters.length}</h3>
            </div>
          </div>

          <div className="col-md-4">
            <div className="card border-0 shadow-sm p-3">
              <p className="text-muted mb-1">Active Voters</p>
              <h3 className="fw-bold text-success mb-0">
                {activeCount}
              </h3>
            </div>
          </div>

          <div className="col-md-4">
            <div className="card border-0 shadow-sm p-3">
              <p className="text-muted mb-1">Inactive Voters</p>
              <h3 className="fw-bold text-danger mb-0">
                {inactiveCount}
              </h3>
            </div>
          </div>
        </div>

        {message && (
          <div className="alert alert-success">{message}</div>
        )}

        {error && (
          <div className="alert alert-danger">{error}</div>
        )}

        <div className="card border-0 shadow-sm">
          <div className="card-body">
            <div className="row align-items-center mb-3">
              <div className="col-md-6">
                <h5 className="fw-bold mb-2 mb-md-0">
                  Registered Voters
                </h5>
              </div>

              <div className="col-md-6">
                <input
                  type="search"
                  className="form-control"
                  placeholder="Search by name or email..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
            </div>

            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" />
                <p className="text-muted mt-2 mb-0">
                  Loading voters...
                </p>
              </div>
            ) : filteredVoters.length === 0 ? (
              <div className="text-center py-5">
                <h6>No voters found</h6>
                <p className="text-muted mb-0">
                  Try another search or refresh the list.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle">
                  <thead className="table-light">
                    <tr>
                      <th>#</th>
                      <th>Full Name</th>
                      <th>Email</th>
                      <th>Registered On</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredVoters.map((voter, index) => (
                      <tr key={voter.id}>
                        <td>{index + 1}</td>
                        <td className="fw-semibold">
                          {voter.fullName}
                        </td>
                        <td>{voter.email}</td>
                        <td>
                          {voter.createdAt
                            ? new Date(voter.createdAt).toLocaleDateString()
                            : "N/A"}
                        </td>
                        <td>
                          <span
                            className={`badge ${
                              voter.isActive
                                ? "bg-success"
                                : "bg-danger"
                            }`}
                          >
                            {voter.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          <button
                            className={`btn btn-sm ${
                              voter.isActive
                                ? "btn-outline-danger"
                                : "btn-outline-success"
                            }`}
                            disabled={updatingId === voter.id}
                            onClick={() => handleStatusChange(voter)}
                          >
                            {updatingId === voter.id
                              ? "Updating..."
                              : voter.isActive
                                ? "Deactivate"
                                : "Activate"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default VoterManagement;
