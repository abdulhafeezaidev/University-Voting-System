import axios, { isAxiosError } from "axios";

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

/** Clears the session and sends the user to the right login screen on 401. */
api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (isAxiosError(error) && error.response?.status === 401) {
      const requestUrl = error.config?.url ?? "";
      const hadSession = Boolean(localStorage.getItem("token"));
      const isAuthCall = requestUrl.startsWith("/auth/");

      if (hadSession && !isAuthCall) {
        let role: string | undefined;
        try {
          role = (JSON.parse(localStorage.getItem("user") ?? "null") as { role?: string } | null)?.role;
        } catch {
          role = undefined;
        }

        localStorage.removeItem("token");
        localStorage.removeItem("user");

        const loginPath = role === "admin" ? "/admin-login" : "/student-login";
        window.location.assign(`${loginPath}?session=expired`);
      }
    }

    return Promise.reject(error);
  }
);

const API_ORIGIN = (() => {
  try {
    return new URL(API_BASE_URL, window.location.href).origin;
  } catch {
    return "";
  }
})();

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

/**
 * Resolves a candidate image reference to a URL that is safe to render.
 * - absolute `https://` URLs (Supabase Storage, avatars) are returned as-is
 * - `http://` URLs are upgraded to `https://` unless they point at localhost
 * - relative `/uploads/...` paths are served from the API origin
 * Returns `null` when there is nothing to render (caller shows initials).
 */
export function resolveImageUrl(url?: string | null): string | null {
  const value = url?.trim();

  if (!value) {
    return null;
  }

  if (value.startsWith("data:image/")) {
    return value;
  }

  if (/^https:\/\//i.test(value)) {
    return value;
  }

  if (/^http:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (LOCAL_HOSTS.has(parsed.hostname)) {
        return value;
      }
      return value.replace(/^http:\/\//i, "https://");
    } catch {
      return null;
    }
  }

  if (value.startsWith("//")) {
    return `https:${value}`;
  }

  const path = value.startsWith("/") ? value : `/${value}`;
  return `${API_ORIGIN}${path}`;
}

/** Extracts a human-readable message from an API/network error. */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: string; errors?: unknown }
      | undefined;

    if (data?.message) {
      return data.message;
    }

    if (!error.response) {
      return "Cannot reach the VoteGuard server. Check your connection and try again.";
    }
  }

  return fallback;
}

export function getErrorCode(error: unknown): string | undefined {
  if (isAxiosError(error)) {
    return (error.response?.data as { code?: string } | undefined)?.code;
  }
  return undefined;
}

export default api;
