import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";

import Alert from "./Alert";
import { ToastContext, type ToastTone } from "./toast-context";

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (tone: ToastTone, message: string) => {
      counter.current += 1;
      const id = counter.current;
      setToasts((items) => [...items, { id, tone, message }]);

      // Errors persist until dismissed; everything else clears after 4s.
      if (tone !== "error") {
        window.setTimeout(() => dismiss(id), 4000);
      }
    },
    [dismiss]
  );

  const api = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="vg-toasts">
        {toasts.map((toast) => (
          <div key={toast.id} style={{ position: "relative" }}>
            <Alert tone={toast.tone}>
              <span style={{ paddingRight: 28, display: "block" }}>{toast.message}</span>
            </Alert>
            <button
              type="button"
              className="vg-icon-btn"
              aria-label="Dismiss notification"
              onClick={() => dismiss(toast.id)}
              style={{ position: "absolute", top: -4, right: -4, width: 36, height: 36 }}
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export default ToastProvider;
