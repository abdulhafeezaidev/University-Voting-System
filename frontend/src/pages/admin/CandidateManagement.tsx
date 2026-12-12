import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Pencil, Plus, Trash2 } from "lucide-react";

import Alert from "../../components/ui/Alert";
import Avatar from "../../components/ui/Avatar";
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
import { POSITIONS, type Candidate, type Election } from "../../types/api";
import { electionBadge, formatNumber } from "../../utils/format";

const MAX_PER_POSITION = 3;
const MIN_PER_POSITION = 2;
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const FORM_ID = "candidate-form";

type ImageMode = "upload" | "url";

interface FormState {
  fullName: string;
  position: string;
  manifesto: string;
  imageMode: ImageMode;
  imageUrl: string;
}

interface FormErrors {
  fullName?: string;
  position?: string;
  manifesto?: string;
  image?: string;
}

interface PickedFile {
  file: File;
  previewUrl: string;
}

interface CandidateList {
  electionId: string;
  items: Candidate[];
}

const emptyForm: FormState = {
  fullName: "",
  position: "",
  manifesto: "",
  imageMode: "upload",
  imageUrl: "",
};

function isHttpsUrl(value: string): boolean {
  if (!/^https:\/\//i.test(value)) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function CandidateManagement() {
  const { notify } = useToast();

  const [chosenElectionId, setChosenElectionId] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Candidate | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [errors, setErrors] = useState<FormErrors>({});
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Candidate | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const elections = useAsync<Election[]>(
    async (signal) => {
      const response = await api.get<{ data?: Election[] }>("/elections", { signal });
      return response.data.data ?? [];
    },
    [],
    "Unable to load elections."
  );

  const electionList = elections.data ?? [];
  const electionId = electionList.some((item) => item.id === chosenElectionId)
    ? chosenElectionId
    : (electionList[0]?.id ?? "");
  const election = electionList.find((item) => item.id === electionId) ?? null;
  const canEdit = election?.status === "draft" || election?.status === "scheduled";

  const candidatesState = useAsync<CandidateList>(
    async (signal) => {
      if (!electionId) return { electionId: "", items: [] };
      const response = await api.get<{ data?: Candidate[] }>(
        `/candidates/election/${electionId}`,
        { signal }
      );
      return { electionId, items: response.data.data ?? [] };
    },
    [electionId],
    "Unable to load candidates."
  );

  const candidates =
    candidatesState.data && candidatesState.data.electionId === electionId
      ? candidatesState.data.items
      : null;
  const candidatesLoading =
    Boolean(electionId) && (candidatesState.loading || (candidates === null && !candidatesState.error));

  const countFor = (position: string, ignoreId?: string) =>
    (candidates ?? []).filter((item) => item.position === position && item.id !== ignoreId).length;

  const clearPicked = () => {
    if (picked) URL.revokeObjectURL(picked.previewUrl);
    setPicked(null);
  };

  const openModal = (candidate: Candidate | null, position = "") => {
    clearPicked();
    setEditing(candidate);
    setErrors({});
    setForm(
      candidate
        ? {
            fullName: candidate.fullName,
            position: candidate.position,
            manifesto: candidate.manifesto ?? "",
            imageMode: "upload",
            imageUrl: candidate.imageUrl && isHttpsUrl(candidate.imageUrl) ? candidate.imageUrl : "",
          }
        : { ...emptyForm, position }
    );
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    clearPicked();
    setModalOpen(false);
  };

  const updateForm = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key === "imageUrl" || key === "imageMode" ? "image" : key]: undefined }));
  };

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      clearPicked();
      return;
    }
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      clearPicked();
      event.target.value = "";
      setErrors((current) => ({ ...current, image: "Only JPG, PNG or WebP images are allowed." }));
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      clearPicked();
      event.target.value = "";
      setErrors((current) => ({ ...current, image: "Image must be 2 MB or smaller." }));
      return;
    }
    setErrors((current) => ({ ...current, image: undefined }));
    if (picked) URL.revokeObjectURL(picked.previewUrl);
    setPicked({ file, previewUrl: URL.createObjectURL(file) });
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    const name = form.fullName.trim();
    if (name.length < 3) next.fullName = "Enter a name of at least 3 characters.";
    else if (name.length > 100) next.fullName = "Name must be 100 characters or fewer.";
    if (!form.position) next.position = "Select a position.";
    else if (countFor(form.position, editing?.id) >= MAX_PER_POSITION) {
      next.position = `${form.position} already has ${MAX_PER_POSITION} candidates.`;
    }
    if (form.manifesto.length > 5000) next.manifesto = "Manifesto must be 5000 characters or fewer.";
    if (form.imageMode === "url" && form.imageUrl.trim() && !isHttpsUrl(form.imageUrl.trim())) {
      next.image = "Image URL must start with https://";
    }
    return next;
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!election || !canEdit) return;

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    const payload: Record<string, string> = {
      fullName: form.fullName.trim(),
      position: form.position,
      manifesto: form.manifesto.trim(),
    };
    const urlValue = form.imageUrl.trim();
    if (form.imageMode === "url" && urlValue && urlValue !== editing?.imageUrl) {
      payload.imageUrl = urlValue;
    }

    setSaving(true);
    let savedId: string | null = null;
    try {
      if (editing) {
        await api.patch(`/candidates/${editing.id}`, payload);
        savedId = editing.id;
      } else {
        const response = await api.post<{ data?: { id: string } }>(
          `/candidates/election/${election.id}`,
          payload
        );
        savedId = response.data.data?.id ?? null;
      }

      if (form.imageMode === "upload" && picked && savedId) {
        const body = new FormData();
        body.append("image", picked.file);
        try {
          await api.patch(`/candidates/${savedId}/image`, body, {
            headers: { "Content-Type": "multipart/form-data" },
          });
        } catch (uploadError) {
          notify(
            "error",
            `Candidate saved, but the photo upload failed: ${getErrorMessage(uploadError, "Please try again.")}`
          );
          clearPicked();
          setModalOpen(false);
          candidatesState.reload();
          return;
        }
      }

      notify("success", editing ? "Candidate updated." : "Candidate added.");
      clearPicked();
      setModalOpen(false);
      candidatesState.reload();
    } catch (error) {
      notify("error", getErrorMessage(error, "Unable to save the candidate. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    try {
      await api.delete(`/candidates/${deleting.id}`);
      notify("success", `${deleting.fullName} was removed.`);
      setDeleting(null);
      candidatesState.reload();
    } catch (error) {
      notify("error", getErrorMessage(error, "Unable to delete the candidate."));
    } finally {
      setDeleteBusy(false);
    }
  };

  const grouped: { position: string; items: Candidate[] }[] = POSITIONS.map((position) => ({
    position,
    items: (candidates ?? []).filter((item) => item.position === position),
  }));
  const known = new Set<string>(POSITIONS);
  const others = (candidates ?? []).filter((item) => !known.has(item.position));
  if (others.length > 0) grouped.push({ position: "Other", items: others });

  const previewSrc = picked?.previewUrl ?? null;
  const urlPreview =
    form.imageMode === "url" && isHttpsUrl(form.imageUrl.trim()) ? form.imageUrl.trim() : null;

  const addAction = (
    <Button
      icon={<Plus size={20} strokeWidth={1.5} />}
      onClick={() => openModal(null)}
      disabled={!canEdit}
    >
      Add candidate
    </Button>
  );

  const renderBody = () => {
    if (elections.loading && !elections.data) return <Skeleton variant="card" rows={3} />;

    if (elections.error && !elections.data) {
      return (
        <Alert tone="error" title="Could not load elections" onRetry={elections.reload}>
          {elections.error}
        </Alert>
      );
    }

    if (electionList.length === 0) {
      return (
        <div className="vg-card">
          <EmptyState
            title="No elections yet"
            hint="Create an election first, then add candidates to each of the five positions."
            action={
              <Link to="/admin/elections" className="vg-btn">
                Go to elections
              </Link>
            }
          />
        </div>
      );
    }

    return (
      <div className="vg-stack">
        <div className="vg-card">
          <div className="vg-card-body">
            <div className="vg-row vg-row--between">
              <div style={{ minWidth: 260, flex: "1 1 320px", maxWidth: 480 }}>
                <FormField label="Election">
                  <select
                    className="vg-select"
                    value={electionId}
                    onChange={(event) => setChosenElectionId(event.target.value)}
                  >
                    {electionList.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.title} ({electionBadge(item).label})
                      </option>
                    ))}
                  </select>
                </FormField>
              </div>
              {election && <StatusBadge election={election} />}
            </div>
            {candidates && (
              <div className="vg-pos-meter vg-mt-4" aria-label="Position readiness">
                {POSITIONS.map((position) => {
                  const count = countFor(position);
                  const ready = count >= MIN_PER_POSITION && count <= MAX_PER_POSITION;
                  return (
                    <span key={position} className="vg-pos-pill" data-ready={ready}>
                      {position} · {formatNumber(count)} / {MAX_PER_POSITION}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {election && !canEdit && (
          <Alert tone="warning" title="Candidates are locked">
            Candidates can only be added, edited or removed while an election is draft or scheduled.
            This election is {electionBadge(election).label.toLowerCase()}.
          </Alert>
        )}

        {candidatesState.error && candidates && (
          <Alert tone="error" title="Could not refresh candidates" onRetry={candidatesState.reload}>
            {candidatesState.error}
          </Alert>
        )}

        {candidatesState.error && !candidates ? (
          <Alert tone="error" title="Could not load candidates" onRetry={candidatesState.reload}>
            {candidatesState.error}
          </Alert>
        ) : candidatesLoading ? (
          <Skeleton variant="card" rows={3} />
        ) : candidates && candidates.length === 0 ? (
          <div className="vg-card">
            <EmptyState
              title="No candidates in this election"
              hint={
                canEdit
                  ? "Each position needs 2 or 3 candidates before results can be published."
                  : "Candidates cannot be added once an election is active or completed."
              }
              action={canEdit ? addAction : undefined}
            />
          </div>
        ) : (
          grouped.map(({ position, items }) => {
            const ready = items.length >= MIN_PER_POSITION && items.length <= MAX_PER_POSITION;
            return (
              <section key={position} className="vg-card" aria-labelledby={`pos-${position}`}>
                <div className="vg-card-head">
                  <div className="vg-row">
                    <h2 id={`pos-${position}`}>{position}</h2>
                    <span className="vg-pos-pill" data-ready={ready}>
                      {formatNumber(items.length)} / {MAX_PER_POSITION}
                    </span>
                  </div>
                  {position !== "Other" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      icon={<Plus size={20} strokeWidth={1.5} />}
                      onClick={() => openModal(null, position)}
                      disabled={!canEdit || items.length >= MAX_PER_POSITION}
                    >
                      Add
                    </Button>
                  )}
                </div>
                {items.length === 0 ? (
                  <div className="vg-card-body">
                    <p>No candidates yet. At least {MIN_PER_POSITION} are required for this position.</p>
                  </div>
                ) : (
                  <div className="vg-table-wrap">
                    <table className="vg-table">
                      <thead>
                        <tr>
                          <th scope="col">Candidate</th>
                          <th scope="col">Manifesto</th>
                          <th scope="col" className="num">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {items.map((candidate) => (
                          <tr key={candidate.id}>
                            <td>
                              <div className="vg-row">
                                <Avatar name={candidate.fullName} imageUrl={candidate.imageUrl} size="sm" />
                                <strong>{candidate.fullName}</strong>
                              </div>
                            </td>
                            <td style={{ maxWidth: 420 }}>
                              <span
                                style={{
                                  display: "-webkit-box",
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: "vertical",
                                  overflow: "hidden",
                                }}
                              >
                                {candidate.manifesto || "—"}
                              </span>
                            </td>
                            <td>
                              <div className="vg-actions">
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  icon={<Pencil size={20} strokeWidth={1.5} />}
                                  disabled={!canEdit}
                                  onClick={() => openModal(candidate)}
                                  aria-label={`Edit ${candidate.fullName}`}
                                >
                                  Edit
                                </Button>
                                <Button
                                  variant="danger"
                                  size="sm"
                                  icon={<Trash2 size={20} strokeWidth={1.5} />}
                                  disabled={!canEdit}
                                  onClick={() => setDeleting(candidate)}
                                  aria-label={`Delete ${candidate.fullName}`}
                                >
                                  Delete
                                </Button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>
    );
  };

  return (
    <>
      <PageHeader
        title="Candidate Management"
        description="Manage candidates for each of the five positions. Every position needs 2 or 3 candidates."
        actions={election && candidates && candidates.length > 0 ? addAction : undefined}
      />

      {renderBody()}

      <Modal
        open={modalOpen}
        title={editing ? "Edit candidate" : "Add candidate"}
        onClose={closeModal}
        wide
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form={FORM_ID} loading={saving}>
              {editing ? "Save changes" : "Add candidate"}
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
            <FormField label="Position" required error={errors.position}>
              <select
                className="vg-select"
                value={form.position}
                onChange={(event) => updateForm("position", event.target.value)}
              >
                <option value="">Select a position</option>
                {POSITIONS.map((position) => {
                  const count = countFor(position, editing?.id);
                  return (
                    <option key={position} value={position} disabled={count >= MAX_PER_POSITION}>
                      {position} ({count} / {MAX_PER_POSITION})
                    </option>
                  );
                })}
              </select>
            </FormField>
            <FormField
              label="Manifesto"
              className="vg-span-2"
              error={errors.manifesto}
              hint={`${formatNumber(form.manifesto.length)} / 5,000 characters`}
            >
              <textarea
                className="vg-textarea"
                value={form.manifesto}
                onChange={(event) => updateForm("manifesto", event.target.value)}
              />
            </FormField>

            <div className="vg-span-2 vg-stack" style={{ gap: "var(--space-3)" }}>
              <div className="vg-row">
                {form.imageMode === "upload" && previewSrc ? (
                  <span className="vg-avatar vg-avatar--lg">
                    <img src={previewSrc} alt="Selected photo preview" />
                  </span>
                ) : (
                  <Avatar
                    name={form.fullName || "Candidate"}
                    imageUrl={form.imageMode === "url" ? (urlPreview ?? editing?.imageUrl ?? null) : (editing?.imageUrl ?? null)}
                    size="lg"
                  />
                )}
                <div className="vg-row" role="radiogroup" aria-label="Photo source">
                  <label className="vg-check">
                    <input
                      type="radio"
                      name="imageMode"
                      checked={form.imageMode === "upload"}
                      onChange={() => updateForm("imageMode", "upload")}
                    />
                    Upload photo
                  </label>
                  <label className="vg-check">
                    <input
                      type="radio"
                      name="imageMode"
                      checked={form.imageMode === "url"}
                      onChange={() => updateForm("imageMode", "url")}
                    />
                    Image URL
                  </label>
                </div>
              </div>
              {form.imageMode === "upload" ? (
                <FormField
                  label="Photo file"
                  error={errors.image}
                  hint="JPG, PNG or WebP, up to 2 MB. Leave empty to keep the current photo."
                >
                  <input
                    className="vg-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={onFileChange}
                  />
                </FormField>
              ) : (
                <FormField
                  label="Photo URL"
                  error={errors.image}
                  hint="Must start with https://"
                >
                  <input
                    className="vg-input"
                    type="url"
                    inputMode="url"
                    placeholder="https://example.com/photo.jpg"
                    value={form.imageUrl}
                    onChange={(event) => updateForm("imageUrl", event.target.value)}
                  />
                </FormField>
              )}
              <p className="vg-field-hint">
                A photo is optional; initials are shown when no photo is set.
              </p>
            </div>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete candidate?"
        confirmLabel="Delete candidate"
        destructive
        loading={deleteBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeleting(null)}
      >
        <p>
          {deleting?.fullName} will be removed from {deleting?.position}. This cannot be undone.
        </p>
      </ConfirmDialog>
    </>
  );
}

export default CandidateManagement;
