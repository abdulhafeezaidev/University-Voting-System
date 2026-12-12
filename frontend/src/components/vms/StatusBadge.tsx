import type { Election } from "../../types/api";
import { electionBadge, type BadgeTone } from "../../utils/format";

interface StatusBadgeProps {
  election?: Pick<Election, "status" | "resultsPublished">;
  tone?: BadgeTone;
  label?: string;
  plain?: boolean;
}

/** Election status pill: ACTIVE / PENDING AUDIT / CLOSED / SCHEDULED (text + dot, never color alone). */
function StatusBadge({ election, tone, label, plain = false }: StatusBadgeProps) {
  const resolved = election ? electionBadge(election) : { tone: tone ?? "neutral", label: label ?? "" };
  const finalTone = tone ?? resolved.tone;
  const finalLabel = label ?? resolved.label;

  return (
    <span
      className={`vg-badge vg-badge--${finalTone} ${plain ? "vg-badge--plain" : ""}`.trim()}
      role="status"
    >
      {finalLabel}
    </span>
  );
}

export default StatusBadge;
