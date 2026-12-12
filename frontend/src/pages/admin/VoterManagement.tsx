import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, Search, UserCheck, UserX } from "lucide-react";

import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import ConfirmDialog from "../../components/ui/ConfirmDialog";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import Skeleton from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/toast-context";
import StatusBadge from "../../components/vms/StatusBadge";
import { useAsync } from "../../hooks/useAsync";
import api, { getErrorMessage } from "../../services/api";
import type { Student } from "../../types/api";
import { formatDate, formatNumber } from "../../utils/format";

interface Voter extends Student {
  isActive: boolean;
  createdAt?: string | null;
}

type StatusFilter = "all" | "active" | "inactive";

function VoterManagement() {
  const { notify } = useToast();

  const [search, setSearch] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [sectionFilter, setSectionFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [pendingToggle, setPendingToggle] = useState<Voter | null>(null);
  const [updating, setUpdating] = useState(false);

  const votersState = useAsync<Voter[]>(
    async (signal) => {
      const response = await api.get<{ data?: Voter[] }>("/users/voters", { signal });
      const data = response.data.data;
      if (!Array.isArray(data)) {
        throw new Error("Unexpected response received from server.");
      }
      return data;
    },
    [],
    "Unable to load voters."
  );

  const voters = useMemo(() => votersState.data ?? [], [votersState.data]);

  const classOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const voter of voters) {
      if (voter.className?.trim()) unique.add(voter.className.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [voters]);

  const sectionOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const voter of voters) {
      if (classFilter && voter.className?.trim() !== classFilter) continue;
      if (voter.section?.trim()) unique.add(voter.section.trim());
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [voters, classFilter]);

  const effectiveSection = sectionOptions.includes(sectionFilter) ? sectionFilter : "";

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return voters.filter((voter) => {
      if (classFilter && (voter.className?.trim() ?? "") !== classFilter) return false;
      if (effectiveSection && (voter.section?.trim() ?? "") !== effectiveSection) return false;
      if (statusFilter === "active" && !voter.isActive) return false;
      if (statusFilter === "inactive" && voter.isActive) return false;
      if (!query) return true;
      return [voter.fullName, voter.rollNumber, voter.email, voter.className, voter.section]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [voters, search, classFilter, effectiveSection, statusFilter]);

  const activeCount = voters.filter((voter) => voter.isActive).length;
  const inactiveCount = voters.length - activeCount;

  const hasActiveFilters = Boolean(
    search.trim() || classFilter || effectiveSection || statusFilter !== "all"
  );

  const clearFilters = () => {
    setSearch("");
    setClassFilter("");
    setSectionFilter("");
    setStatusFilter("all");
  };

  const confirmStatusToggle = async () => {
    if (!pendingToggle) return;
    const nextActive = !pendingToggle.isActive;
    setUpdating(true);
    try {
      await api.patch(`/users/${pendingToggle.id}/status`, { isActive: nextActive });
      notify(
        "success",
        `${pendingToggle.fullName}'s account was ${nextActive ? "activated" : "deactivated"}.`
      );
      setPendingToggle(null);
      votersState.reload();
    } catch (error) {
      notify("error", getErrorMessage(error, "Unable to update voter status."));
    } finally {
      setUpdating(false);
    }
  };

  const renderBody = () => {
    if (votersState.loading && !votersState.data) {
      return (
        <div className="vg-card-body">
          <Skeleton rows={6} />
        </div>
      );
    }

    if (votersState.error && !votersState.data) {
      return (
        <div className="vg-card-body">
          <Alert tone="error" title="Could not load voters" onRetry={votersState.reload}>
            {votersState.error}
          </Alert>
        </div>
      );
    }

    if (voters.length === 0) {
      return (
        <EmptyState
          title="No voters in the roster"
          hint="Add approved students so they appear in the voter roster and can participate in elections."
          action={
            <Link to="/admin/students" className="vg-btn">
              Manage students
            </Link>
          }
        />
      );
    }

    if (filtered.length === 0) {
      return (
        <EmptyState
          title="No voters match your filters"
          hint="Try adjusting the search text, class, section or status filter."
          action={
            <Button variant="secondary" onClick={clearFilters}>
              Clear filters
            </Button>
          }
        />
      );
    }

    return (
      <div className="vg-table-wrap">
        <table className="vg-table">
          <thead>
            <tr>
              <th scope="col">Voter</th>
              <th scope="col">Class</th>
              <th scope="col">Section</th>
              <th scope="col">Registered</th>
              <th scope="col">Status</th>
              <th scope="col" className="num">
                Action
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((voter) => {
              const subtitle = [voter.rollNumber, voter.email].filter(Boolean).join(" · ");
              return (
                <tr key={voter.id}>
                  <td>
                    <strong>{voter.fullName}</strong>
                    {subtitle && <span className="vg-cell-sub">{subtitle}</span>}
                  </td>
                  <td>{voter.className || "—"}</td>
                  <td>{voter.section || "—"}</td>
                  <td style={{ fontVariantNumeric: "tabular-nums" }}>
                    {formatDate(voter.createdAt)}
                  </td>
                  <td>
                    <StatusBadge
                      tone={voter.isActive ? "active" : "neutral"}
                      label={voter.isActive ? "Active" : "Inactive"}
                    />
                  </td>
                  <td>
                    <div className="vg-actions">
                      {voter.isActive ? (
                        <Button
                          variant="danger"
                          size="sm"
                          icon={<UserX size={20} strokeWidth={1.5} />}
                          onClick={() => setPendingToggle(voter)}
                          aria-label={`Deactivate ${voter.fullName}`}
                        >
                          Deactivate
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<UserCheck size={20} strokeWidth={1.5} />}
                          onClick={() => setPendingToggle(voter)}
                          aria-label={`Activate ${voter.fullName}`}
                        >
                          Activate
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
    );
  };

  const showControls = voters.length > 0;
  const nextWillActivate = pendingToggle ? !pendingToggle.isActive : false;

  return (
    <>
      <PageHeader
        title="Voter Roster"
        description="Review registered voters by class and section, and activate or deactivate voter eligibility."
        actions={
          <Button
            variant="secondary"
            icon={<RefreshCw size={20} strokeWidth={1.5} />}
            loading={votersState.loading && Boolean(votersState.data)}
            onClick={votersState.reload}
          >
            Refresh
          </Button>
        }
      />

      <div className="vg-stack">
        {showControls && (
          <div className="vg-grid">
            <div className="vg-card vg-kpi vg-col-4">
              <span className="vg-kpi-label">Total voters</span>
              <span className="vg-kpi-value">{formatNumber(voters.length)}</span>
            </div>
            <div className="vg-card vg-kpi vg-col-4">
              <span className="vg-kpi-label">Active voters</span>
              <span className="vg-kpi-value">{formatNumber(activeCount)}</span>
            </div>
            <div className="vg-card vg-kpi vg-col-4">
              <span className="vg-kpi-label">Inactive voters</span>
              <span className="vg-kpi-value">{formatNumber(inactiveCount)}</span>
            </div>
          </div>
        )}

        {votersState.error && votersState.data && (
          <Alert tone="error" title="Could not refresh voters" onRetry={votersState.reload}>
            {votersState.error}
          </Alert>
        )}

        <section className="vg-card" aria-label="Registered voters">
          {showControls && (
            <div className="vg-card-head">
              <div style={{ position: "relative", flex: "1 1 240px", maxWidth: 360 }}>
                <Search className="vg-search-icon" size={20} strokeWidth={1.5} aria-hidden="true" />
                <input
                  className="vg-input"
                  style={{ paddingLeft: 40 }}
                  type="search"
                  placeholder="Search name, roll number, email…"
                  aria-label="Search voters"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <div className="vg-row">
                <select
                  className="vg-select"
                  style={{ width: "auto" }}
                  aria-label="Filter by class"
                  value={classFilter}
                  onChange={(event) => setClassFilter(event.target.value)}
                >
                  <option value="">All classes</option>
                  {classOptions.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <select
                  className="vg-select"
                  style={{ width: "auto" }}
                  aria-label="Filter by section"
                  value={effectiveSection}
                  onChange={(event) => setSectionFilter(event.target.value)}
                >
                  <option value="">All sections</option>
                  {sectionOptions.map((item) => (
                    <option key={item} value={item}>
                      Section {item}
                    </option>
                  ))}
                </select>
                <select
                  className="vg-select"
                  style={{ width: "auto" }}
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
                >
                  <option value="all">All statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
                {hasActiveFilters && (
                  <Button variant="link" size="sm" onClick={clearFilters}>
                    Clear
                  </Button>
                )}
              </div>
            </div>
          )}
          {renderBody()}
        </section>
      </div>

      <ConfirmDialog
        open={pendingToggle !== null}
        title={nextWillActivate ? "Activate voter?" : "Deactivate voter?"}
        confirmLabel={nextWillActivate ? "Activate voter" : "Deactivate voter"}
        destructive={!nextWillActivate}
        loading={updating}
        onConfirm={confirmStatusToggle}
        onCancel={() => setPendingToggle(null)}
      >
        <p>
          {nextWillActivate
            ? `${pendingToggle?.fullName} will be allowed to sign in and vote in eligible elections.`
            : `${pendingToggle?.fullName} will be blocked from signing in or voting until reactivated.`}
        </p>
      </ConfirmDialog>
    </>
  );
}

export default VoterManagement;
