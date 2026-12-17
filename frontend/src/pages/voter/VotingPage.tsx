import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";

import type { RootState } from "../../app/store";
import Alert from "../../components/ui/Alert";
import Avatar from "../../components/ui/Avatar";
import Button from "../../components/ui/Button";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import AuditTokenCard from "../../components/vms/AuditTokenCard";
import BallotCandidateCard from "../../components/vms/BallotCandidateCard";
import StatusBadge from "../../components/vms/StatusBadge";
import VoterVerificationBox from "../../components/vms/VoterVerificationBox";
import { useAsync } from "../../hooks/useAsync";
import api, { getErrorCode, getErrorMessage } from "../../services/api";
import {
  POSITIONS,
  type Candidate,
  type Election,
  type VoteHistoryItem,
  type VoteReceipt,
} from "../../types/api";
import { downloadTextFile, formatDateTime, formatUtcTimestamp } from "../../utils/format";

type Selections = Record<string, string>;

function draftKey(electionId: string, userId?: string): string {
  return `vg:ballot-draft:${userId ?? "anon"}:${electionId}`;
}

function readDraft(key: string): Selections {
  try {
    const parsed: unknown = JSON.parse(sessionStorage.getItem(key) ?? "{}");
    return parsed && typeof parsed === "object" ? (parsed as Selections) : {};
  } catch {
    return {};
  }
}

function VotingPage() {
  const { electionId = "" } = useParams();
  const user = useSelector((state: RootState) => state.auth.user);
  const key = draftKey(electionId, user?.id);

  const [selections, setSelections] = useState<Selections>(() => readDraft(key));
  const [step, setStep] = useState(0);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [manifesto, setManifesto] = useState<Candidate | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [receipt, setReceipt] = useState<VoteReceipt | null>(null);
  const [alreadyVotedLocal, setAlreadyVotedLocal] = useState(false);

  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const [election, candidates, history] = await Promise.all([
        api.get<{ data: Election }>(`/elections/${electionId}`, { signal }),
        api.get<{ data: Candidate[] }>(`/candidates/election/${electionId}`, { signal }),
        api.get<{ data: VoteHistoryItem[] }>("/votes/history", { signal }),
      ]);
      return {
        election: election.data.data,
        candidates: candidates.data.data,
        voted: history.data.data.some((item) => item.electionId === electionId),
      };
    },
    [electionId],
    "Couldn't load this ballot."
  );

  const election = data?.election;
  const candidates = useMemo(() => data?.candidates ?? [], [data]);
  const alreadyVoted = (data?.voted ?? false) || alreadyVotedLocal;

  // Only keep draft choices that still point at a real candidate for that position.
  const validSelections = useMemo(() => {
    const result: Selections = {};
    for (const position of POSITIONS) {
      const chosen = selections[position];
      if (chosen && candidates.some((c) => c.id === chosen && c.position === position)) {
        result[position] = chosen;
      }
    }
    return result;
  }, [selections, candidates]);

  useEffect(() => {
    if (receipt || alreadyVoted) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, JSON.stringify(selections));
    }
  }, [selections, key, receipt, alreadyVoted]);

  const byPosition = useMemo(() => {
    const map: Record<string, Candidate[]> = {};
    for (const position of POSITIONS) {
      map[position] = candidates.filter((c) => c.position === position);
    }
    return map;
  }, [candidates]);

  const missingPositions = POSITIONS.filter((position) => byPosition[position].length === 0);
  const selectedCount = Object.keys(validSelections).length;
  const complete = selectedCount === POSITIONS.length;
  const currentPosition = POSITIONS[step];

  const choose = (position: string, candidateId: string) => {
    setSelections((prev) => ({ ...prev, [position]: candidateId }));
  };

  const castBallot = async () => {
    if (submitting || !complete) return;
    setSubmitting(true);
    setSubmitError("");

    try {
      const response = await api.post<{ data: VoteReceipt }>("/votes", {
        electionId,
        selections: POSITIONS.map((position) => ({
          position,
          candidateId: validSelections[position],
        })),
      });
      setReceipt(response.data.data);
      setSelections({});
      setReviewOpen(false);
    } catch (err) {
      if (getErrorCode(err) === "ALREADY_VOTED") {
        setAlreadyVotedLocal(true);
        setReviewOpen(false);
      } else {
        setSubmitError(
          getErrorMessage(err, "Your ballot could not be submitted. Your selections are saved — try again.")
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const downloadReceipt = () => {
    if (!receipt) return;
    downloadTextFile(
      `ecn-numl-receipt-${receipt.auditReceiptShort}.txt`,
      [
        "ECN — Election Commission NUML · Audit Trail Token Receipt",
        `Election: ${election?.title ?? receipt.electionId}`,
        `Audit Trail Token: ${receipt.auditReceiptToken}`,
        `Short code: ${receipt.auditReceiptShort}`,
        `Verified timestamp: ${formatUtcTimestamp(receipt.submittedAt)}`,
        "",
        "This token does not reveal who you voted for.",
      ].join("\n")
    );
  };

  /* ---------- Receipt ---------- */
  if (receipt) {
    return (
      <div className="vg-stack" style={{ maxWidth: 640 }}>
        <PageHeader
          title="Your ballot is in"
          description="Your five selections were sealed. The token below proves your ballot was counted without revealing your choices."
        />
        <AuditTokenCard
          token={receipt.auditReceiptToken}
          short={receipt.auditReceiptShort}
          timestamp={receipt.submittedAt}
          electionTitle={election?.title}
          onDownload={downloadReceipt}
        />
        <div className="vg-row">
          <Link to="/voter/history" className="vg-btn vg-btn--lg">
            Voting history
          </Link>
          <Link to="/dashboard" className="vg-btn vg-btn--secondary vg-btn--lg">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  /* ---------- Loading / error / ineligible ---------- */
  if (loading && !data) {
    return (
      <div className="vg-stack">
        <PageHeader title="Ballot" />
        <Skeleton variant="card" rows={3} />
      </div>
    );
  }

  if (error || !election) {
    return (
      <div className="vg-stack">
        <PageHeader title="Ballot" />
        <Alert tone="error" title="Couldn't open this ballot" onRetry={reload}>
          {error ?? "Election not found."}
        </Alert>
      </div>
    );
  }

  const header = (
    <PageHeader
      title={election.title}
      description={`Choose one candidate for each of the ${POSITIONS.length} positions, then review and cast your ballot.`}
      actions={<StatusBadge election={election} />}
    />
  );

  if (alreadyVoted) {
    return (
      <div className="vg-stack">
        {header}
        <VoterVerificationBox alreadyVoted />
        <div className="vg-row">
          <Link to="/voter/history" className="vg-btn vg-btn--lg">
            View my receipt
          </Link>
          <Link to={`/voter/elections/${election.id}/results`} className="vg-btn vg-btn--secondary vg-btn--lg">
            Election results
          </Link>
        </div>
      </div>
    );
  }

  if (election.status !== "active") {
    return (
      <div className="vg-stack">
        {header}
        <Alert tone="warning" title="This election is not open for voting">
          {election.status === "completed"
            ? "Voting has ended for this election."
            : `Voting opens ${formatDateTime(election.startDate)}.`}
        </Alert>
        <div>
          <Link to="/voter/elections" className="vg-btn vg-btn--secondary">
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            Back to elections
          </Link>
        </div>
      </div>
    );
  }

  if (missingPositions.length > 0) {
    return (
      <div className="vg-stack">
        {header}
        <Alert tone="error" title="This ballot is incomplete">
          No candidates are registered for: {missingPositions.join(", ")}. Please contact the election office.
        </Alert>
      </div>
    );
  }

  /* ---------- Ballot ---------- */
  const positionCandidates = byPosition[currentPosition];

  return (
    <div className="vg-stack">
      {header}

      <VoterVerificationBox
        name={user?.fullName}
        rollNumber={user?.rollNumber}
        className={user?.className}
        section={user?.section}
      />

      <nav aria-label="Ballot positions">
        <ol className="vg-stepper">
          {POSITIONS.map((position, index) => (
            <li key={position}>
              <button
                type="button"
                className="vg-step"
                aria-current={index === step ? "step" : undefined}
                data-done={Boolean(validSelections[position])}
                onClick={() => setStep(index)}
              >
                <span className="vg-step-mark">
                  {validSelections[position] ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : index + 1}
                </span>
                {position}
                {validSelections[position] && <span className="vg-sr-only"> (selected)</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <fieldset className="vg-position">
        <legend>
          {currentPosition}{" "}
          <span className="num" style={{ fontSize: 14, fontWeight: 500, color: "var(--text-muted)" }}>
            · {step + 1} of {POSITIONS.length}
          </span>
        </legend>
        <div className="vg-grid" role="group" aria-label={`${currentPosition} candidates`}>
          {positionCandidates.map((candidate) => (
            <div key={candidate.id} className="vg-col-4">
              <BallotCandidateCard
                candidate={candidate}
                selected={validSelections[currentPosition] === candidate.id}
                onSelect={() => choose(currentPosition, candidate.id)}
                onReadMore={() => setManifesto(candidate)}
              />
            </div>
          ))}
        </div>
      </fieldset>

      <div className="vg-row vg-row--between">
        <Button
          variant="secondary"
          size="lg"
          icon={<ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />}
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          Previous
        </Button>
        {step < POSITIONS.length - 1 && (
          <Button
            size="lg"
            disabled={!validSelections[currentPosition]}
            onClick={() => setStep((s) => Math.min(POSITIONS.length - 1, s + 1))}
          >
            Next position
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Button>
        )}
      </div>

      <div className="vg-ballot-bar">
        <span className="num" aria-live="polite">
          <strong style={{ color: "var(--text-primary)" }}>
            {selectedCount} of {POSITIONS.length}
          </strong>{" "}
          positions selected
        </span>
        <Button size="lg" disabled={!complete} onClick={() => setReviewOpen(true)}>
          Review Ballot
        </Button>
      </div>

      <Modal
        open={reviewOpen}
        alert
        wide
        title="Review your ballot"
        onClose={() => (submitting ? undefined : setReviewOpen(false))}
        footer={
          <>
            <Button variant="secondary" size="lg" disabled={submitting} onClick={() => setReviewOpen(false)}>
              Back to ballot
            </Button>
            <Button size="lg" loading={submitting} onClick={castBallot}>
              Confirm &amp; Cast Ballot
            </Button>
          </>
        }
      >
        <ul className="vg-review-list">
          {POSITIONS.map((position) => {
            const chosen = candidates.find((c) => c.id === validSelections[position]);
            return (
              <li key={position} className="vg-review-item">
                <Avatar name={chosen?.fullName ?? position} imageUrl={chosen?.imageUrl} size="sm" />
                <div>
                  <div className="vg-review-pos">{position}</div>
                  <div className="vg-review-name">{chosen?.fullName ?? "—"}</div>
                </div>
              </li>
            );
          })}
        </ul>
        <Alert tone="warning">You cannot change your vote after submission.</Alert>
        {submitError && (
          <Alert tone="error" title="Ballot not submitted">
            {submitError}
          </Alert>
        )}
      </Modal>

      <Modal
        open={Boolean(manifesto)}
        title={manifesto ? `${manifesto.fullName} — manifesto` : "Manifesto"}
        onClose={() => setManifesto(null)}
        footer={
          <Button variant="secondary" onClick={() => setManifesto(null)}>
            Close
          </Button>
        }
      >
        <p style={{ whiteSpace: "pre-wrap", maxWidth: "70ch" }}>{manifesto?.manifesto}</p>
      </Modal>
    </div>
  );
}

export default VotingPage;
