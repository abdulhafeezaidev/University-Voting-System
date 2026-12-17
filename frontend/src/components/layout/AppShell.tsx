import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  Bell,
  ChartColumn,
  ClipboardList,
  FileText,
  GraduationCap,
  History,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Search,
  Trophy,
  UserCheck,
  Users,
  Vote,
  X,
  type LucideIcon,
} from "lucide-react";

import type { RootState } from "../../app/store";
import { logout } from "../../features/auth/authSlice";
import api from "../../services/api";
import type { AppNotification } from "../../types/api";
import Avatar from "../ui/Avatar";
import ToastProvider from "../ui/ToastProvider";
import LogoMark from "../vms/LogoMark";
import { NOTIFICATIONS_CHANGED_EVENT } from "./shell-events";

interface NavItem {
  title: string;
  path: string;
  icon: LucideIcon;
}

const ADMIN_LINKS: NavItem[] = [
  { title: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { title: "Elections", path: "/admin/elections", icon: Vote },
  { title: "Candidates", path: "/admin/candidates", icon: Users },
  { title: "Students", path: "/admin/students", icon: GraduationCap },
  { title: "Voters", path: "/admin/voters", icon: UserCheck },
  { title: "Results", path: "/admin/results", icon: Trophy },
  { title: "Reports", path: "/admin/reports", icon: ChartColumn },
  { title: "Announcements", path: "/admin/announcements", icon: Megaphone },
  { title: "Notifications", path: "/notifications", icon: Bell },
];

const VOTER_LINKS: NavItem[] = [
  { title: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { title: "Available Elections", path: "/voter/elections", icon: Vote },
  { title: "Candidates", path: "/voter/candidates", icon: ClipboardList },
  { title: "Voting History", path: "/voter/history", icon: History },
  { title: "Results", path: "/voter/results", icon: Trophy },
  { title: "Notifications", path: "/notifications", icon: Bell },
];

const SEGMENT_LABELS: Record<string, string> = {
  dashboard: "Dashboard",
  admin: "Admin",
  voter: "Voter",
  elections: "Elections",
  candidates: "Candidates",
  students: "Students",
  voters: "Voters",
  results: "Results",
  reports: "Reports",
  announcements: "Announcements",
  notifications: "Notifications",
  history: "Voting History",
  vote: "Ballot",
};

function isUuidLike(segment: string): boolean {
  return /^[0-9a-f-]{16,}$/i.test(segment);
}

function buildBreadcrumbs(pathname: string, voter: boolean): { label: string; to: string }[] {
  const segments = pathname.split("/").filter(Boolean);
  const crumbs: { label: string; to: string }[] = [];
  let acc = "";

  segments.forEach((segment, index) => {
    acc += `/${segment}`;
    // "admin" / "voter" prefixes are not routes of their own.
    if ((segment === "admin" || segment === "voter") && index === 0) return;
    const label = isUuidLike(segment) ? "Details" : SEGMENT_LABELS[segment] ?? segment;
    crumbs.push({ label, to: acc });
  });

  if (crumbs.length === 0 || crumbs[0].to !== "/dashboard") {
    crumbs.unshift({ label: voter ? "Voter" : "Admin", to: "/dashboard" });
  }

  return crumbs;
}

function AppShell() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const user = useSelector((state: RootState) => state.auth.user);

  const isAdmin = user?.role === "admin";
  const links = isAdmin ? ADMIN_LINKS : VOTER_LINKS;

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [query, setQuery] = useState("");

  const crumbs = useMemo(
    () => buildBreadcrumbs(location.pathname, !isAdmin),
    [location.pathname, isAdmin]
  );

  const refreshUnread = useCallback(async () => {
    try {
      const response = await api.get<{
        data: { unreadCount?: number; notifications?: AppNotification[] };
      }>("/notifications");
      const payload = response.data.data;
      setUnread(
        payload.unreadCount ??
          (payload.notifications ?? []).filter((item) => !item.isRead).length
      );
    } catch {
      // Bell badge is best-effort; the Notifications page surfaces real errors.
    }
  }, []);

  useEffect(() => {
    // Close drawer & refresh badge whenever the route changes.
    const timer = window.setTimeout(() => {
      setDrawerOpen(false);
      void refreshUnread();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [location.pathname, refreshUnread]);

  useEffect(() => {
    const handler = () => void refreshUnread();
    window.addEventListener(NOTIFICATIONS_CHANGED_EVENT, handler);
    return () => window.removeEventListener(NOTIFICATIONS_CHANGED_EVENT, handler);
  }, [refreshUnread]);

  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return [];
    return links.filter((item) => item.title.toLowerCase().includes(term));
  }, [query, links]);

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    if (matches[0]) {
      navigate(matches[0].path);
      setQuery("");
    }
  };

  const handleLogout = () => {
    dispatch(logout());
    navigate(isAdmin ? "/admin-login" : "/student-login", { replace: true });
  };

  const secure = online && (window.isSecureContext || window.location.protocol === "https:");
  const tlsLabel = !online ? "Offline" : secure ? "Secure Connection · TLS 1.3" : "Not Secure";
  const tlsShort = !online ? "Offline" : secure ? "TLS 1.3" : "Not Secure";

  const roleLine = isAdmin
    ? "Election Commissioner"
    : [user?.className, user?.section].filter(Boolean).join(" · ") || "Voter";

  const unreadLabel = unread > 9 ? "9+" : String(unread);

  return (
    <ToastProvider>
      <div className="vg-shell">
        <a className="vg-skip-link" href="#main">
          Skip to main content
        </a>

        {drawerOpen && <div className="vg-scrim" onClick={() => setDrawerOpen(false)} aria-hidden="true" />}

        <aside className="vg-sidebar" data-open={drawerOpen} aria-label="Primary">
          <div className="vg-sidebar-brand">
            <Link to="/dashboard">
              <LogoMark size={34} />
              <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.1 }}>
                <span>ECN</span>
                <span style={{ fontSize: 10, fontWeight: 500, color: "var(--text-muted)" }}>
                  Election Commission NUML
                </span>
              </span>
            </Link>
            <span className="vg-spacer" />
            {drawerOpen && (
              <button
                type="button"
                className="vg-icon-btn"
                aria-label="Close navigation"
                onClick={() => setDrawerOpen(false)}
              >
                <X size={20} strokeWidth={1.5} aria-hidden="true" />
              </button>
            )}
          </div>

          <nav className="vg-nav" aria-label="Main">
            <div className="vg-nav-label">{isAdmin ? "Administration" : "Voter portal"}</div>
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/dashboard"}
                  className="vg-nav-link"
                >
                  <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
                  {item.title}
                  {item.path === "/notifications" && unread > 0 && (
                    <span className="vg-bell-badge" style={{ position: "static", marginLeft: "auto" }}>
                      {unreadLabel}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </nav>

          <div className="vg-sidebar-foot">
            <FileText size={14} aria-hidden="true" style={{ verticalAlign: "-2px", marginRight: 6 }} />
            University Voting Management System
          </div>
        </aside>

        <header className="vg-header">
          <button
            type="button"
            className="vg-icon-btn vg-menu-btn"
            aria-label="Open navigation"
            aria-expanded={drawerOpen}
            onClick={() => setDrawerOpen(true)}
          >
            <Menu size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>

          {isAdmin && (
            <form className="vg-search" role="search" onSubmit={handleSearch}>
              <Search className="vg-search-icon" size={16} strokeWidth={1.5} aria-hidden="true" />
              <input
                className="vg-input"
                type="search"
                placeholder="Jump to a page…"
                aria-label="Jump to a page"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                autoComplete="off"
              />
              {matches.length > 0 && (
                <div className="vg-search-results">
                  {matches.map((item) => (
                    <Link key={item.path} to={item.path} onClick={() => setQuery("")}>
                      {item.title}
                    </Link>
                  ))}
                </div>
              )}
            </form>
          )}

          <span className="vg-header-spacer" />

          <span
            className={`vg-tls ${secure ? "" : "vg-tls--bad"}`.trim()}
            role="status"
            aria-label={tlsLabel}
          >
            <Lock size={14} strokeWidth={2} aria-hidden="true" />
            <span className="vg-tls-long">{tlsLabel}</span>
            <span className="vg-tls-short">{tlsShort}</span>
          </span>

          <Link
            to="/notifications"
            className="vg-icon-btn"
            aria-label={`Notifications, ${unread} unread`}
          >
            <Bell size={20} strokeWidth={1.5} aria-hidden="true" />
            {unread > 0 && <span className="vg-bell-badge">{unreadLabel}</span>}
          </Link>

          <div className="vg-user-chip">
            <Avatar name={user?.fullName ?? "User"} size="sm" />
            <div className="vg-user-meta">
              <span className="vg-user-name">{user?.fullName}</span>
              <span className="vg-user-role">{roleLine}</span>
            </div>
            <button
              type="button"
              className="vg-btn vg-btn--secondary vg-btn--sm"
              onClick={handleLogout}
            >
              <LogOut size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main id="main" className="vg-main" tabIndex={-1}>
          <div className="vg-main-inner">
            {!online && (
              <div className="vg-alert vg-alert--warning vg-mt-2" role="status" style={{ marginBottom: 16 }}>
                <div className="vg-alert-body">
                  You're offline. Changes can't be submitted until your connection returns.
                </div>
              </div>
            )}
            <nav className="vg-breadcrumb" aria-label="Breadcrumb">
              {crumbs.map((crumb, index) => {
                const last = index === crumbs.length - 1;
                return (
                  <span key={crumb.to} className="vg-row" style={{ gap: 6 }}>
                    {last ? (
                      <span aria-current="page">{crumb.label}</span>
                    ) : (
                      <Link to={crumb.to}>{crumb.label}</Link>
                    )}
                    {!last && <span aria-hidden="true">›</span>}
                  </span>
                );
              })}
            </nav>
            <Outlet />
          </div>
        </main>
      </div>
    </ToastProvider>
  );
}

export default AppShell;
