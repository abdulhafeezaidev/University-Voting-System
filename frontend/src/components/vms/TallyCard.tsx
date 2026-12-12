import type { PositionResult } from "../../types/api";
import { formatNumber, formatPercent } from "../../utils/format";
import Avatar from "../ui/Avatar";
import ProgressBar from "../ui/ProgressBar";
import StatusBadge from "./StatusBadge";

interface TallyCardProps {
  result: PositionResult;
}

/** Per-position tally. Only rendered when the API returned unmasked results. */
function TallyCard({ result }: TallyCardProps) {
  const sorted = [...result.candidates].sort((a, b) => b.totalVotes - a.totalVotes);
  const isTie = result.resultStatus.toLowerCase().includes("tie") || result.winners.length > 1;
  const noVotes = result.totalVotes === 0;

  return (
    <section className="vg-card" aria-label={`${result.position} results`}>
      <div className="vg-card-head">
        <h3>{result.position}</h3>
        {noVotes ? (
          <StatusBadge tone="neutral" label="No votes" />
        ) : isTie ? (
          <StatusBadge tone="pending" label="Tie" />
        ) : (
          <StatusBadge tone="active" label="Winner declared" />
        )}
      </div>
      <div className="vg-card-body">
        {sorted.length === 0 ? (
          <p>No candidates were registered for this position.</p>
        ) : (
          <ol className="vg-tally-list">
            {sorted.map((candidate, index) => (
              <li key={candidate.candidateId} className="vg-tally-row">
                <span className="vg-tally-rank">{index + 1}</span>
                <div>
                  <div className="vg-tally-name">
                    <Avatar name={candidate.candidateName} imageUrl={candidate.imageUrl} size="sm" />
                    <span>{candidate.candidateName}</span>
                    {candidate.isWinner && !noVotes && (
                      <StatusBadge tone={isTie ? "pending" : "active"} label={isTie ? "Tie" : "Winner"} />
                    )}
                  </div>
                  <ProgressBar
                    value={candidate.percentage}
                    label={`${candidate.candidateName} vote share`}
                    winner={candidate.isWinner && !isTie}
                  />
                </div>
                <div className="vg-tally-figs">
                  {formatNumber(candidate.totalVotes)}
                  <span>{formatPercent(candidate.percentage)}</span>
                </div>
              </li>
            ))}
          </ol>
        )}
        <hr className="vg-divider" />
        <div className="vg-tally-total">
          <span>Total votes cast for {result.position}</span>
          <strong className="num">{formatNumber(result.totalVotes)}</strong>
        </div>
      </div>
    </section>
  );
}

export default TallyCard;
