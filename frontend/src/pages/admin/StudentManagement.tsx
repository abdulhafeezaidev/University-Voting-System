import { useMemo, useState, type FormEvent } from "react";
import { CheckCheck, Pencil, Plus, Search, UserCheck, UserX } from "lucide-react";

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
import type { Student } from "../../types/api";
import { formatNumber } from "../../utils/format";

const FORM_ID = "student-form";
const MIN_ACCESS_CODE = 6;

type StatusFilter = "all" | "active" | "inactive";

interface FormState {
  fullName: string;
  rollNumber: string;
  className: string;
  section: string;
  accessCode: string;
}

type FormErrors = Partial<Record<keyof FormState, string>>;

const emptyForm: FormState = {
  fullName: "",
  rollNumber: "",
  className: "",
  section: "",
  accessCode: "",
};

function StudentManagement() {
  const { notify } = useToast();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Student | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState<Student | null>(null);
  const [toggleBusy, setToggleBusy] = useState(false);
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [approveAllOpen, setApproveAllOpen] = useState(false);
  const [approveAllBusy, setApproveAllBusy] = useState(false);

  const students = useAsync<Student[]>(
    async (signal) => {
      const response = await api.get<{ data?: Student[] }>("/users/students", { signal });
      return response.data.data ?? [];
    },
    [],
    "Unable to load students."
  );

  const list = useMemo(() => students.data ?? [], [students.data]);
  const activeCount = list.filter((student) => student.isActive !== false).length;
  const pendingCount = list.length - activeCount;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return list.filter((student) => {
      const active = student.isActive !== false;
      if (statusFilter === "active" && !active) return false;
      if (statusFilter === "inactive" && active) return false;
      if (!query) return true;
      return [student.fullName, student.rollNumber, student.className, student.section]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query));
    });
  }, [list, search, statusFilter]);

  const openModal = (student: Student | null) => {
    setEditing(student);
    setErrors({});
    setForm(
      student
        ? {
            fullName: student.fullName,
            rollNumber: student.rollNumber ?? "",
            className: student.className ?? "",
            section: student.section ?? "",
            accessCode: "",
          }
        : emptyForm
    );
    setModalOpen(true);
  };

  const closeModal = () => {
    if (!saving) setModalOpen(false);
  };

  const updateForm = (key: keyof FormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const name = form.fullName.trim();
    if (name.length < 3) next.fullName = "Enter a name of at least 3 characters.";
    if (!editing && !form.rollNumber.trim()) next.rollNumber = "Enter the roll number.";
    if (!form.className.trim()) next.className = "Enter the class.";
    if (!form.section.trim()) next.section = "Enter the section.";
    if (!editing && form.accessCode.length < MIN_ACCESS_CODE) {
      next.accessCode = `Access code must be at least ${MIN_ACCESS_CODE} characters.`;
    } else if (editing && form.accessCode && form.accessCode.length < MIN_ACCESS_CODE) {
      next.accessCode = `A new access code must be at least ${MIN_ACCESS_CODE} characters.`;
    }
    return next;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSaving(true);
    try {
      if (editing) {
        const payload: Record<string, string> = {
          fullName: form.fullName.trim(),
          className: form.className.trim(),
          section: form.section.trim(),
        };
        if (form.accessCode) payload.accessCode = form.accessCode;
        await api.patch(`/users/students/${editing.id}`, payload);
        notify("success", form.accessCode ? "Student updated and access code reset." : "Student updated.");
      } else {
        await api.post("/users/students", {
          fullName: form.fullName.trim(),
          rollNumber: form.rollNumber.trim(),
          className: form.className.trim(),
          section: form.section.trim(),
          accessCode: form.accessCode,
        });
        notify("success", "Student added.");
      }
      setModalOpen(false);
      students.reload();
    } catch (error) {
      notify("error", getErrorMessage(error, "Unable to save the student. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  const setActive = async (student: Student, isActive: boolean) => {
    if (isActive) setActivatingId(student.id);
    else setToggleBusy(true);
    try {
      await api.patch(`/users/students/${student.id}`, { isActive });
      notify("success", `${student.fullName} was ${isActive ? "activated" : "deactivated"}.`);
      setToggling(null);
      students.reload();
    } catch (error) {
      notify("error", getErrorMessage(error, "Unable to update the student."));
    } finally {
      setToggleBusy(false);
      setActivatingId(null);
    }
  };

  const approveAllPending = async () => {
    setApproveAllBusy(true);
    try {
      const response = await api.post<{ message?: string; data?: { approvedCount: number } }>(
        "/users/students/approve-all",
        {}
      );
      const count = response.data.data?.approvedCount ?? pendingCount;
      notify("success", response.data.message || `Approved ${count} pending students.`);
      setApproveAllOpen(false);
      students.reload();
    } catch (error) {
      notify("error", getErrorMessage(error, "Unable to approve pending students."));
    } finally {
      setApproveAllBusy(false);
    }
  };

  const addButton = (
    <div className="vg-row" style={{ gap: 8 }}>
      {pendingCount > 0 && (
        <Button
          variant="secondary"
          icon={<CheckCheck size={20} strokeWidth={1.5} />}
          onClick={() => setApproveAllOpen(true)}
        >
          Approve all pending ({pendingCount})
        </Button>
      )}
      <Button icon={<Plus size={20} strokeWidth={1.5} />} onClick={() => openModal(null)}>
        Add student
      </Button>
    </div>
  );

  const renderBody = () => {
    if (students.loading && !students.data) {
      return (
        <div className="vg-card-body">
          <Skeleton rows={6} />
        </div>
      );
    }

    if (students.error && !students.data) {
      return (
        <div className="vg-card-body">
          <Alert tone="error" title="Could not load students" onRetry={students.reload}>
            {students.error}
          </Alert>
        </div>
      );
    }

    if (list.length === 0) {
      return (
        <EmptyState
          title="No students yet"
          hint="Add approved students so they can sign in with their roll number and access code."
          action={addButton}
        />
      );
    }

    if (filtered.length === 0) {
      return (
        <EmptyState
          title="No students match your filters"
          hint="Try a different search term or status."
          action={
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
            >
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
              <th scope="col">Student</th>
              <th scope="col">Class</th>
              <th scope="col">Section</th>
              <th scope="col">Status</th>
              <th scope="col" className="num">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((student) => {
              const active = student.isActive !== false;
              return (
                <tr key={student.id}>
                  <td>
                    <strong>{student.fullName}</strong>
                    <span className="vg-cell-sub">{student.rollNumber ?? "—"}</span>
                  </td>
                  <td>{student.className || "—"}</td>
                  <td>{student.section || "—"}</td>
                  <td>
                    <StatusBadge
                      tone={active ? "active" : "pending"}
                      label={active ? "Approved" : "Pending / Inactive"}
                    />
                  </td>
                  <td>
                    <div className="vg-actions">
                      <Button
                        variant="secondary"
                        size="sm"
                        icon={<Pencil size={20} strokeWidth={1.5} />}
                        onClick={() => openModal(student)}
                        aria-label={`Edit ${student.fullName}`}
                      >
                        Edit
                      </Button>
                      {active ? (
                        <Button
                          variant="danger"
                          size="sm"
                          icon={<UserX size={20} strokeWidth={1.5} />}
                          onClick={() => setToggling(student)}
                          aria-label={`Deactivate ${student.fullName}`}
                        >
                          Deactivate
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          icon={<UserCheck size={20} strokeWidth={1.5} />}
                          loading={activatingId === student.id}
                          onClick={() => setActive(student, true)}
                          aria-label={`Approve ${student.fullName}`}
                        >
                          Approve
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

  const showControls = list.length > 0;

  return (
    <>
      <PageHeader
        title="Student Management"
        description="Add approved students, edit their details, reset access codes and control who can sign in."
        actions={showControls ? addButton : undefined}
      />

      <div className="vg-stack">
        {showControls && (
          <div className="vg-grid">
            <div className="vg-card vg-kpi vg-col-4">
              <span className="vg-kpi-label">Total students</span>
              <span className="vg-kpi-value">{formatNumber(list.length)}</span>
            </div>
            <div className="vg-card vg-kpi vg-col-4">
              <span className="vg-kpi-label">Active</span>
              <span className="vg-kpi-value">{formatNumber(activeCount)}</span>
            </div>
            <div className="vg-card vg-kpi vg-col-4">
              <span className="vg-kpi-label">Pending / Inactive</span>
              <span className="vg-kpi-value">{formatNumber(pendingCount)}</span>
            </div>
          </div>
        )}

        {students.error && students.data && (
          <Alert tone="error" title="Could not refresh students" onRetry={students.reload}>
            {students.error}
          </Alert>
        )}

        <section className="vg-card" aria-label="Students">
          {showControls && (
            <div className="vg-card-head">
              <div style={{ position: "relative", flex: "1 1 240px", maxWidth: 360 }}>
                <Search className="vg-search-icon" size={20} strokeWidth={1.5} aria-hidden="true" />
                <input
                  className="vg-input"
                  style={{ paddingLeft: 40 }}
                  type="search"
                  placeholder="Search name, roll number, class…"
                  aria-label="Search students"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <select
                className="vg-select"
                style={{ width: "auto" }}
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}
              >
                <option value="all">All statuses</option>
                <option value="active">Approved</option>
                <option value="inactive">Pending / Inactive</option>
              </select>
            </div>
          )}
          {renderBody()}
        </section>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? "Edit student" : "Add student"}
        onClose={closeModal}
        wide
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form={FORM_ID} loading={saving}>
              {editing ? "Save changes" : "Add student"}
            </Button>
          </>
        }
      >
        <form id={FORM_ID} onSubmit={onSubmit} noValidate>
          <div className="vg-form-grid">
            <FormField label="Full name" required error={errors.fullName}>
              <input
                className="vg-input"
                value={form.fullName}
                maxLength={100}
                autoComplete="off"
                onChange={(event) => updateForm("fullName", event.target.value)}
              />
            </FormField>
            <FormField
              label="Roll number"
              required={!editing}
              error={errors.rollNumber}
              hint={editing ? "Roll numbers cannot be changed." : undefined}
            >
              <input
                className="vg-input"
                value={form.rollNumber}
                maxLength={50}
                placeholder="e.g. BSCS-001"
                autoComplete="off"
                disabled={Boolean(editing)}
                onChange={(event) => updateForm("rollNumber", event.target.value)}
              />
            </FormField>
            <FormField label="Class" required error={errors.className}>
              <input
                className="vg-input"
                value={form.className}
                placeholder="e.g. BSCS"
                autoComplete="off"
                onChange={(event) => updateForm("className", event.target.value)}
              />
            </FormField>
            <FormField label="Section" required error={errors.section}>
              <input
                className="vg-input"
                value={form.section}
                placeholder="e.g. A"
                autoComplete="off"
                onChange={(event) => updateForm("section", event.target.value)}
              />
            </FormField>
            <FormField
              label={editing ? "Reset access code" : "Access code"}
              className="vg-span-2"
              required={!editing}
              error={errors.accessCode}
              hint={
                editing
                  ? `Leave blank to keep the current code. New codes need at least ${MIN_ACCESS_CODE} characters.`
                  : `At least ${MIN_ACCESS_CODE} characters. Share it with the student securely.`
              }
            >
              <input
                className="vg-input"
                value={form.accessCode}
                autoComplete="off"
                onChange={(event) => updateForm("accessCode", event.target.value)}
              />
            </FormField>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={toggling !== null}
        title="Deactivate student?"
        confirmLabel="Deactivate"
        destructive
        loading={toggleBusy}
        onConfirm={() => toggling && setActive(toggling, false)}
        onCancel={() => setToggling(null)}
      >
        <p>
          {toggling?.fullName} will no longer be able to sign in or vote until the account is
          reactivated.
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={approveAllOpen}
        title={`Approve all ${pendingCount} pending student${pendingCount === 1 ? "" : "s"}?`}
        confirmLabel="Approve all"
        loading={approveAllBusy}
        onConfirm={approveAllPending}
        onCancel={() => setApproveAllOpen(false)}
      >
        <p>
          All {pendingCount} pending student registration{pendingCount === 1 ? "" : "s"} will be
          activated immediately and allowed to sign in and cast ballots.
        </p>
      </ConfirmDialog>
    </>
  );
}

export default StudentManagement;
