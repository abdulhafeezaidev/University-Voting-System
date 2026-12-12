import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch } from "react-redux";

import AuthLayout from "../components/layout/AuthLayout";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";
import api, { getErrorMessage } from "../services/api";
import { setCredentials, type User } from "../features/auth/authSlice";

interface LoginProps {
  role: "admin" | "voter";
}

interface FieldErrors {
  email?: string;
  password?: string;
}

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!email.trim()) errors.email = "Enter your email address.";
  else if (!/^\S+@\S+\.\S+$/.test(email.trim())) errors.email = "Enter a valid email address.";
  if (!password) errors.password = "Enter your password.";
  else if (password.length < 6) errors.password = "Password must be at least 6 characters.";
  return errors;
}

function Login({ role }: LoginProps) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const isAdmin = role === "admin";
  const sessionExpired = params.get("session") === "expired";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");

    const found = validate(email, password);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    try {
      const response = await api.post<{ data: { user: User; token: string } }>("/auth/login", {
        email: email.trim(),
        password,
      });
      const { user, token } = response.data.data;

      if (user.role !== role) {
        setFormError("This account is not authorised for the administrator portal.");
        return;
      }

      dispatch(setCredentials({ user, token }));
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err, "Sign-in failed. Check your credentials and try again."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout active={isAdmin ? "admin" : "student"}>
      <div className="vg-stack" style={{ gap: 8 }}>
        <h2 style={{ fontSize: 22 }}>{isAdmin ? "Administrator sign in" : "Voter sign in"}</h2>
        <p>Sign in to manage university elections.</p>
      </div>

      <form className="vg-card" onSubmit={handleSubmit} noValidate>
        {sessionExpired && !formError && (
          <Alert tone="warning">Your session expired. Please sign in again.</Alert>
        )}
        {formError && <Alert tone="error">{formError}</Alert>}

        <FormField label="Email address" error={errors.email} required>
          <input
            className="vg-input"
            type="email"
            autoComplete="username"
            placeholder="admin@university.edu"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </FormField>

        <FormField label="Password" error={errors.password} required>
          <input
            className="vg-input"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </FormField>

        <Button type="submit" size="lg" block loading={loading}>
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p style={{ fontSize: 13, textAlign: "center" }}>
        Student? <Link to="/student-login">Sign in with your roll number</Link>
      </p>
    </AuthLayout>
  );
}

export default Login;
