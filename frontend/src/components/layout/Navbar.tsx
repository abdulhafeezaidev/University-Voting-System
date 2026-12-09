
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";

import type { RootState } from "../../app/store";
import { logout } from "../../features/auth/authSlice";

interface NavItem {
  title: string;
  icon: string;
  path: string;
}

function Navbar() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const user = useSelector(
    (state: RootState) => state.auth.user
  );

  const isAdmin = user?.role === "admin";

  const adminLinks: NavItem[] = [
    { title: "Dashboard", icon: "🏠", path: "/dashboard" },
    { title: "Elections", icon: "🗳️", path: "/admin/elections" },
    { title: "Candidates", icon: "👥", path: "/admin/candidates" },
    { title: "Students", icon: "🎓", path: "/admin/students" },
    { title: "Voters", icon: "📋", path: "/admin/voters" },
    { title: "Reports", icon: "📊", path: "/admin/reports" },
    { title: "Announcements", icon: "📢", path: "/admin/announcements" },
    { title: "Notifications", icon: "🔔", path: "/notifications" },
  ];

  const studentLinks: NavItem[] = [
    { title: "Dashboard", icon: "🏠", path: "/dashboard" },
    { title: "Available Elections", icon: "🗳️", path: "/voter/elections" },
    { title: "Voting History", icon: "📜", path: "/voter/history" },
    { title: "Notifications", icon: "🔔", path: "/notifications" },
  ];

  const links = isAdmin ? adminLinks : studentLinks;

  const handleLogout = () => {
    dispatch(logout());
    setSidebarOpen(false);

    navigate(
      isAdmin ? "/admin-login" : "/student-login",
      { replace: true }
    );
  };

  const isActive = (path: string) => {
    if (path === "/dashboard") {
      return location.pathname === path;
    }

    return (
      location.pathname === path ||
      location.pathname.startsWith(`${path}/`)
    );
  };

  return (
    <>
      <nav
        className="navbar navbar-dark px-3 px-md-4 py-3 shadow-sm"
        style={{ backgroundColor: "#142f52" }}
      >
        <div className="d-flex align-items-center gap-3">
          <button
            className="btn btn-outline-light"
            type="button"
            aria-label="Open navigation menu"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            ☰
          </button>

          <span
            className="navbar-brand fw-bold mb-0"
            style={{ cursor: "pointer" }}
            onClick={() => navigate("/dashboard")}
          >
            🎓 University Voting System
          </span>
        </div>

        <div className="d-flex align-items-center gap-3">
          <span className="text-white d-none d-md-inline">
            {user?.fullName || "User"}
          </span>

          <button
            className="btn btn-outline-light btn-sm px-3"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </nav>

      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.45)",
            zIndex: 1040,
          }}
        />
      )}

      <aside
        aria-label="Main navigation"
        style={{
          position: "fixed",
          top: 0,
          left: sidebarOpen ? 0 : "-290px",
          width: "270px",
          height: "100vh",
          backgroundColor: "#142f52",
          zIndex: 1050,
          transition: "left 0.25s ease",
          overflowY: "auto",
          boxShadow: "4px 0 15px rgba(0,0,0,0.15)",
        }}
      >
        <div className="p-4 border-bottom border-secondary d-flex justify-content-between align-items-center">
          <div className="text-white">
            <h5 className="fw-bold mb-1">
              {isAdmin ? "Admin Panel" : "Student Panel"}
            </h5>
            <small className="text-white-50">
              {user?.fullName || "User"}
            </small>
          </div>

          <button
            className="btn btn-sm btn-outline-light"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation menu"
          >
            ✕
          </button>
        </div>

        <div className="p-3">
          <p className="text-white-50 small fw-bold px-2">
            NAVIGATION
          </p>

          {links.map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => {
                navigate(item.path);
                setSidebarOpen(false);
              }}
              className="w-100 text-start border-0 rounded-3 px-3 py-3 mb-2"
              style={{
                backgroundColor: isActive(item.path)
                  ? "#24588a"
                  : "transparent",
                color: "#ffffff",
                fontWeight: isActive(item.path) ? 700 : 500,
                cursor: "pointer",
              }}
            >
              <span className="me-3">{item.icon}</span>
              {item.title}
              {isActive(item.path) && (
                <span className="float-end">●</span>
              )}
            </button>
          ))}

          <hr className="border-secondary" />

          <button
            className="btn btn-outline-light w-100"
            onClick={handleLogout}
          >
            Logout
          </button>
        </div>
      </aside>
    </>
  );
}

export default Navbar;
