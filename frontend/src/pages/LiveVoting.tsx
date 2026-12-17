import { Link } from "react-router-dom";
import { ArrowRight, Lock, ShieldCheck } from "lucide-react";

import LiveVotingPanel from "../components/vms/LiveVotingPanel";
import LogoMark from "../components/vms/LogoMark";
import { usePublicLive } from "../hooks/usePublicLive";
import { formatNumber } from "../utils/format";

/** Public live turnout monitor accessible to everyone without logging in. */
function LiveVoting() {
  const { data } = usePublicLive(true);

  return (
    <div style={{ minHeight: "100dvh", background: "var(--bg-canvas)" }}>
      <header
        style={{
          height: 64,
          background: "var(--bg-surface)",
          borderBottom: "1px solid var(--border-default)",
          padding: "0 20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
          position: "sticky",
          top: 0,
          zIndex: 30,
        }}
      >
        <Link
          to="/student-login"
          className="vg-row"
          style={{ gap: 10, fontWeight: 700, fontSize: 16, color: "var(--brand)", textDecoration: "none" }}
        >
          <LogoMark size={36} />
          <span>ECN · Election Commission NUML</span>
        </Link>

        <div className="vg-row" style={{ gap: 10 }}>
          <Link to="/student-login" className="vg-btn vg-btn--sm">
            Sign in to vote
            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main
        id="main"
        className="vg-stack"
        style={{ maxWidth: 1040, margin: "0 auto", padding: "24px 16px 40px", gap: 20 }}
      >
        <div className="vg-row vg-row--between" style={{ gap: 12 }}>
          <div className="vg-stack" style={{ gap: 4 }}>
            <h1 style={{ fontSize: 26, margin: 0, color: "var(--text-primary)" }}>
              Live Voting Monitor
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-body)" }}>
              Real-time voter participation across campus elections. Candidate counts stay sealed
              until official publication.
            </p>
          </div>
          {data && (
            <div className="vg-card" style={{ padding: "12px 18px", minWidth: 170 }}>
              <span style={{ fontSize: 12, color: "var(--text-muted)", display: "block" }}>
                Active ballots cast
              </span>
              <span
                className="num"
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 26,
                  fontWeight: 700,
                  color: "var(--brand)",
                }}
              >
                {formatNumber(data.totalLiveVotesCast)}
              </span>
            </div>
          )}
        </div>

        <LiveVotingPanel />

        <footer
          className="vg-row vg-row--between"
          style={{ fontSize: 12, color: "var(--text-muted)", paddingTop: 8, gap: 12 }}
        >
          <span className="vg-row" style={{ gap: 6 }}>
            <ShieldCheck size={14} strokeWidth={1.75} aria-hidden="true" />
            Candidate tallies are cryptographically masked while polls are open.
          </span>
          <span className="vg-row" style={{ gap: 5 }}>
            <Lock size={13} strokeWidth={2} aria-hidden="true" />
            TLS 1.3 · Cached via Redis
          </span>
        </footer>
      </main>
    </div>
  );
}

export default LiveVoting;
