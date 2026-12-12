import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

interface EmptyStateProps {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: ReactNode;
}

function EmptyState({ title, hint, action, icon }: EmptyStateProps) {
  return (
    <div className="vg-empty">
      {icon ?? <Inbox size={40} strokeWidth={1.5} aria-hidden="true" />}
      <strong>{title}</strong>
      {hint && <p>{hint}</p>}
      {action}
    </div>
  );
}

export default EmptyState;
