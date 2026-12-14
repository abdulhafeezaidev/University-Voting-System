import { ShieldCheck } from "lucide-react";

import { useLiveCount } from "../../hooks/useLiveCount";
import type { ResultElection, Turnout } from "../../types/api";
import { formatDateTime, formatNumber, formatPercent } from "../../utils/format";
import ProgressBar from "../ui/ProgressBar";
import StatusBadge from "./StatusBadge";

interface SealedResultsCardProps {
  election: Pick<ResultElection, "id" | "status" | "resultsPublished" | "endDate">;
  turnout: Turnout;
  sealReason?: "active_voting" | "pending_audit";
}

/**
 * Sealed / masked results (DESIGN.md §4.5).
 * Renders live Redis-cached turnout and status ONLY — zero candidate-level data by design.
 */
function SealedResultsCard({ election, turnout, sealReason }: SealedResultsCardProps) {
  const pendingAudit = sealReason === "pending_audit" || election.status === "completed";
  const live = useLiveCount(election.id, !pendingAudit && election.status === "active");

  const participated = live?.totalParticipants ?? turnout.totalVotersParticipated;
  const eligible = live?.eligibleVoters ?? turnout.eligibleVoters;
  const turnoutPct = live?.turnoutPercentage ?? turnout.turnoutPercentage;

  return (
    <section className="vg-card vg-sealed vg-animate-in" role="status" aria-label="Sealed results">
      <ShieldCheck className="vg-sealed-shield" size={56} strokeWidth={1.5} aria-hidden="true" />
      <h2>Results are sealed</h2>
      <p>
        Candidate tallies stay hidden until polls close and results are published. Only live
        turnout is shown.
      </p>
      <div className="vg-row" style={{ gap: 8, justifyContent: "center" }}>
        <StatusBadge election={election} />
        {!pendingAudit && election.status === "active" && (
          <span className="vg-live-pill">
            <span className="vg-live-dot" aria-hidden="true" />
            LIVE · Updates every 10s
          </span>
        )}
      </div>
      {pendingAudit ? (
        <p className="mono" style={{ fontSize: 12 }}>
          Voting ended {formatDateTime(election.endDate)}
        </p>
      ) : (
        <p style={{ fontSize: 12 }}>Voting closes {formatDateTime(election.endDate)}</p>
      )}

      <div className="vg-sealed-turnout">
        <span className="vg-sealed-figure">Turnout {formatPercent(turnoutPct)}</span>
        <ProgressBar value={turnoutPct} label="Voter turnout" />
        <span className="vg-sealed-detail">
          {formatNumber(participated)} of {formatNumber(eligible)} eligible voters
        </span>
      </div>

      <div aria-hidden="true" className="mono" style={{ letterSpacing: "0.3em", color: "var(--text-muted)" }}>
        ••••
      </div>
      <span className="vg-sr-only">Candidate results are hidden until results are published.</span>
    </section>
  );
}

export default SealedResultsCard;
