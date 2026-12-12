import { useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  Lock,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Square,
  Trash2,
  Trophy,
} from "lucide-react";

import { announceNotificationsChanged } from "../../components/layout/shell-events";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import FormField from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toast-context";
import StatusBadge from "../../components/vms/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import api, { getErrorMessage } from "../../services/api";
import type { Election } from "../../types/api";
import { formatDateTime, formatNumber, toDateTimeLocal } from "../../utils/format";

interface ElectionForm {
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  targetClass: string;
  targetSection: string;
}

interface FormErrors {
  title?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
}

type StatusFilter = "all" | "active" | "pending_audit" | "draft_scheduled" | "published";

type PendingAction =
  | { type: "activate"; election: Election }
  | { type: "close"; election: Election }
  | { type: "publish"; election: Election }
  | { type: "delete"; election: Election };

const EMPTY_FORM: ElectionForm = {
  title: "",
  description: "",
  startDate: "",
  endDate: "",
  targetClass: "",
  targetSection: "",
};

const FILTERS: { id: StatusFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "pending_audit", label: "Pending Audit" },
  { id: "draft_scheduled", label: "Draft / Scheduled" },
  { id: "published", label: "Published" },
];

function audienceLabel(election: Pick<Election, "targetClass" | "targetSection">): string {
  const cls = election.targetClass?.trim();
  const sec = election.targetSection?.trim();
  if (!cls) return "All classes (Campus-wide)";
  if (!sec) return `${cls} · All sections`;
  return `${cls} · Section ${sec}`;
}

function validateForm(form: ElectionForm): FormErrors {
  const errors: FormErrors = {};
  const title = form.title.trim();
  if (!title) errors.title = "Enter an election title.";
  else if (title.length < 3) errors.title = "Title must be at least 3 characters.";
  else if (title.length > 150) errors.title = "Title cannot exceed 150 characters.";

  if (form.description.trim().length > 2000) {
    errors.description = "Description cannot exceed 2,000 characters.";
  }

  if (!form.startDate) errors.startDate = "Select a start date and time.";
  if (!form.endDate) errors.endDate = "Select an end date and time.";
  else if (form.startDate && new Date(form.endDate) <= new Date(form.startDate)) {
    errors.endDate = "End date must be after start date.";
  }

  return errors;
}

function ElectionManagement() {
  const { notify } = useToast();

  const { data, loading, error, reload } = useAsync(
    async (signal) => {
      const response = await api.get<{ data: Election[] }>("/elections", { signal });
      return Array.isArray(response.data?.data) ? response.data.data : [];
    },
    [],
    "Couldn't load elections."
  );

  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Election | null>(null);
  const [form, setForm] = useState<ElectionForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [saving, setSaving] = useState(false);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  const elections = useMemo(() => data ?? [], [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return elections.filter((election) => {
      if (filter === "active" && election.status !== "active") return false;
      if (
        filter === "pending_audit" &&
        !(election.status === "completed" && !election.resultsPublished)
      ) {
        return false;
      }
      if (
        filter === "draft_scheduled" &&
        election.status !== "draft" &&
        election.status !== "scheduled"
      ) {
        return false;
      }
      if (filter === "published" && !(election.status === "completed" && election.resultsPublished)) {
        return false;
      }
      if (!q) return true;
      return (
        election.title.toLowerCase().includes(q) ||
        (election.description ?? "").toLowerCase().includes(q) ||
        (election.targetClass ?? "").toLowerCase().includes(q) ||
        (election.targetSection ?? "").toLowerCase().includes(q)
      );
    });
  }, [elections, filter, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormErrors({});
    setSubmitError("");
    setFormOpen(true);
  };

  const openEdit = (election: Election) => {
    setEditing(election);
    setForm({
      title: election.title,
      description: election.description ?? "",
      startDate: toDateTimeLocal(election.startDate),
      endDate: toDateTimeLocal(election.endDate),
      targetClass: election.targetClass ?? "",
      targetSection: election.targetSection ?? "",
    });
    setFormErrors({});
    setSubmitError("");
    setFormOpen(true);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError("");
    const found = validateForm(form);
    setFormErrors(found);
    if (Object.keys(found).length > 0) return;

    const payload = {
      title: form.title.trim(),
      description: form.description.trim() || null,
      startDate: new Date(form.startDate).toISOString(),
      endDate: new Date(form.endDate).toISOString(),
      targetClass: form.targetClass.trim() || null,
      targetSection: form.targetSection.trim() || null,
    };

    setSaving(true);
    try {
      if (editing) {
        await api.patch(`/elections/${editing.id}`, payload);
        notify("success", "Election updated.");
      } else {
        await api.post("/elections", payload);
        notify("success", "Election created.");
      }
      setFormOpen(false);
      reload();
    } catch (err) {
      setSubmitError(getErrorMessage(err, "Could not save election."));
    } finally {
      setSaving(false);
    }
  };

  const runPendingAction = async () => {
    if (!pendingAction) return;
    setActionBusy(true);
    try {
      const { type, election } = pendingAction;
      if (type === "activate") {
        await api.patch(`/elections/${election.id}/activate`);
        notify("success", `"${election.title}" is now ACTIVE.`);
      } else if (type === "close") {
        await api.patch(`/elections/${election.id}/close`);
        notify(
          "success",
          `"${election.title}" closed. Results remain sealed pending audit and publication.`
        );
      } else if (type === "publish") {
        const res = await api.patch<{
          data?: { notificationsSent?: number };
        }>(`/elections/${election.id}/publish-results`);
        const sent = res.data?.data?.notificationsSent;
        notify(
          "success",
          sent !== undefined
            ? `Results published for "${election.title}" (${formatNumber(sent)} voter notifications sent).`
            : `Official results published for "${election.title}".`
        );
        announceNotificationsChanged();
      } else if (type === "delete") {
        await api.delete(`/elections/${election.id}`);
        notify("success", `"${election.title}" deleted.`);
      }
      setPendingAction(null);
      reload();
    } catch (err) {
      notify("error", getErrorMessage(err, "Action failed. Please try again."));
      setPendingAction(null);
    } finally {
      setActionBusy(false);
    }
  };

  const counts = useMemo(
    () => ({
      total: elections.length,
      active: elections.filter((e) => e.status === "active").length,
      pendingAudit: elections.filter((e) => e.status === "completed" && !e.resultsPublished).length,
      published: elections.filter((e) => e.status === "completed" && e.resultsPublished).length,
    }),
    [elections]
  );

  const confirmCopy = (() => {
    if (!pendingAction) return null;
    const title = pendingAction.election.title;
    switch (pendingAction.type) {
      case "activate":
        return {
          title: "Activate election?",
          confirmLabel: "Activate election",
          destructive: false,
          body: (
            <>
              <p>
                Activate <strong>{title}</strong> so eligible students can immediately cast their
                5-position ballots?
              </p>
              <p style={{ fontSize: 13, color: "var(--text-muted)" }}>
                All 5 canonical positions must have at least 2 candidates. Candidate tallies will
                remain sealed while polls are open.
              </p>
            </>
          ),
        };
      case "close":
        return {
          title: "Close voting?",
          confirmLabel: "Close election",
          destructive: true,
          body: (
            <>
              <p>
                Close voting for <strong>{title}</strong> now? Students will no longer be able to
                submit ballots.
              </p>
              <Alert tone="info">
                Results remain <strong>sealed (Pending Audit)</strong> until you explicitly publish
                official results.
              </Alert>
            </>
          ),
        };
      case "publish":
        return {
          title: "Publish official results?",
          confirmLabel: "Publish results",
          destructive: false,
          body: (
            <>
              <p>
                Unseal and publish the official per-position results for <strong>{title}</strong>?
              </p>
              <Alert tone="warning">
                Once published, all eligible voters will be notified and can view full candidate
                vote counts and winners.
              </Alert>
            </>
          ),
        };
      case "delete":
        return {
          title: "Delete draft election?",
          confirmLabel: "Delete election",
          destructive: true,
          body: (
            <p>
              Permanently delete draft election <strong>{title}</strong> and its candidates? This
              cannot be undone.
            </p>
          ),
        };
    }
  })();

  return (
    <div className="vg-stack">
      <PageHeader
        title="Election Management"
        description="Create, schedule, activate, close, and officially publish university elections."
        actions={
          <>
            <Button
              variant="secondary"
              icon={<RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" />}
              onClick={reload}
              loading={loading}
            >
              Refresh
            </Button>
            <Button icon={<Plus size={16} strokeWidth={2} aria-hidden="true" />} onClick={openCreate}>
              New Election
            </Button>
          </>
        }
      />

      {error && (
        <Alert tone="error" title="Couldn't load elections" onRetry={reload}>
          {error}
        </Alert>
      )}

      {loading && !data ? (
        <Skeleton variant="card" rows={1} />
      ) : (
        <div className="vg-grid">
          <div className="vg-card vg-kpi vg-col-3">
            <span className="vg-kpi-label">Total Elections</span>
            <span className="vg-kpi-value">{formatNumber(counts.total)}</span>
          </div>
          <div className="vg-card vg-kpi vg-col-3">
            <span className="vg-kpi-label">Active Now</span>
            <span className="vg-kpi-value">{formatNumber(counts.active)}</span>
          </div>
          <div className="vg-card vg-kpi vg-col-3">
            <span className="vg-kpi-label">Pending Audit (Sealed)</span>
            <span className="vg-kpi-value">{formatNumber(counts.pendingAudit)}</span>
          </div>
          <div className="vg-card vg-kpi vg-col-3">
            <span className="vg-kpi-label">Published Results</span>
            <span className="vg-kpi-value">{formatNumber(counts.published)}</span>
          </div>
        </div>
      )}

      <section className="vg-card" aria-labelledby="elections-list-heading">
        <div className="vg-card-head">
          <h2 id="elections-list-heading">All Elections</h2>
          <div className="vg-row">
            <div style={{ position: "relative", width: 260 }}>
              <Search
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
                style={{
                  position: "absolute",
                  left: 12,
                  top: "50%",
                  transform: "translateY(-50%)",
                  color: "var(--text-muted)",
                  pointerEvents: "none",
                }}
              />
              <input
                type="search"
                className="vg-input"
                style={{ height: 36, paddingLeft: 36 }}
                placeholder="Search title or class…"
                aria-label="Search elections"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>
        </div>

        <div style={{ padding: "0 24px" }}>
          <div className="vg-tabs" role="tablist" aria-label="Filter elections by status">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                className="vg-tab"
                aria-selected={filter === item.id}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {loading && !data ? (
          <div className="vg-card-body">
            <Skeleton rows={5} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title={elections.length === 0 ? "No elections yet" : "No matching elections"}
            hint={
              elections.length === 0
                ? "Create your first election, add candidates across all 5 positions, and activate it."
                : "Try clearing the search query or choosing another status tab."
            }
            action={
              elections.length === 0 ? (
                <Button className="vg-mt-2" onClick={openCreate}>
                  Create election
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  className="vg-mt-2"
                  onClick={() => {
                    setFilter("all");
                    setSearch("");
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          />
        ) : (
          <div className="vg-table-wrap">
            <table className="vg-table">
              <caption className="vg-sr-only">Elections roster and lifecycle controls</caption>
              <thead>
                <tr>
                  <th scope="col">Election</th>
                  <th scope="col">Audience</th>
                  <th scope="col">Schedule</th>
                  <th scope="col">Status</th>
                  <th scope="col">Results</th>
                  <th scope="col" className="num">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((election) => {
                  const canEdit =
                    election.status === "draft" ||
                    election.status === "scheduled" ||
                    election.status === "active";
                  const canDelete = election.status === "draft";
                  const canActivate =
                    election.status === "draft" || election.status === "scheduled";
                  const canClose = election.status === "active";
                  const canPublish =
                    election.status === "completed" && !election.resultsPublished;

                  return (
                    <tr key={election.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{election.title}</div>
                        <span className="vg-cell-sub">
                          {election.description || "No description"}
                        </span>
                      </td>
                      <td>{audienceLabel(election)}</td>
                      <td className="num" style={{ fontSize: 13, whiteSpace: "nowrap" }}>
                        <div>{formatDateTime(election.startDate)}</div>
                        <span className="vg-cell-sub">→ {formatDateTime(election.endDate)}</span>
                      </td>
                      <td>
                        <StatusBadge election={election} />
                      </td>
                      <td>
                        {election.resultsPublished ? (
                          <span
                            className="vg-row"
                            style={{ gap: 6, color: "var(--success-text)", fontWeight: 600, fontSize: 13 }}
                          >
                            <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
                            Published
                          </span>
                        ) : (
                          <span
                            className="vg-row"
                            style={{ gap: 6, color: "var(--text-muted)", fontWeight: 500, fontSize: 13 }}
                          >
                            <Lock size={14} strokeWidth={1.5} aria-hidden="true" />
                            Sealed
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="vg-actions">
                          {canEdit && (
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={<Pencil size={14} strokeWidth={1.5} aria-hidden="true" />}
                              onClick={() => openEdit(election)}
                            >
                              Edit
                            </Button>
                          )}
                          {canActivate && (
                            <Button
                              size="sm"
                              icon={<Play size={14} strokeWidth={1.5} aria-hidden="true" />}
                              onClick={() => setPendingAction({ type: "activate", election })}
                            >
                              Activate
                            </Button>
                          )}
                          {canClose && (
                            <Button
                              variant="danger"
                              size="sm"
                              icon={<Square size={14} strokeWidth={1.5} aria-hidden="true" />}
                              onClick={() => setPendingAction({ type: "close", election })}
                            >
                              Close
                            </Button>
                          )}
                          {canPublish && (
                            <Button
                              size="sm"
                              icon={<Trophy size={14} strokeWidth={1.5} aria-hidden="true" />}
                              onClick={() => setPendingAction({ type: "publish", election })}
                            >
                              Publish Results
                            </Button>
                          )}
                          {election.resultsPublished && (
                            <Link
                              to="/admin/results"
                              className="vg-btn vg-btn--secondary vg-btn--sm"
                            >
                              View Results
                            </Link>
                          )}
                          {canDelete && (
                            <Button
                              variant="danger"
                              size="sm"
                              aria-label={`Delete ${election.title}`}
                              icon={<Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />}
                              onClick={() => setPendingAction({ type: "delete", election })}
                            >
                              Delete
                            </Button>
                          )}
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

      <Modal
        open={formOpen}
        wide
        title={editing ? "Edit Election" : "Create New Election"}
        onClose={() => (saving ? undefined : setFormOpen(false))}
      >
        <form onSubmit={handleSave} noValidate className="vg-stack" style={{ gap: 16 }}>
          {submitError && <Alert tone="error">{submitError}</Alert>}

          <FormField label="Election title" error={formErrors.title} required>
            <input
              type="text"
              className="vg-input"
              placeholder="e.g. Fall 2026 Student Council General Election"
              value={form.title}
              onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
            />
          </FormField>

          <FormField label="Description" error={formErrors.description}>
            <textarea
              className="vg-textarea"
              rows={3}
              placeholder="Scope, rules, and instructions for voters…"
              value={form.description}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, description: event.target.value }))
              }
            />
          </FormField>

          <div className="vg-form-grid">
            <FormField label="Start date & time" error={formErrors.startDate} required>
              <input
                type="datetime-local"
                className="vg-input"
                value={form.startDate}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, startDate: event.target.value }))
                }
              />
            </FormField>

            <FormField label="End date & time" error={formErrors.endDate} required>
              <input
                type="datetime-local"
                className="vg-input"
                value={form.endDate}
                onChange={(event) => setForm((prev) => ({ ...prev, endDate: event.target.value }))}
              />
            </FormField>

            <FormField
              label="Target class"
              hint="Leave empty for a campus-wide election."
            >
              <input
                type="text"
                className="vg-input"
                placeholder="e.g. BSCS"
                value={form.targetClass}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, targetClass: event.target.value }))
                }
              />
            </FormField>

            <FormField
              label="Target section"
              hint="Leave empty to include all sections of the class."
            >
              <input
                type="text"
                className="vg-input"
                placeholder="e.g. A"
                value={form.targetSection}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, targetSection: event.target.value }))
                }
              />
            </FormField>
          </div>

          <Alert tone="info">
            <strong>Eligible audience:</strong>{" "}
            {audienceLabel({ targetClass: form.targetClass, targetSection: form.targetSection })}
          </Alert>

          <div className="vg-row" style={{ justifyContent: "flex-end", paddingTop: 8 }}>
            <Button
              variant="secondary"
              disabled={saving}
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {editing ? "Save changes" : "Create election"}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingAction && confirmCopy)}
        title={confirmCopy?.title ?? ""}
        confirmLabel={confirmCopy?.confirmLabel ?? "Confirm"}
        destructive={confirmCopy?.destructive}
        loading={actionBusy}
        onConfirm={runPendingAction}
        onCancel={() => setPendingAction(null)}
      >
        {confirmCopy?.body}
      </ConfirmDialog>
    </div>
  );
}

export default ElectionManagement;
