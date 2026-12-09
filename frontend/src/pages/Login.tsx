import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch } from "react-redux";
import axios from "axios";

import api from "../services/api";
import { setCredentials } from "../features/auth/authSlice";

interface LoginProps {
  role: "admin" | "voter";
}

function Login({ role }: LoginProps) {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isAdmin = role === "admin";

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await api.post("/auth/login", {
        email: email.trim(),
        password,
      });

      const { user, token } = response.data.data;

      if (user.role !== role) {
        setError(
          isAdmin
            ? "Invalid administrator account."
            : "Invalid voter account."
        );
        return;
      }

      dispatch(setCredentials({ user, token }));
      navigate("/dashboard");
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message || "Login failed. Please try again."
        );
      } else {
        setError("Something went wrong.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className={`auth-brand ${isAdmin ? "admin-brand" : "voter-brand"}`}>
          <div className="brand-icon">
            <span>UV</span>
          </div>

          <h1>UNIVERSITY</h1>
          <h2>ONLINE VOTING SYSTEM</h2>

          <div className="brand-line"></div>

          <p>Secure. Transparent. Reliable.</p>
          <div className="brand-footer">DIGITAL DEMOCRACY PLATFORM</div>
        </div>

        <div className="auth-form-section">
          <div className="portal-label">
            {isAdmin ? "ADMINISTRATOR PORTAL" : "VOTER PORTAL"}
          </div>

          <h2>{isAdmin ? "Admin Login" : "Voter Login"}</h2>

          <p className="auth-subtitle">
            {isAdmin
              ? "Sign in to manage university elections."
              : "Sign in to participate in university elections."}
          </p>

          {error && <div className="alert alert-danger py-2">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label className="auth-label">Email Address</label>
              <input
                type="email"
                className="form-control auth-input"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="mb-4">
              <label className="auth-label">Password</label>
              <input
                type="password"
                className="form-control auth-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="auth-submit"
              disabled={loading}
            >
              {loading ? "Signing in..." : "SIGN IN"}
            </button>
          </form>

          {!isAdmin && (
            <p className="auth-bottom-text">
              Don't have an account?{" "}
              <a href="/register">Create Account</a>
            </p>
          )}

          <div className="auth-security">
            🔒 Secure University Authentication
          </div>
        </div>
      </div>

      <p className="auth-copyright">
        © 2026 University Online Voting System. All rights reserved.
      </p>
    </div>
  );
}

export default Login;