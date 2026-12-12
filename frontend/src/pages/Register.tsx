import { Link } from "react-router-dom";
import { ClipboardCheck, IdCard, KeyRound } from "lucide-react";

import AuthLayout from "../components/layout/AuthLayout";
import Alert from "../components/ui/Alert";

/**
 * VoteGuard has no public self-registration endpoint: only students approved by
 * the election office (POST /api/users/students) can sign in. This screen
 * explains the process instead of faking a sign-up form.
 */
function Register() {
  return (
    <AuthLayout active="none">
      <div className="vg-stack" style={{ gap: 8 }}>
        <h2 style={{ fontSize: 22 }}>Getting access to vote</h2>
        <p>Accounts are issued by the election office — there is no public sign-up.</p>
      </div>

      <section className="vg-card">
        <ol className="vg-stack" style={{ gap: 16 }}>
          <li className="vg-row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
            <IdCard size={20} strokeWidth={1.5} aria-hidden="true" style={{ flex: "none", marginTop: 2 }} />
            <span>
              <strong style={{ color: "var(--text-primary)" }}>Be on the registry.</strong> Your name,
              roll number, class and section must be on the approved student roster.
            </span>
          </li>
          <li className="vg-row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
            <KeyRound size={20} strokeWidth={1.5} aria-hidden="true" style={{ flex: "none", marginTop: 2 }} />
            <span>
              <strong style={{ color: "var(--text-primary)" }}>Receive an access code.</strong> The
              election office issues a personal access code (at least 6 characters).
            </span>
          </li>
          <li className="vg-row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
            <ClipboardCheck size={20} strokeWidth={1.5} aria-hidden="true" style={{ flex: "none", marginTop: 2 }} />
            <span>
              <strong style={{ color: "var(--text-primary)" }}>Sign in and vote.</strong> Use your roll
              number and access code on the student sign-in screen.
            </span>
          </li>
        </ol>
        <Alert tone="info">Contact the election office if you can't find your roll number on the roster.</Alert>
      </section>

      <p style={{ fontSize: 13, textAlign: "center" }}>
        <Link to="/student-login">Back to student sign in</Link>
      </p>
    </AuthLayout>
  );
}

export default Register;
