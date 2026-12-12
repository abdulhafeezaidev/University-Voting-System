import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert } from "lucide-react";

import Button from "./Button";

type AlertTone = "info" | "success" | "warning" | "error";

interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  onRetry?: () => void;
  className?: string;
}

const icons = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleAlert,
};

function Alert({ tone = "info", title, children, onRetry, className = "" }: AlertProps) {
  const Icon = icons[tone];

  return (
    <div
      className={`vg-alert vg-alert--${tone} ${className}`.trim()}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
      <div className="vg-alert-body">
        {title && <div className="vg-alert-title">{title}</div>}
        {children && <div>{children}</div>}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export default Alert;
