import { ShieldCheck } from "lucide-react";

import type { ResultElection, Turnout } from "../../types/api";
import { formatDateTime, formatNumber, formatPercent } from "../../utils/format";
import ProgressBar from "../ui/ProgressBar";
import StatusBadge from "./StatusBadge";

interface SealedResultsCardProps {
  election: Pick<ResultElection, "status" | "resultsPublished" | "endDate">;
  turnout: Turnout;
  sealReason?: "active_voting" | "pending_audit";
}

/**
 * Sealed / masked results (DESIGN.md §4.5).
 * Renders turnout and status ONLY — it has no access to candidate-level data by design.
 */
function SealedResultsCard({ election, turnout, sealReason }: SealedResultsCardProps) {
  const pendingAudit = sealReason === "pending_audit" || election.status === "completed";

  return (
    <section className="vg-card vg-sealed" role="status" aria-label="Sealed results">
      <ShieldCheck className="vg-sealed-shield" size={56} strokeWidth={1.5} aria-hidden="true" />
      <h2>Results are sealed</h2>
      <p>
        Results Sealed Pending Official Publication. Candidate tallies are hidden until the
        election closes and the audit is complete. Only turnout is shown.
      </p>
      <StatusBadge election={election} />
      {pendingAudit ? (
        <p className="mono" style={{ fontSize: 12 }}>
          Voting ended {formatDateTime(election.endDate)}
        </p>
      ) : (
        <p style={{ fontSize: 12 }}>Voting closes {formatDateTime(election.endDate)}</p>
      )}

      <div className="vg-sealed-turnout">
        <span className="vg-sealed-figure">Turnout {formatPercent(turnout.turnoutPercentage)}</span>
        <ProgressBar value={turnout.turnoutPercentage} label="Voter turnout" />
        <span className="vg-sealed-detail">
          {formatNumber(turnout.totalVotersParticipated)} of {formatNumber(turnout.eligibleVoters)}{" "}
          eligible voters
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
