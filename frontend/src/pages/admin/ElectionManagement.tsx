
import { useEffect, useState } from "react";
import api from "../../services/api";

interface Election {
  id: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string;
  status: "draft" | "scheduled" | "active" | "completed";
  targetClass: string | null;
  targetSection: string | null;
  createdAt?: string;
}

interface ElectionForm {
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  targetClass: string;
  targetSection: string;
}

const emptyForm: ElectionForm = {
  title: "",
  description: "",
  startDate: "",
  endDate: "",
  targetClass: "",
  targetSection: "",
};

const toLocalDateTime = (date: string) => {
  const value = new Date(date);
  const offset = value.getTimezoneOffset() * 60000;

  return new Date(value.getTime() - offset)
    .toISOString()
    .slice(0, 16);
};

function ElectionManagement() {
  const [elections, setElections] = useState<Election[]>([]);
  const [form, setForm] = useState<ElectionForm>(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchElections = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/elections");
      setElections(response.data.data || []);
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to fetch elections."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchElections();
  }, []);

  const handleChange = (
    event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (new Date(form.endDate) <= new Date(form.startDate)) {
      setError("End date must be after start date.");
      return;
    }

    const electionData = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      startDate: new Date(form.startDate).toISOString(),
      endDate: new Date(form.endDate).toISOString(),
      targetClass: form.targetClass.trim() || null,
      targetSection: form.targetSection.trim() || null,
    };

    try {
      setSaving(true);

      if (editingId) {
        await api.patch(`/elections/${editingId}`, electionData);
        setMessage("Election updated successfully.");
      } else {
        await api.post("/elections", electionData);
        setMessage("Election created successfully.");
      }

      resetForm();
      await fetchElections();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        "Unable to save election."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (election: Election) => {
    setEditingId(election.id);

    setForm({
      title: election.title,
      description: election.description || "",
      startDate: toLocalDateTime(election.startDate),
      endDate: toLocalDateTime(election.endDate),
      targetClass: election.targetClass || "",
      targetSection: election.targetSection || "",
    });

    setError("");
    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this election?")) {
      return;
    }

    try {
      setError("");
      setMessage("");

      await api.delete(`/elections/${id}`);

      if (editingId === id) {
        resetForm();
      }

      setMessage("Election deleted successfully.");
      await fetchElections();
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to delete election."
      );
    }
  };

  const handleActivate = async (id: string) => {
    if (!window.confirm("Are you sure you want to activate this election?")) {
      return;
    }

    try {
      setError("");
      setMessage("");

      await api.patch(`/elections/${id}/activate`);

      setMessage("Election activated successfully.");
      await fetchElections();
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to activate election."
      );
    }
  };

  const getStatusClass = (status: Election["status"]) => {
    switch (status) {
      case "active":
        return "bg-success";
      case "completed":
        return "bg-secondary";
      case "scheduled":
        return "bg-info text-dark";
      default:
        return "bg-warning text-dark";
    }
  };

  const getAudience = (election: Election) => {
    if (!election.targetClass) {
      return "All Classes";
    }

    if (!election.targetSection) {
      return `${election.targetClass} - All Sections`;
    }

    return `${election.targetClass} - Section ${election.targetSection}`;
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
          onClick={() => window.history.back()}
        >
          Back to Dashboard
        </button>
      </nav>

      <div className="container py-5">
        <div className="mb-4">
          <h2 className="fw-bold">Election Management</h2>
          <p className="text-muted">
            Create and manage class-wise and section-wise university elections.
          </p>
        </div>

        {message && (
          <div className="alert alert-success alert-dismissible">
            {message}
            <button
              className="btn-close"
              onClick={() => setMessage("")}
            />
          </div>
        )}

        {error && (
          <div className="alert alert-danger alert-dismissible">
            {error}
            <button
              className="btn-close"
              onClick={() => setError("")}
            />
          </div>
        )}

        <div className="card border-0 shadow-sm mb-5">
          <div
            className="card-header text-white py-3"
            style={{ background: "#142f52" }}
          >
            <h5 className="mb-0">
              {editingId ? "Update Election" : "Create New Election"}
            </h5>
          </div>

          <div className="card-body p-4">
            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Election Title
                </label>
                <input
                  type="text"
                  name="title"
                  className="form-control"
                  placeholder="e.g. Student Council Election 2027"
                  value={form.title}
                  onChange={handleChange}
                  minLength={3}
                  maxLength={150}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label fw-semibold">
                  Description
                </label>
                <textarea
                  name="description"
                  className="form-control"
                  rows={3}
                  placeholder="Enter election details..."
                  value={form.description}
                  onChange={handleChange}
                  maxLength={2000}
                />
              </div>

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-semibold">
                    Target Class
                  </label>
                  <input
                    type="text"
                    name="targetClass"
                    className="form-control"
                    placeholder="e.g. BSCS-5"
                    value={form.targetClass}
                    onChange={handleChange}
                  />
                  <small className="text-muted">
                    Leave empty to target all classes.
                  </small>
                </div>

                <div className="col-md-6 mb-3">
                  <label className="form-label fw-semibold">
                    Target Section
                  </label>
                  <input
                    type="text"
                    name="targetSection"
                    className="form-control"
                    placeholder="e.g. A"
                    value={form.targetSection}
                    onChange={handleChange}
                  />
                  <small className="text-muted">
                    Leave empty to target all sections of the selected class.
                  </small>
                </div>
              </div>

              <div className="alert alert-info py-2">
                <strong>Election audience:</strong>{" "}
                {!form.targetClass.trim()
                  ? "All Classes"
                  : !form.targetSection.trim()
                  ? `${form.targetClass} - All Sections`
                  : `${form.targetClass} - Section ${form.targetSection}`}
              </div>

              <div className="row">
                <div className="col-md-6 mb-3">
                  <label className="form-label fw-semibold">
                    Start Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    name="startDate"
                    className="form-control"
                    value={form.startDate}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-6 mb-3">
                  <label className="form-label fw-semibold">
                    End Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    name="endDate"
                    className="form-control"
                    value={form.endDate}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="d-flex gap-2 mt-2">
                <button
                  type="submit"
                  className="btn btn-primary px-4"
                  disabled={saving}
                >
                  {saving
                    ? "Please wait..."
                    : editingId
                    ? "Update Election"
                    : "Create Election"}
                </button>

                {editingId && (
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={resetForm}
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>

        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
            <h5 className="mb-0">All Elections</h5>

            <button
              className="btn btn-outline-primary btn-sm"
              onClick={fetchElections}
              disabled={loading}
            >
              Refresh
            </button>
          </div>

          <div className="card-body p-0">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" />
                <p className="text-muted mt-2">Loading elections...</p>
              </div>
            ) : elections.length === 0 ? (
              <div className="text-center py-5">
                <h6>No elections found</h6>
                <p className="text-muted mb-0">
                  Create your first election using the form above.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th className="ps-3">Election</th>
                      <th>Target Audience</th>
                      <th>Start Date</th>
                      <th>End Date</th>
                      <th>Status</th>
                      <th className="text-center">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {elections.map((election) => (
                      <tr key={election.id}>
                        <td className="ps-3">
                          <div className="fw-semibold">{election.title}</div>
                          <small className="text-muted">
                            {election.description || "No description"}
                          </small>
                        </td>

                        <td>
                          <span className="badge bg-primary">
                            {getAudience(election)}
                          </span>
                        </td>

                        <td>
                          {new Date(election.startDate).toLocaleString()}
                        </td>

                        <td>
                          {new Date(election.endDate).toLocaleString()}
                        </td>

                        <td>
                          <span
                            className={`badge ${getStatusClass(election.status)}`}
                          >
                            {election.status.toUpperCase()}
                          </span>
                        </td>

                        <td>
                          <div className="d-flex justify-content-center gap-2 flex-wrap">
                            {election.status === "draft" && (
                              <>
                                <button
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => handleEdit(election)}
                                >
                                  Edit
                                </button>

                                <button
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handleDelete(election.id)}
                                >
                                  Delete
                                </button>
                              </>
                            )}

                            {(election.status === "draft" ||
                              election.status === "scheduled") && (
                              <button
                                className="btn btn-sm btn-success"
                                onClick={() => handleActivate(election.id)}
                              >
                                Activate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ElectionManagement;
