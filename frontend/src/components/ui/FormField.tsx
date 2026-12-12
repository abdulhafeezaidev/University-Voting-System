import { cloneElement, useId, type ReactElement } from "react";
import { CircleAlert } from "lucide-react";

interface FormFieldProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  className?: string;
  /** A single input/select/textarea element; id/aria wiring is injected. */
  children: ReactElement<Record<string, unknown>>;
}

function FormField({ label, error, hint, required, className = "", children }: FormFieldProps) {
  const id = useId();
  const messageId = `${id}-msg`;
  const hasMessage = Boolean(error || hint);

  return (
    <div className={`vg-field ${className}`.trim()}>
      <label className="vg-label" htmlFor={id}>
        {label}
        {required && (
          <span className="vg-req" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": hasMessage ? messageId : undefined,
        "aria-required": required || undefined,
      })}
      {error ? (
        <span className="vg-field-error" id={messageId}>
          <CircleAlert size={14} aria-hidden="true" />
          {error}
        </span>
      ) : (
        hint && (
          <span className="vg-field-hint" id={messageId}>
            {hint}
          </span>
        )
      )}
    </div>
  );
}

export default FormField;
