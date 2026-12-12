import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Check, CheckCircle2, Clock, Copy, Download, KeyRound, ShieldCheck } from "lucide-react";

import AuthLayout from "../components/layout/AuthLayout";
import Alert from "../components/ui/Alert";
import Button from "../components/ui/Button";
import FormField from "../components/ui/FormField";
import api, { getErrorMessage } from "../services/api";
import { copyText } from "../utils/clipboard";
import { downloadTextFile } from "../utils/format";

const DEPARTMENTS = [
  { value: "CS", label: "CS — Computer Science" },
  { value: "IT", label: "IT — Information Technology" },
  { value: "SE", label: "SE — Software Engineering" },
  { value: "AI", label: "AI — Artificial Intelligence" },
  { value: "BBA", label: "BBA — Business Administration" },
] as const;

const SECTIONS = ["A", "B", "C", "D", "E", "F"] as const;

interface FormState {
  fullName: string;
  rollNumber: string;
  department: string;
  section: string;
}

type FieldErrors = Partial<Record<keyof FormState, string>>;

interface RegistrationResult {
  generatedAccessCode: string;
  student: {
    fullName: string;
    rollNumber: string;
    className: string;
    section: string;
  };
}

const initialForm: FormState = {
  fullName: "",
  rollNumber: "",
  department: "",
  section: "",
};

function Register() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<RegistrationResult | null>(null);
  const [copied, setCopied] = useState(false);

  const update = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
    if (formError) setFormError("");
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (form.fullName.trim().length < 2) next.fullName = "Enter your full name.";
    const roll = form.rollNumber.trim();
    if (roll.length < 2) next.rollNumber = "Enter your university roll number.";
    else if (!/^[A-Za-z0-9._-]+$/.test(roll)) {
      next.rollNumber = "Use letters, numbers, dots, hyphens, or underscores only (no spaces).";
    }
    if (!form.department) next.department = "Select your department.";
    if (!form.section) next.section = "Select your section.";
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
      const response = await api.post<{ data: RegistrationResult }>("/auth/student-register", {
        fullName: form.fullName.trim(),
        rollNumber: form.rollNumber.trim().toUpperCase(),
        className: form.department,
        section: form.section,
      });

      setResult(response.data.data);
    } catch (err) {
      setFormError(
        getErrorMessage(err, "Could not complete registration. Please check your details and try again.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!result) return;
    const ok = await copyText(result.generatedAccessCode);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadCredentials = () => {
    if (!result) return;
    downloadTextFile(
      `voteguard-access-${result.student.rollNumber}.txt`,
      [
        "VoteGuard — Student Voting Credentials",
        `Name       : ${result.student.fullName}`,
        `Roll Number: ${result.student.rollNumber}`,
        `Department : ${result.student.className}`,
        `Section    : ${result.student.section}`,
        `Access Code: ${result.generatedAccessCode}`,
        "",
        "Keep this code private. You will use your Roll Number and this Access Code to sign in once approved by the election admin.",
      ].join("\n")
    );
  };

  if (result) {
    return (
      <AuthLayout active="none">
        <div className="vg-stack" style={{ gap: 8 }}>
          <h2 style={{ fontSize: 22 }}>Registration submitted</h2>
          <p>Save your unique system-generated access code below before leaving this screen.</p>
        </div>

        <section className="vg-card vg-stack" style={{ gap: 16 }}>
          <div className="vg-row" style={{ gap: 10, color: "var(--success-text)" }}>
            <CheckCircle2 size={22} strokeWidth={1.75} aria-hidden="true" />
            <strong style={{ fontSize: 15 }}>Profile Created — Pending Admin Approval</strong>
          </div>

          <div
            className="vg-stack"
            style={{
              gap: 10,
              padding: 16,
              borderRadius: 10,
              background: "var(--surface-tint)",
              border: "1px solid var(--primary-300)",
            }}
          >
            <div className="vg-row vg-row--between" style={{ gap: 8 }}>
              <span
                className="vg-row"
                style={{ gap: 6, fontSize: 12, fontWeight: 600, color: "var(--primary-900)", textTransform: "uppercase", letterSpacing: "0.04em" }}
              >
                <KeyRound size={15} strokeWidth={1.75} aria-hidden="true" />
                Your Unique Access Code
              </span>
              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Shown once</span>
            </div>

            <div
              className="num"
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: "var(--text-primary)",
                background: "var(--surface)",
                padding: "12px 14px",
                borderRadius: 8,
                border: "1px dashed var(--border)",
                textAlign: "center",
                userSelect: "all",
              }}
            >
              {result.generatedAccessCode}
            </div>

            <div className="vg-row" style={{ gap: 8 }}>
              <Button
                type="button"
                size="lg"
                block
                icon={copied ? <Check size={18} strokeWidth={2} /> : <Copy size={18} strokeWidth={1.75} />}
                onClick={handleCopyCode}
              >
                {copied ? "Copied!" : "Copy Access Code"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="lg"
                icon={<Download size={18} strokeWidth={1.75} />}
                onClick={handleDownloadCredentials}
                aria-label="Download credentials"
              >
                Save
              </Button>
            </div>
          </div>

          <dl className="vg-stack" style={{ gap: 8, margin: 0, fontSize: 14 }}>
            <div className="vg-row vg-row--between">
              <dt style={{ color: "var(--text-muted)" }}>Name</dt>
              <dd style={{ margin: 0, fontWeight: 600, color: "var(--text-primary)" }}>
                {result.student.fullName}
              </dd>
            </div>
            <div className="vg-row vg-row--between">
              <dt style={{ color: "var(--text-muted)" }}>Roll number</dt>
              <dd className="num" style={{ margin: 0, fontWeight: 600, color: "var(--text-primary)" }}>
                {result.student.rollNumber}
              </dd>
            </div>
            <div className="vg-row vg-row--between">
              <dt style={{ color: "var(--text-muted)" }}>Department &amp; Section</dt>
              <dd style={{ margin: 0, fontWeight: 600, color: "var(--text-primary)" }}>
                {result.student.className} · Section {result.student.section}
              </dd>
            </div>
          </dl>

          <Alert tone="info">
            <span className="vg-row" style={{ gap: 6 }}>
              <Clock size={16} strokeWidth={1.5} aria-hidden="true" />
              Once the election admin approves your roll number, sign in with your roll number and the
              access code above.
            </span>
          </Alert>

          <Link to="/student-login" className="vg-btn vg-btn--secondary vg-btn--lg vg-btn--block">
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
        <p>Enter your student details to receive a unique system-generated access code.</p>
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
            placeholder="e.g. CS-2024-042"
            value={form.rollNumber}
            onChange={(event) => update("rollNumber", event.target.value)}
          />
        </FormField>

        <div className="vg-form-grid">
          <FormField label="Department" error={errors.department} required>
            <select
              className="vg-select"
              value={form.department}
              onChange={(event) => update("department", event.target.value)}
            >
              <option value="">Select department…</option>
              {DEPARTMENTS.map((dept) => (
                <option key={dept.value} value={dept.value}>
                  {dept.label}
                </option>
              ))}
            </select>
          </FormField>

          <FormField label="Section" error={errors.section} required>
            <select
              className="vg-select"
              value={form.section}
              onChange={(event) => update("section", event.target.value)}
            >
              <option value="">Select section…</option>
              {SECTIONS.map((sec) => (
                <option key={sec} value={sec}>
                  Section {sec}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <Alert tone="info">
          <span className="vg-row" style={{ gap: 6 }}>
            <ShieldCheck size={16} strokeWidth={1.75} aria-hidden="true" />
            A unique, cryptographically random access code will be generated automatically for your
            roll number.
          </span>
        </Alert>

        <Button type="submit" size="lg" block loading={submitting}>
          {submitting ? "Generating access code…" : "Register & Generate Access Code"}
        </Button>
      </form>

      <p style={{ fontSize: 13, textAlign: "center" }}>
        Already registered? <Link to="/student-login">Sign in to vote</Link>
      </p>
    </AuthLayout>
  );
}

export default Register;
