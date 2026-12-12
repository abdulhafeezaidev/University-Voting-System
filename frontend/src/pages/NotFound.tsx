import { Link } from "react-router-dom";
import { Compass } from "lucide-react";

import EmptyState from "../components/ui/EmptyState";

function NotFound() {
  return (
    <main id="main" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 16 }}>
      <div className="vg-card" style={{ maxWidth: 480, width: "100%" }}>
        <EmptyState
          icon={<Compass size={40} strokeWidth={1.5} aria-hidden="true" />}
          title="Page not found"
          hint="The page you're looking for doesn't exist or has moved."
          action={
            <Link to="/dashboard" className="vg-btn vg-mt-2">
              Go to dashboard
            </Link>
          }
        />
      </div>
    </main>
  );
}

export default NotFound;
