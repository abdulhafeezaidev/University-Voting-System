import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: ReactNode;
}

/** Single <h1> per route, with the primary page actions right-aligned. */
function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="vg-page-head">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="vg-page-actions">{actions}</div>}
    </div>
  );
}

export default PageHeader;
