import { Check } from "lucide-react";

import type { Candidate } from "../../types/api";
import Avatar from "../ui/Avatar";

interface BallotCandidateCardProps {
  candidate: Candidate;
  selected: boolean;
  onSelect: () => void;
  onReadMore?: () => void;
}

/** Selectable ballot card (DESIGN.md §4.1) — one radio per position. */
function BallotCandidateCard({ candidate, selected, onSelect, onReadMore }: BallotCandidateCardProps) {
  const hasLongManifesto = (candidate.manifesto?.length ?? 0) > 140;

  return (
    <div className="vg-candidate" data-selected={selected}>
      <div className="vg-candidate-top">
        <Avatar name={candidate.fullName} imageUrl={candidate.imageUrl} />
        <div style={{ minWidth: 0 }}>
          <div className="vg-candidate-name">{candidate.fullName}</div>
          <div className="vg-candidate-sub">{candidate.position}</div>
        </div>
        {selected && (
          <span className="vg-candidate-check" aria-hidden="true">
            <Check size={16} strokeWidth={2.5} />
          </span>
        )}
      </div>

      <p className="vg-candidate-manifesto">
        {candidate.manifesto?.trim() || "This candidate has not published a manifesto."}
      </p>
      {hasLongManifesto && onReadMore && (
        <button type="button" className="vg-link-btn" onClick={onReadMore} style={{ textAlign: "left" }}>
          Read full manifesto
        </button>
      )}

      <button
        type="button"
        className="vg-btn vg-btn--secondary vg-btn--lg vg-btn--block"
        aria-pressed={selected}
        aria-label={`${selected ? "Selected" : "Select"} ${candidate.fullName} for ${candidate.position}`}
        onClick={onSelect}
      >
        {selected ? "Selected ✓" : "Confirm Choice"}
      </button>
    </div>
  );
}

export default BallotCandidateCard;
