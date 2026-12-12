import { useState } from "react";
import { CircleCheck, Copy, Download } from "lucide-react";

import { copyText } from "../../utils/clipboard";
import { formatUtcTimestamp } from "../../utils/format";
import Button from "../ui/Button";

interface AuditTokenCardProps {
  token?: string | null;
  short?: string | null;
  timestamp?: string | null;
  electionTitle?: string;
  heading?: string;
  onDownload?: () => void;
}

/** Audit Trail Token receipt (DESIGN.md §4.6). Never contains ballot choices. */
function AuditTokenCard({
  token,
  short,
  timestamp,
  electionTitle,
  heading = "Ballot recorded",
  onDownload,
}: AuditTokenCardProps) {
  const [message, setMessage] = useState("");

  const display = short || token || "";
  const copyValue = token || short || "";

  const handleCopy = async () => {
    const ok = await copyText(copyValue);
    setMessage(ok ? "Token copied" : "Copy failed — select the token and copy manually");
    window.setTimeout(() => setMessage(""), 3000);
  };

  return (
    <div className="vg-token">
      <div className="vg-token-head">
        <CircleCheck size={20} strokeWidth={1.5} aria-hidden="true" />
        {heading}
      </div>

      <div>
        <div className="vg-token-label">Audit Trail Token (SHA-256)</div>
        <div className="vg-token-short" title={copyValue}>
          {display || "—"}
        </div>
        {token && short && token !== short && (
          <div className="vg-token-value" aria-label={`Full SHA-256 token ${token}`}>
            {token}
          </div>
        )}
      </div>

      {timestamp && (
        <div>
          <div className="vg-token-label">Verified Timestamp</div>
          <div className="vg-token-value">{formatUtcTimestamp(timestamp)}</div>
        </div>
      )}

      {electionTitle && (
        <div>
          <div className="vg-token-label">Election</div>
          <div style={{ color: "var(--text-primary)", fontWeight: 500 }}>{electionTitle}</div>
        </div>
      )}

      <div className="vg-row">
        <Button
          variant="secondary"
          size="sm"
          icon={<Copy size={16} strokeWidth={1.5} aria-hidden="true" />}
          onClick={handleCopy}
          disabled={!copyValue}
        >
          Copy token
        </Button>
        {onDownload && (
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={16} strokeWidth={1.5} aria-hidden="true" />}
            onClick={onDownload}
          >
            Download receipt
          </Button>
        )}
        <span aria-live="polite" className="vg-token-note">
          {message}
        </span>
      </div>

      <p className="vg-token-note">
        Keep this token to verify your ballot was counted. It does not reveal who you voted for.
      </p>
    </div>
  );
}

export default AuditTokenCard;
