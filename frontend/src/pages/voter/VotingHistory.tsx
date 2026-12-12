import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, Eye, ShieldCheck, Vote } from "lucide-react";

import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import EmptyState from "../../components/ui/EmptyState";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toast-context";
import AuditTokenCard from "../../components/vms/AuditTokenCard";
import StatusBadge from "../../components/vms/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import api from "../../services/api";
import type { VoteHistoryItem } from "../../types/api";
import { copyText } from "../../utils/clipboard";
import {
  downloadTextFile,
  formatNumber,
  formatUtcTimestamp,
  truncateMiddle,
} from "../../utils/format";

function VotingHistory() {
  const { notify } = useToast();
  const [selected, setSelected] = useState<VoteHistoryItem | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const response = await api.get<{ data: VoteHistoryItem[] }>("/votes/history", { signal });
      return Array.isArray(response.data?.data) ? response.data.data : [];
    },
    [],
    "Couldn't load your voting history."
  );

  const records = data ?? [];

  const handleCopyToken = async (record: VoteHistoryItem) => {
    const token = record.auditReceiptToken || record.auditReceiptShort;
    if (!token) return;
    const ok = await copyText(token);
    if (ok) {
      setCopiedId(record.id);
      notify("success", "Audit trail token copied to clipboard.");
      window.setTimeout(() => setCopiedId((curr) => (curr === record.id ? null : curr)), 2500);
    } else {
      notify("error", "Could not copy token. Open the receipt to copy manually.");
    }
  };

  const handleDownloadReceipt = (record: VoteHistoryItem) => {
    const shortCode = record.auditReceiptShort || record.id.slice(0, 8).toUpperCase();
    downloadTextFile(
      `voteguard-receipt-${shortCode}.txt`,
      [
        "VoteGuard — Audit Trail Token Receipt",
        `Election: ${record.electionTitle}`,
        `Short code: ${record.auditReceiptShort ?? "—"}`,
        `Audit Trail Token (SHA-256): ${record.auditReceiptToken ?? "—"}`,
        `Verified timestamp: ${formatUtcTimestamp(record.participatedAt)}`,
        `Status: ${record.status}`,
        "",
        "This receipt verifies your participation only. It never reveals who you voted for.",
      ].join("\n")
    );
  };

  const latest = records[0];

  return (
    <div className="vg-stack">
      <PageHeader
        title="Voting History"
        description="Your recorded election participations and cryptographic audit trail tokens."
        actions={
          <Link to="/voter/elections" className="vg-btn vg-btn--secondary">
            <Vote size={16} strokeWidth={1.5} aria-hidden="true" />
            Available elections
          </Link>
        }
      />

      {error && (
        <Alert tone="error" title="Couldn't load voting history" onRetry={reload}>
          {error}
        </Alert>
      )}

      {loading && !data ? (
        <div className="vg-stack">
          <Skeleton variant="card" rows={1} />
          <Skeleton variant="row" rows={4} />
        </div>
      ) : (
        <>
          <div className="vg-grid">
            <div className="vg-card vg-kpi vg-col-4">
              <span className="vg-kpi-label">Ballots Cast</span>
              <span className="vg-kpi-value">{formatNumber(records.length)}</span>
              <span className="vg-kpi-sub">Total verified participations</span>
            </div>
            <div className="vg-card vg-kpi vg-col-4">
              <span className="vg-kpi-label">Published Results Available</span>
              <span className="vg-kpi-value">
                {formatNumber(records.filter((r) => r.resultsPublished).length)}
              </span>
              <span className="vg-kpi-sub">Completed elections with official tallies</span>
            </div>
            <div className="vg-card vg-kpi vg-col-4">
              <span className="vg-kpi-label">Most Recent Participation</span>
              <span className="vg-kpi-value" style={{ fontSize: 20 }}>
                {latest ? formatUtcTimestamp(latest.participatedAt) : "—"}
              </span>
              <span className="vg-kpi-sub">
                {latest ? latest.electionTitle : "No ballots cast yet"}
              </span>
            </div>
          </div>

          <section className="vg-card" aria-labelledby="history-heading">
            <div className="vg-card-head">
              <h2 id="history-heading">Participation &amp; Audit Receipts</h2>
            </div>

            {records.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck size={40} strokeWidth={1.5} aria-hidden="true" />}
                title="No ballots cast yet"
                hint="Once you cast a ballot in an active election, your participation record and SHA-256 audit token will appear here."
                action={
                  <Link to="/voter/elections" className="vg-btn vg-mt-2">
                    Explore available elections
                  </Link>
                }
              />
            ) : (
              <div className="vg-table-wrap">
                <table className="vg-table">
                  <caption className="vg-sr-only">Your voting history and audit trail receipts</caption>
                  <thead>
                    <tr>
                      <th scope="col">Election</th>
                      <th scope="col">Election Status</th>
                      <th scope="col">Audit Trail Token</th>
                      <th scope="col">Verified Timestamp</th>
                      <th scope="col" className="num">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map((record) => {
                      const fullToken = record.auditReceiptToken || "";
                      const shortToken =
                        record.auditReceiptShort ||
                        (fullToken ? truncateMiddle(fullToken, 10, 6) : "—");
                      const isCopied = copiedId === record.id;

                      return (
                        <tr key={record.id}>
                          <td>
                            <div style={{ fontWeight: 600 }}>{record.electionTitle}</div>
                            <span className="vg-cell-sub">{record.status}</span>
                          </td>
                          <td>
                            <StatusBadge
                              election={{
                                status: record.electionStatus,
                                resultsPublished: record.resultsPublished,
                              }}
                            />
                          </td>
                          <td>
                            <div className="vg-row" style={{ gap: 8 }}>
                              <span
                                className="mono"
                                style={{ fontSize: 13 }}
                                title={fullToken || shortToken}
                              >
                                {shortToken}
                              </span>
                              {(fullToken || record.auditReceiptShort) && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => handleCopyToken(record)}
                                  aria-label={`Copy audit token for ${record.electionTitle}`}
                                  icon={
                                    isCopied ? (
                                      <Check size={14} strokeWidth={2} aria-hidden="true" />
                                    ) : (
                                      <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
                                    )
                                  }
                                >
                                  {isCopied ? "Copied" : "Copy"}
                                </Button>
                              )}
                            </div>
                            {fullToken && record.auditReceiptShort && (
                              <span className="vg-cell-sub mono" title={fullToken}>
                                {truncateMiddle(fullToken, 12, 8)}
                              </span>
                            )}
                          </td>
                          <td className="mono" style={{ fontSize: 13, whiteSpace: "nowrap" }}>
                            {formatUtcTimestamp(record.participatedAt)}
                          </td>
                          <td>
                            <div className="vg-actions">
                              <Button
                                variant="secondary"
                                size="sm"
                                icon={<Eye size={14} strokeWidth={1.5} aria-hidden="true" />}
                                onClick={() => setSelected(record)}
                              >
                                Receipt
                              </Button>
                              <Link
                                to={`/voter/elections/${record.electionId}/results`}
                                className="vg-btn vg-btn--link vg-btn--sm"
                              >
                                {record.resultsPublished ? "View Results" : "Results Status"}
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <Alert tone="info" title="Ballot secrecy guarantee">
            This page lists your participation timestamps and anonymous audit tokens only. VoteGuard
            never links your identity to your candidate choices.
          </Alert>
        </>
      )}

      <Modal
        open={Boolean(selected)}
        title="Audit Trail Receipt"
        onClose={() => setSelected(null)}
        footer={
          <Button variant="secondary" onClick={() => setSelected(null)}>
            Close
          </Button>
        }
      >
        {selected && (
          <AuditTokenCard
            token={selected.auditReceiptToken}
            short={selected.auditReceiptShort}
            timestamp={selected.participatedAt}
            electionTitle={selected.electionTitle}
            onDownload={() => handleDownloadReceipt(selected)}
          />
        )}
      </Modal>
    </div>
  );
}

export default VotingHistory;
