import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch } from "react-redux";
import { UserPlus } from "lucide-react";

import AuthLayout from "../../components/layout/AuthLayout";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import FormField from "../../components/ui/FormField";
import api, { getErrorMessage } from "../../services/api";
import { setCredentials, type User } from "../../features/auth/authSlice";

interface FieldErrors {
  rollNumber?: string;
  accessCode?: string;
}

function StudentLogin() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [rollNumber, setRollNumber] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  const sessionExpired = params.get("session") === "expired";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");

    const found: FieldErrors = {};
    if (!rollNumber.trim()) found.rollNumber = "Enter your roll number.";
    if (!accessCode) found.accessCode = "Enter your access code.";
    else if (accessCode.length < 6) found.accessCode = "Access code must be at least 6 characters.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    try {
      const response = await api.post<{ data: { user: User; token: string } }>(
        "/auth/student-login",
        { rollNumber: rollNumber.trim(), accessCode }
      );
      const { user, token } = response.data.data;
      dispatch(setCredentials({ user, token }));
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setFormError(getErrorMessage(err, "Roll number or access code is incorrect."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout active="student">
      <form className="vg-card" onSubmit={handleSubmit} noValidate>
        <h1 style={{ fontSize: 20, margin: 0, color: "var(--text-primary)" }}>Student sign in</h1>
        {sessionExpired && !formError && (
          <Alert tone="warning">Session expired. Sign in again.</Alert>
        )}
        {formError && <Alert tone="error">{formError}</Alert>}

        <FormField label="Roll number" error={errors.rollNumber} required>
          <input
            className="vg-input"
            type="text"
            autoComplete="username"
            placeholder="e.g. BSCS-2023-001"
            value={rollNumber}
            onChange={(event) => setRollNumber(event.target.value)}
          />
        </FormField>

        <FormField label="Access code" error={errors.accessCode} required>
          <input
            className="vg-input"
            type="password"
            autoComplete="current-password"
            value={accessCode}
            onChange={(event) => setAccessCode(event.target.value)}
          />
        </FormField>

        <Button type="submit" size="lg" block loading={loading}>
          {loading ? "Verifying…" : "Sign in to vote"}
        </Button>
      </form>

        <Link to="/register" className="vg-btn vg-btn--secondary vg-btn--lg vg-btn--block">
          <UserPlus size={18} strokeWidth={1.75} aria-hidden="true" />
          Register with your Roll Number
        </Link>
      </AuthLayout>
  );
}

export default StudentLogin;
