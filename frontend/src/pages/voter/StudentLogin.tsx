
import { useState } from "react";
import api from "../../services/api";

export default function StudentLogin() {

  const [rollNumber, setRollNumber] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");

    if (!rollNumber.trim() || !accessCode) {
      setError("Please enter your roll number and access code.");
      return;
    }

    try {
      setLoading(true);

      const response = await api.post("/auth/student-login", {
        rollNumber: rollNumber.trim(),
        accessCode
      });

      const { token, user } = response.data.data;

      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));

      // Reload so the existing Redux auth state can read saved credentials.
      window.location.href = "/dashboard";
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        "Login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container min-vh-100 d-flex align-items-center justify-content-center py-5">
      <div className="card shadow border-0 p-4" style={{ width: "100%", maxWidth: "430px" }}>
        <div className="text-center mb-4">
          <h2 className="fw-bold">Student Login</h2>
          <p className="text-muted">
            University Online Voting System
          </p>
        </div>

        <form onSubmit={handleLogin}>
          <div className="mb-3">
            <label className="form-label fw-semibold">
              Roll Number
            </label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. BSCS-001"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div className="mb-3">
            <label className="form-label fw-semibold">
              Private Access Code
            </label>
            <input
              type="password"
              className="form-control"
              placeholder="Enter your access code"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-primary w-100"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Login"}
          </button>
        </form>

        <p className="text-center text-muted small mt-4 mb-0">
          Only admin-approved students can access this system.
        </p>
      </div>
    </div>
  );
}
