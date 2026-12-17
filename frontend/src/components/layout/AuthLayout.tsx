import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Lock } from "lucide-react";

import LogoMark from "../vms/LogoMark";

interface AuthLayoutProps {
  active: "student" | "admin" | "none";
  children: ReactNode;
}

/** Minimalistic, serious mobile-first auth canvas. */
function AuthLayout({ active, children }: AuthLayoutProps) {
  return (
    <div className="vg-auth">
      <main className="vg-auth-main" id="main">
        <div className="vg-auth-card vg-animate-in">
          <header className="vg-auth-header" style={{ flexDirection: "column", gap: 6 }}>
            <LogoMark size={64} />
            <div style={{ textAlign: "center" }}>
              <span className="vg-auth-wordmark" style={{ display: "block", lineHeight: 1.15 }}>
                ECN
              </span>
              <span style={{ fontSize: 12, fontWeight: 500, color: "var(--text-muted)" }}>
                Election Commission NUML
              </span>
            </div>
          </header>

          {active !== "none" && (
            <nav className="vg-auth-switch" aria-label="Sign-in type">
              <Link to="/student-login" aria-current={active === "student" ? "page" : undefined}>
                Student
              </Link>
              <Link to="/admin-login" aria-current={active === "admin" ? "page" : undefined}>
                Admin
              </Link>
            </nav>
          )}

          {children}

          <footer className="vg-auth-foot" style={{ gap: 12 }}>
            <Link to="/live" className="vg-live-pill" style={{ textDecoration: "none" }}>
              <span className="vg-live-dot" aria-hidden="true" />
              Live voting monitor
            </Link>
            <span className="vg-tls">
              <Lock size={13} strokeWidth={2} aria-hidden="true" />
              TLS 1.3 · Encrypted
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;
