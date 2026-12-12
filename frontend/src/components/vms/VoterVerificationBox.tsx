import { Check, TriangleAlert } from "lucide-react";

interface VoterVerificationBoxProps {
  name?: string;
  rollNumber?: string | null;
  className?: string | null;
  section?: string | null;
  alreadyVoted?: boolean;
}

/** Eligibility panel shown before the ballot (DESIGN.md §4.3). */
function VoterVerificationBox({
  name,
  rollNumber,
  className,
  section,
  alreadyVoted = false,
}: VoterVerificationBoxProps) {
  if (alreadyVoted) {
    return (
      <div className="vg-verify vg-verify--pending" role="status">
        <span className="vg-verify-icon" aria-hidden="true">
          <TriangleAlert size={20} strokeWidth={1.5} />
        </span>
        <div>
          <strong>Ballot already cast</strong>
          <ul>
            <li>You have already cast your ballot in this election.</li>
          </ul>
        </div>
      </div>
    );
  }

  const cohort = [className, section].filter(Boolean).join(" · ");

  return (
    <div className="vg-verify" role="status">
      <span className="vg-verify-icon" aria-hidden="true">
        <Check size={20} strokeWidth={2} />
      </span>
      <div>
        <strong>ID Verified · University Registry Match</strong>
        <ul>
          {name && (
            <li>
              {name}
              {rollNumber ? ` · ${rollNumber}` : ""}
            </li>
          )}
          {cohort && <li>Eligible cohort: {cohort}</li>}
          <li>Student ID Match · University Registry Verified</li>
        </ul>
      </div>
    </div>
  );
}

export default VoterVerificationBox;
