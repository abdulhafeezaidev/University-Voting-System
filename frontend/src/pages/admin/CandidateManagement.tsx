
import { useEffect, useRef, useState } from "react";
import api from "../../services/api";

interface Election {
  id: string;
  title: string;
  status: "draft" | "scheduled" | "active" | "completed";
}

interface Candidate {
  id: string;
  fullName: string;
  manifesto: string | null;
  electionId: string;
  imageUrl?: string | null;
}

const API_ORIGIN = "http://localhost:5000";
const MAX_IMAGE_SIZE = 2 * 1024 * 1024;

const getImageUrl = (url?: string | null) => {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  return `${API_ORIGIN}${url.startsWith("/") ? "" : "/"}${url}`;
};

function CandidateManagement() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [elections, setElections] = useState<Election[]>([]);
  const [candidates, setCandidates] = useState<Candidate[]>([]);

  const [selectedElection, setSelectedElection] = useState("");
  const [fullName, setFullName] = useState("");
  const [manifesto, setManifesto] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const selectedElectionData = elections.find(
    (election) => election.id === selectedElection
  );

  const canManage = selectedElectionData?.status === "draft";

  useEffect(() => {
    if (!selectedImage) {
      setImagePreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(selectedImage);
    setImagePreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [selectedImage]);

  const fetchElections = async () => {
    try {
      const response = await api.get("/elections");
      const data: Election[] = response.data.data || [];

      setElections(data);

      if (data.length > 0) {
        setSelectedElection((current) =>
          data.some((item) => item.id === current)
            ? current
            : data[0].id
        );
      } else {
        setSelectedElection("");
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to fetch elections."
      );
    }
  };

  const fetchCandidates = async (electionId: string) => {
    if (!electionId) {
      setCandidates([]);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        `/candidates/election/${electionId}`
      );

      setCandidates(response.data.data || []);
    } catch (err: any) {
      setCandidates([]);
      setError(
        err.response?.data?.message || "Unable to fetch candidates."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchElections();
  }, []);

  useEffect(() => {
    fetchCandidates(selectedElection);
    resetForm();
  }, [selectedElection]);

  const handleImageChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setMessage("");

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, JPEG, PNG and WebP images are allowed.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError("Image size must not exceed 2 MB.");
      event.target.value = "";
      return;
    }

    setSelectedImage(file);
  };

  const uploadCandidateImage = async (candidateId: string) => {
    if (!selectedImage) return;

    const formData = new FormData();
    formData.append("image", selectedImage);

    await api.patch(
      `/candidates/${candidateId}/image`,
      formData,
      {
        headers: {
          "Content-Type": "multipart/form-data"
        }
      }
    );
  };

  const handleSubmit = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!selectedElection) {
      setError("Please select an election.");
      return;
    }

    if (fullName.trim().length < 3) {
      setError("Candidate name must contain at least 3 characters.");
      return;
    }

    if (!canManage) {
      setError("Only draft elections can be modified.");
      return;
    }

    try {
      setSaving(true);

      const candidateData = {
        fullName: fullName.trim(),
        manifesto: manifesto.trim()
      };

      let candidateId = editingId;

      if (editingId) {
        await api.patch(
          `/candidates/${editingId}`,
          candidateData
        );
      } else {
        const response = await api.post(
          `/candidates/election/${selectedElection}`,
          candidateData
        );

        candidateId = response.data.data.id;
      }

      if (selectedImage && candidateId) {
        await uploadCandidateImage(candidateId);
      }

      setMessage(
        editingId
          ? "Candidate updated successfully."
          : "Candidate added successfully."
      );

      resetForm();
      await fetchCandidates(selectedElection);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        "Unable to save candidate. Please try again."
      );

      // A candidate may already have been saved before image upload failed.
      if (selectedElection) {
        await fetchCandidates(selectedElection);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (candidate: Candidate) => {
    setEditingId(candidate.id);
    setFullName(candidate.fullName);
    setManifesto(candidate.manifesto || "");

    setSelectedImage(null);
    setError("");
    setMessage("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  const handleDelete = async (candidateId: string) => {
    if (
      !window.confirm(
        "Are you sure you want to delete this candidate?"
      )
    ) {
      return;
    }

    try {
      setError("");
      setMessage("");

      await api.delete(`/candidates/${candidateId}`);

      setMessage("Candidate deleted successfully.");

      if (editingId === candidateId) {
        resetForm();
      }

      await fetchCandidates(selectedElection);
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to delete candidate."
      );
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFullName("");
    setManifesto("");
    setSelectedImage(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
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
          onClick={() => window.history.back()}
        >
          Back to Dashboard
        </button>
      </nav>

      <main className="container py-5">
        <div className="mb-4">
          <h2 className="fw-bold">Candidate Management</h2>
          <p className="text-muted">
            Manage election candidates, profiles and photographs.
          </p>
        </div>

        {message && (
          <div className="alert alert-success">
            {message}
            <button
              className="btn-close float-end"
              onClick={() => setMessage("")}
            />
          </div>
        )}

        {error && (
          <div className="alert alert-danger">
            {error}
            <button
              className="btn-close float-end"
              onClick={() => setError("")}
            />
          </div>
        )}

        <div className="card border-0 shadow-sm mb-4">
          <div className="card-body p-4">
            <label className="form-label fw-semibold">
              Select Election
            </label>

            <select
              className="form-select"
              value={selectedElection}
              onChange={(event) =>
                setSelectedElection(event.target.value)
              }
            >
              <option value="">Select an election</option>

              {elections.map((election) => (
                <option key={election.id} value={election.id}>
                  {election.title} ({election.status})
                </option>
              ))}
            </select>

            {selectedElectionData && (
              <p className="text-muted small mt-2 mb-0">
                Election status:{" "}
                <strong>
                  {selectedElectionData.status.toUpperCase()}
                </strong>
              </p>
            )}
          </div>
        </div>

        {selectedElection && (
          <div className="card border-0 shadow-sm mb-5">
            <div
              className="card-header text-white py-3"
              style={{ background: "#142f52" }}
            >
              <h5 className="mb-0">
                {editingId ? "Update Candidate" : "Add New Candidate"}
              </h5>
            </div>

            <div className="card-body p-4">
              {!canManage ? (
                <div className="alert alert-info mb-0">
                  Candidates can only be added, updated or deleted
                  while the election is in draft status.
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Candidate Full Name
                    </label>

                    <input
                      type="text"
                      className="form-control"
                      placeholder="Enter candidate name"
                      value={fullName}
                      onChange={(event) =>
                        setFullName(event.target.value)
                      }
                      minLength={3}
                      maxLength={100}
                      required
                    />
                  </div>

                  <div className="mb-4">
                    <label className="form-label fw-semibold">
                      Candidate Profile Picture
                    </label>

                    <div className="border rounded-3 p-3">
                      <div className="d-flex flex-column flex-sm-row align-items-center gap-3">
                        {imagePreview ? (
                          <img
                            src={imagePreview}
                            alt="Selected candidate"
                            className="rounded-circle border"
                            style={{
                              width: 125,
                              height: 125,
                              objectFit: "cover"
                            }}
                          />
                        ) : editingId &&
                          candidates.find((item) => item.id === editingId)
                            ?.imageUrl ? (
                          <img
                            src={getImageUrl(
                              candidates.find(
                                (item) => item.id === editingId
                              )?.imageUrl
                            )}
                            alt="Current candidate"
                            className="rounded-circle border"
                            style={{
                              width: 125,
                              height: 125,
                              objectFit: "cover"
                            }}
                          />
                        ) : (
                          <div
                            className="rounded-circle d-flex align-items-center justify-content-center"
                            style={{
                              width: 125,
                              height: 125,
                              background: "#e7eef8",
                              color: "#142f52",
                              fontSize: 38
                            }}
                          >
                            <i className="bi bi-person" />
                          </div>
                        )}

                        <div className="flex-grow-1">
                          <input
                            ref={fileInputRef}
                            type="file"
                            className="form-control"
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            onChange={handleImageChange}
                          />

                          <p className="text-muted small mt-2 mb-0">
                            JPG, JPEG, PNG or WebP. Maximum size 2 MB.
                          </p>

                          {selectedImage && (
                            <p className="text-success small mt-2 mb-0">
                              Selected: {selectedImage.name}
                            </p>
                          )}

                          {editingId &&
                            candidates.find((item) => item.id === editingId)
                              ?.imageUrl && (
                              <p className="text-muted small mt-1 mb-0">
                                Choose another image to replace the existing one.
                              </p>
                            )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">
                      Candidate Manifesto
                    </label>

                    <textarea
                      className="form-control"
                      rows={4}
                      placeholder="Enter candidate manifesto..."
                      value={manifesto}
                      onChange={(event) =>
                        setManifesto(event.target.value)
                      }
                      maxLength={2000}
                    />
                  </div>

                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="btn btn-primary px-4"
                      disabled={saving}
                    >
                      {saving
                        ? "Saving..."
                        : editingId
                        ? "Update Candidate"
                        : "Add Candidate"}
                    </button>

                    {editingId && (
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={resetForm}
                        disabled={saving}
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        <div className="card border-0 shadow-sm">
          <div className="card-header bg-white py-3 d-flex justify-content-between align-items-center">
            <h5 className="mb-0">Election Candidates</h5>

            <button
              className="btn btn-outline-primary btn-sm"
              onClick={() => fetchCandidates(selectedElection)}
              disabled={loading || !selectedElection}
            >
              Refresh
            </button>
          </div>

          <div className="card-body p-0">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" />
                <p className="text-muted mt-2">
                  Loading candidates...
                </p>
              </div>
            ) : candidates.length === 0 ? (
              <div className="text-center py-5">
                <h6>No candidates found</h6>
                <p className="text-muted mb-0">
                  Add the first candidate for this election.
                </p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th className="ps-3">Photo</th>
                      <th>Candidate Name</th>
                      <th>Manifesto</th>
                      <th className="text-center">Actions</th>
                    </tr>
                  </thead>

                  <tbody>
                    {candidates.map((candidate) => (
                      <tr key={candidate.id}>
                        <td className="ps-3">
                          {candidate.imageUrl ? (
                            <img
                              src={getImageUrl(candidate.imageUrl)}
                              alt={candidate.fullName}
                              className="rounded-circle border"
                              style={{
                                width: 55,
                                height: 55,
                                objectFit: "cover"
                              }}
                            />
                          ) : (
                            <div
                              className="rounded-circle d-flex align-items-center justify-content-center"
                              style={{
                                width: 55,
                                height: 55,
                                background: "#e7eef8",
                                color: "#142f52",
                                fontWeight: "bold"
                              }}
                            >
                              {candidate.fullName.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </td>

                        <td className="fw-semibold">
                          {candidate.fullName}
                        </td>

                        <td style={{ minWidth: 220 }}>
                          {candidate.manifesto ||
                            "No manifesto provided"}
                        </td>

                        <td>
                          <div className="d-flex justify-content-center gap-2">
                            {canManage ? (
                              <>
                                <button
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => handleEdit(candidate)}
                                >
                                  Edit
                                </button>

                                <button
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() =>
                                    handleDelete(candidate.id)
                                  }
                                >
                                  Delete
                                </button>
                              </>
                            ) : (
                              <span className="text-muted small">
                                View only
                              </span>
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
      </main>
    </div>
  );
}

export default CandidateManagement;
