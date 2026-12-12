import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";

import { announceNotificationsChanged } from "../../components/layout/shell-events";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import FormField from "../../components/ui/FormField";
import PageHeader from "../../components/ui/PageHeader";
import { useToast } from "../../components/ui/toast-context";
import api, { getErrorMessage } from "../../services/api";
import { formatNumber } from "../../utils/format";

type BroadcastType = "announcement" | "election" | "reminder" | "important";
type Audience = "all" | "target";

interface FormErrors {
  title?: string;
  message?: string;
  targetClass?: string;
}

const TITLE_MAX = 120;
const MESSAGE_MAX = 1000;

const typeOptions: { value: BroadcastType; label: string }[] = [
  { value: "announcement", label: "Announcement" },
  { value: "election", label: "Election update" },
  { value: "reminder", label: "Reminder" },
  { value: "important", label: "Important" },
];

function AnnouncementManagement() {
  const toast = useToast();

  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [type, setType] = useState<BroadcastType>("announcement");
  const [audience, setAudience] = useState<Audience>("all");
  const [targetClass, setTargetClass] = useState("");
  const [targetSection, setTargetSection] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (!title.trim()) next.title = "Enter a title.";
    else if (title.trim().length > TITLE_MAX) next.title = `Title must be ${TITLE_MAX} characters or fewer.`;
    if (!message.trim()) next.message = "Enter a message.";
    else if (message.trim().length > MESSAGE_MAX) next.message = `Message must be ${MESSAGE_MAX} characters or fewer.`;
    if (audience === "target" && !targetClass.trim()) {
      next.targetClass = "Enter a class, or send to all students.";
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    setSubmitError(null);

    const payload: Record<string, string> = {
      title: title.trim(),
      message: message.trim(),
      type,
    };
    if (audience === "target") {
      payload.targetClass = targetClass.trim();
      if (targetSection.trim()) payload.targetSection = targetSection.trim();
    }

    try {
      const response = await api.post("/notifications/broadcast", payload);
      const sent = Number(response.data?.data?.sent ?? 0);
      toast.notify(
        "success",
        `Announcement sent to ${formatNumber(sent)} ${sent === 1 ? "student" : "students"}.`
      );
      announceNotificationsChanged();
      setTitle("");
      setMessage("");
      setType("announcement");
      setAudience("all");
      setTargetClass("");
      setTargetSection("");
      setErrors({});
    } catch (err: unknown) {
      const text = getErrorMessage(err, "Unable to send the announcement. Please try again.");
      setSubmitError(text);
      toast.notify("error", text);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="vg-stack">
      <PageHeader
        title="Announcements"
        description="Broadcast a notification to every student, or to a specific class and section."
      />

      <form className="vg-card" onSubmit={handleSubmit} noValidate>
        <div className="vg-card-head">
          <h2>New announcement</h2>
        </div>
        <div className="vg-card-body vg-stack">
          {submitError && (
            <Alert tone="error" title="Announcement not sent">
              {submitError}
            </Alert>
          )}

          <div className="vg-form-grid">
            <FormField label="Title" required error={errors.title} className="vg-span-2">
              <input
                className="vg-input"
                type="text"
                value={title}
                maxLength={TITLE_MAX + 20}
                placeholder="e.g. Voting closes at 6:00 PM"
                disabled={submitting}
                onChange={(event) => setTitle(event.target.value)}
              />
            </FormField>

            <FormField
              label="Message"
              required
              error={errors.message}
              hint={`${message.length}/${MESSAGE_MAX} characters`}
              className="vg-span-2"
            >
              <textarea
                className="vg-textarea"
                rows={5}
                value={message}
                placeholder="Write the message students will see."
                disabled={submitting}
                onChange={(event) => setMessage(event.target.value)}
              />
            </FormField>

            <FormField label="Type">
              <select
                className="vg-select"
                value={type}
                disabled={submitting}
                onChange={(event) => setType(event.target.value as BroadcastType)}
              >
                {typeOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField label="Audience">
              <select
                className="vg-select"
                value={audience}
                disabled={submitting}
                onChange={(event) => setAudience(event.target.value as Audience)}
              >
                <option value="all">All students</option>
                <option value="target">Specific class / section</option>
              </select>
            </FormField>

            {audience === "target" && (
              <>
                <FormField label="Class" required error={errors.targetClass}>
                  <input
                    className="vg-input"
                    type="text"
                    value={targetClass}
                    placeholder="e.g. BSCS"
                    disabled={submitting}
                    onChange={(event) => setTargetClass(event.target.value)}
                  />
                </FormField>
                <FormField label="Section" hint="Optional. Leave empty for every section in the class.">
                  <input
                    className="vg-input"
                    type="text"
                    value={targetSection}
                    placeholder="e.g. A"
                    disabled={submitting}
                    onChange={(event) => setTargetSection(event.target.value)}
                  />
                </FormField>
              </>
            )}
          </div>
        </div>
        <div className="vg-card-foot">
          <Button
            type="submit"
            loading={submitting}
            icon={<Send size={20} strokeWidth={1.5} aria-hidden="true" />}
          >
            {submitting ? "Sending…" : "Send announcement"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default AnnouncementManagement;
