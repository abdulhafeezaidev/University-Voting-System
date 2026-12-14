import { useLiveCount } from "../../hooks/useLiveCount";
import { formatNumber, formatPercent } from "../../utils/format";

interface LiveTurnoutPillProps {
  electionId: string;
  enabled?: boolean;
}

/** Displays Redis-cached live voter turnout with a subtle pulsing indicator. */
function LiveTurnoutPill({ electionId, enabled = true }: LiveTurnoutPillProps) {
  const live = useLiveCount(electionId, enabled);

  if (!live) return null;

  return (
    <span
      className="vg-live-pill"
      aria-live="polite"
      title={`Updated via ${live.cacheMode === "redis" ? "Redis cache" : "server cache"} every ${live.ttlSeconds}s`}
    >
      <span className="vg-live-dot" aria-hidden="true" />
      <span>
        LIVE · {formatNumber(live.totalParticipants)}
        {live.eligibleVoters > 0 ? ` / ${formatNumber(live.eligibleVoters)}` : ""} voted (
        {formatPercent(live.turnoutPercentage)})
      </span>
    </span>
  );
}

export default LiveTurnoutPill;
