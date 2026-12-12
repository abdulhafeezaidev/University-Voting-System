import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Lock, ShieldCheck, Vote, Fingerprint } from "lucide-react";

import LogoMark from "../vms/LogoMark";

interface AuthLayoutProps {
  active: "student" | "admin" | "none";
  children: ReactNode;
}

const CURRENT_YEAR = new Date().getFullYear();

/** Split civic-tech auth frame: brand panel + form panel. */
function AuthLayout({ active, children }: AuthLayoutProps) {
  return (
    <div className="vg-auth">
      <aside className="vg-auth-aside">
        <div className="vg-auth-brand">
          <LogoMark size={36} />
          VoteGuard
        </div>
        <div className="vg-stack" style={{ gap: 16 }}>
          <h1>Every ballot counted. Every vote private.</h1>
          <p>
            The University Voting Management System for student council elections — verified
            voters, one ballot each, and an audit token you can keep.
          </p>
          <ul className="vg-auth-points">
            <li>
              <Fingerprint size={20} strokeWidth={1.5} aria-hidden="true" />
              Only approved students on the university registry can vote.
            </li>
            <li>
              <Vote size={20} strokeWidth={1.5} aria-hidden="true" />
              Five positions, one confirmed choice each, no changes after submission.
            </li>
            <li>
              <ShieldCheck size={20} strokeWidth={1.5} aria-hidden="true" />
              Results stay sealed until the Election Commission publishes them.
            </li>
          </ul>
        </div>
        <span style={{ fontSize: 12, color: "var(--vg-blue-50)" }}>
          © {CURRENT_YEAR} University Voting Management System
        </span>
      </aside>

      <main className="vg-auth-main" id="main">
        <div className="vg-auth-card">
          {active !== "none" && (
            <nav className="vg-auth-switch" aria-label="Sign-in type">
              <Link to="/student-login" aria-current={active === "student" ? "page" : undefined}>
                Student
              </Link>
              <Link to="/admin-login" aria-current={active === "admin" ? "page" : undefined}>
                Administrator
              </Link>
            </nav>
          )}
          {children}
          <div className="vg-auth-foot">
            <span className="vg-tls">
              <Lock size={14} strokeWidth={2} aria-hidden="true" />
              Secure Connection · TLS 1.3
            </span>
            <span>Your session is encrypted in transit.</span>
          </div>
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;
