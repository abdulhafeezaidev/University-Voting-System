
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

type NotificationType =
  | "announcement"
  | "election"
  | "reminder"
  | "important";

function AnnouncementManagement() {
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [type, setType] = useState<NotificationType>("announcement");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSuccess("");
    setError("");

    const cleanTitle = title.trim();
    const cleanMessage = message.trim();

    if (!cleanTitle || !cleanMessage) {
      setError("Please enter both announcement title and message.");
      return;
    }

    if (cleanTitle.length > 150) {
      setError("Title cannot exceed 150 characters.");
      return;
    }

    if (cleanMessage.length > 5000) {
      setError("Message cannot exceed 5000 characters.");
      return;
    }

    try {
      setLoading(true);

      const response = await api.post("/notifications/broadcast", {
        title: cleanTitle,
        message: cleanMessage,
        type,
      });

      setSuccess(
        response.data?.message ||
          "Announcement sent successfully to active students."
      );

      setTitle("");
      setMessage("");
      setType("announcement");
    } catch (err: unknown) {
      const errorMessage =
        typeof err === "object" &&
        err !== null &&
        "response" in err &&
        typeof err.response === "object" &&
        err.response !== null &&
        "data" in err.response &&
        typeof err.response.data === "object" &&
        err.response.data !== null &&
        "message" in err.response.data
          ? String(err.response.data.message)
          : "Unable to send announcement. Please try again.";

      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 bg-light">
      <nav
        className="navbar navbar-dark px-3 px-md-5 py-3 shadow-sm"
        style={{ backgroundColor: "#142f52" }}
      >
        <span className="navbar-brand fw-bold mb-0">
          🎓 University Voting System
        </span>

        <button
          className="btn btn-outline-light btn-sm"
          onClick={() => navigate("/dashboard")}
        >
          Back to Dashboard
        </button>
      </nav>

      <main className="container py-4 py-md-5">
        <div className="mb-4">
          <p className="text-primary fw-semibold mb-1">
            ADMINISTRATION
          </p>
          <h2 className="fw-bold">Announcements Management</h2>
          <p className="text-muted">
            Send important university updates and election announcements
            to active students.
          </p>
        </div>

        <div className="row g-4">
          <div className="col-lg-8">
            <div className="card border-0 shadow-sm rounded-4">
              <div className="card-body p-4 p-md-5">
                <h5 className="fw-bold mb-4">
                  Create New Announcement
                </h5>

                {success && (
                  <div className="alert alert-success" role="alert">
                    {success}
                  </div>
                )}

                {error && (
                  <div className="alert alert-danger" role="alert">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit}>
                  <div className="mb-4">
                    <label className="form-label fw-semibold">
                      Announcement Title
                    </label>

                    <input
                      type="text"
                      className="form-control form-control-lg"
                      placeholder="Enter announcement title"
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      maxLength={150}
                      required
                    />

                    <small className="text-muted">
                      {title.length}/150 characters
                    </small>
                  </div>

                  <div className="mb-4">
                    <label className="form-label fw-semibold">
                      Announcement Type
                    </label>

                    <select
                      className="form-select form-select-lg"
                      value={type}
                      onChange={(event) =>
                        setType(event.target.value as NotificationType)
                      }
                    >
                      <option value="announcement">General Announcement</option>
                      <option value="election">Election Update</option>
                      <option value="reminder">Reminder</option>
                      <option value="important">Important Notice</option>
                    </select>
                  </div>

                  <div className="mb-4">
                    <label className="form-label fw-semibold">
                      Announcement Message
                    </label>

                    <textarea
                      className="form-control"
                      rows={7}
                      placeholder="Write your complete announcement here..."
                      value={message}
                      onChange={(event) => setMessage(event.target.value)}
                      maxLength={5000}
                      required
                    />

                    <small className="text-muted">
                      {message.length}/5000 characters
                    </small>
                  </div>

                  <div className="alert alert-info">
                    <strong>Notice:</strong> This announcement will be sent
                    to all active student accounts supported by the
                    notification service.
                  </div>

                  <div className="d-flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className="btn btn-primary px-4 py-2"
                      disabled={loading}
                    >
                      {loading ? "Sending..." : "Send Announcement"}
                    </button>

                    <button
                      type="button"
                      className="btn btn-outline-secondary px-4 py-2"
                      disabled={loading}
                      onClick={() => {
                        setTitle("");
                        setMessage("");
                        setType("announcement");
                        setError("");
                        setSuccess("");
                      }}
                    >
                      Clear Form
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>

          <div className="col-lg-4">
            <div className="card border-0 shadow-sm rounded-4 mb-4">
              <div className="card-body p-4">
                <h5 className="fw-bold mb-3">
                  Announcement Guidelines
                </h5>

                <ul className="text-muted ps-3 mb-0">
                  <li className="mb-2">
                    Use a clear and meaningful title.
                  </li>
                  <li className="mb-2">
                    Select the correct announcement category.
                  </li>
                  <li className="mb-2">
                    Keep the message professional and understandable.
                  </li>
                  <li>
                    Verify the message before sending it.
                  </li>
                </ul>
              </div>
            </div>

            <div className="card border-0 shadow-sm rounded-4">
              <div className="card-body p-4">
                <h5 className="fw-bold mb-2">
                  Student Notifications
                </h5>

                <p className="text-muted">
                  Students can view announcements from their Notifications
                  page after signing in.
                </p>

                <button
                  className="btn btn-outline-primary w-100"
                  onClick={() => navigate("/dashboard")}
                >
                  Return to Dashboard
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default AnnouncementManagement;
