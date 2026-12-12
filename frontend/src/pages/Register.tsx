import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, Clock } from "lucide-react";

import AuthLayout from "../components/layout/AuthLayout";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";
import api, { getErrorMessage } from "../services/api";

interface FormState {
  fullName: string;
  rollNumber: string;
  className: string;
  section: string;
  accessCode: string;
  confirmCode: string;
}

type FieldErrors = Partial<Record<keyof FormState, string>>;

interface RegisteredStudent {
  fullName: string;
  rollNumber: string;
  className: string;
  section: string;
}

const initialForm: FormState = {
  fullName: "",
  rollNumber: "",
  className: "",
  section: "",
  accessCode: "",
  confirmCode: "",
};

function Register() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<RegisteredStudent | null>(null);

  const update = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    if (formError) setFormError("");
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (form.fullName.trim().length < 2) next.fullName = "Enter your full name.";
    if (form.rollNumber.trim().length < 2) next.rollNumber = "Enter your official roll number.";
    if (!form.className.trim()) next.className = "Enter your class / program (e.g. BSCS).";
    if (!form.section.trim()) next.section = "Enter your section (e.g. A).";
    if (form.accessCode.length < 6) next.accessCode = "Access code must be at least 6 characters.";
    if (form.confirmCode !== form.accessCode) next.confirmCode = "Access codes do not match.";
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      const response = await api.post<{
        data: { status: string; student: RegisteredStudent };
      }>("/auth/student-register", {
        fullName: form.fullName.trim(),
        rollNumber: form.rollNumber.trim().toUpperCase(),
        className: form.className.trim().toUpperCase(),
        section: form.section.trim().toUpperCase(),
        accessCode: form.accessCode,
      });

      setSubmitted(response.data.data.student);
    } catch (err) {
      setFormError(
        getErrorMessage(err, "Could not complete registration. Please check your details and try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <AuthLayout active="none">
        <div className="vg-stack" style={{ gap: 8 }}>
          <h2 style={{ fontSize: 22 }}>Registration submitted</h2>
          <p>Your student profile has been recorded and is waiting for administrator approval.</p>
        </div>

        <section className="vg-card vg-stack" style={{ gap: 16 }}>
          <div className="vg-row" style={{ gap: 10, color: "var(--success-text)" }}>
            <CheckCircle2 size={22} strokeWidth={1.75} aria-hidden="true" />
            <strong style={{ fontSize: 15 }}>Pending Admin Approval</strong>
          </div>

          <dl className="vg-stack" style={{ gap: 8, margin: 0, fontSize: 14 }}>
            <div className="vg-row vg-row--between">
              <dt style={{ color: "var(--text-muted)" }}>Name</dt>
              <dd style={{ margin: 0, fontWeight: 600, color: "var(--text-primary)" }}>
                {submitted.fullName}
              </dd>
            </div>
            <div className="vg-row vg-row--between">
              <dt style={{ color: "var(--text-muted)" }}>Roll number</dt>
              <dd className="num" style={{ margin: 0, fontWeight: 600, color: "var(--text-primary)" }}>
                {submitted.rollNumber}
              </dd>
            </div>
            <div className="vg-row vg-row--between">
              <dt style={{ color: "var(--text-muted)" }}>Class &amp; section</dt>
              <dd style={{ margin: 0, fontWeight: 600, color: "var(--text-primary)" }}>
                {submitted.className} · Section {submitted.section}
              </dd>
            </div>
          </dl>

          <Alert tone="info">
            <span className="vg-row" style={{ gap: 6 }}>
              <Clock size={16} strokeWidth={1.5} aria-hidden="true" />
              Once the election admin approves your roll number, sign in with your roll number and the
              access code you just created.
            </span>
          </Alert>

          <Link to="/student-login" className="vg-btn vg-btn--lg vg-btn--block">
            Go to student sign in
          </Link>
        </section>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout active="none">
      <div className="vg-stack" style={{ gap: 8 }}>
        <h2 style={{ fontSize: 22 }}>Student registration</h2>
        <p>Register with your university roll number. The admin will approve your account before voting.</p>
      </div>

      <form className="vg-card" onSubmit={handleSubmit} noValidate>
        {formError && <Alert tone="error">{formError}</Alert>}

        <FormField label="Full name" error={errors.fullName} required>
          <input
            className="vg-input"
            type="text"
            autoComplete="name"
            placeholder="e.g. Ayesha Khan"
            value={form.fullName}
            onChange={(event) => update("fullName", event.target.value)}
          />
        </FormField>

        <FormField label="Roll number" error={errors.rollNumber} required>
          <input
            className="vg-input"
            type="text"
            autoComplete="username"
            placeholder="e.g. BSCS-2024-042"
            value={form.rollNumber}
            onChange={(event) => update("rollNumber", event.target.value)}
          />
        </FormField>

        <div className="vg-form-grid">
          <FormField label="Class / Program" error={errors.className} required>
            <input
              className="vg-input"
              type="text"
              placeholder="e.g. BSCS"
              value={form.className}
              onChange={(event) => update("className", event.target.value)}
            />
          </FormField>

          <FormField label="Section" error={errors.section} required>
            <input
              className="vg-input"
              type="text"
              placeholder="e.g. A"
              value={form.section}
              onChange={(event) => update("section", event.target.value)}
            />
          </FormField>
        </div>

        <FormField
          label="Create access code"
          error={errors.accessCode}
          hint="At least 6 characters. You will use this to sign in and vote."
          required
        >
          <input
            className="vg-input"
            type="password"
            autoComplete="new-password"
            value={form.accessCode}
            onChange={(event) => update("accessCode", event.target.value)}
          />
        </FormField>

        <FormField label="Confirm access code" error={errors.confirmCode} required>
          <input
            className="vg-input"
            type="password"
            autoComplete="new-password"
            value={form.confirmCode}
            onChange={(event) => update("confirmCode", event.target.value)}
          />
        </FormField>

        <Button type="submit" size="lg" block loading={submitting}>
          {submitting ? "Submitting…" : "Register to vote"}
        </Button>
      </form>

      <p style={{ fontSize: 13, textAlign: "center" }}>
        Already registered? <Link to="/student-login">Sign in to vote</Link>
      </p>
    </AuthLayout>
  );
}

export default Register;
