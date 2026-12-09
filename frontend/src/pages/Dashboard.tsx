
import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router-dom";

import type { RootState } from "../app/store";
import api from "../services/api";
import Navbar from "../components/layout/Navbar";

interface ElectionReport {
  electionId: string;
  title: string;
  status: string;
  targetClass: string | null;
  targetSection: string | null;
  totalVotes: number;
  totalCandidates: number;
  createdAt: string;
  startDate: string;
  endDate: string;
}

interface AdminReports {
  summary: {
    totalStudents: number;
    approvedVoters: number;
    totalElections: number;
    totalCandidates: number;
    totalVotes: number;
    activeElections: number;
    completedElections: number;
    upcomingElections: number;
  };
  classWise: {
    className: string;
    totalStudents: number;
  }[];
  sectionWise: {
    className: string;
    section: string | null;
    totalStudents: number;
  }[];
  elections: ElectionReport[];
}

interface ReportsApiResponse {
  success: boolean;
  message: string;
  data: AdminReports;
}

const adminActions = [
  {
    title: "Manage Elections",
    description: "Create and manage university elections.",
    path: "/admin/elections",
    icon: "🗳️"
  },
  {
    title: "Manage Candidates",
    description: "Add and manage election candidates.",
    path: "/admin/candidates",
    icon: "👥"
  },
  {
    title: "Manage Students",
    description: "Register and manage student accounts.",
    path: "/admin/students",
    icon: "🎓"
  },
  {
    title: "Manage Voters",
    description: "Review voter accounts and their status.",
    path: "/admin/voters",
    icon: "✅"
  },
  {
    title: "Election Results",
    description: "View candidate-wise votes and election winners.",
    path: "/admin/results",
    icon: "🏆"
  },
  {
    title: "Announcements",
    description: "Publish announcements for students.",
    path: "/admin/announcements",
    icon: "📢"
  },
  {
    title: "Admin Reports",
    description: "View election and student statistics.",
    path: "/admin/reports",
    icon: "📊"
  }
];

const studentActions = [
  {
    title: "Available Elections",
    description: "View elections available for your class.",
    path: "/voter/elections",
    icon: "🗳️"
  },
  {
    title: "Voting History",
    description: "View your voting history.",
    path: "/voter/history",
    icon: "📋"
  },
  {
    title: "Notifications",
    description: "Read university announcements.",
    path: "/notifications",
    icon: "🔔"
  }
];

function Dashboard() {
  const user = useSelector((state: RootState) => state.auth.user);

  const [reports, setReports] = useState<AdminReports | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isAdmin = user?.role === "admin";

  useEffect(() => {
    if (!isAdmin) return;

    let isMounted = true;

    const loadReports = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get<ReportsApiResponse>("/reports");

        if (isMounted && response.data.success) {
          setReports(response.data.data);
        }
      } catch (err: unknown) {
        if (!isMounted) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to load dashboard statistics."
        );
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadReports();

    return () => {
      isMounted = false;
    };
  }, [isAdmin]);

  const metricCards = [
    {
      title: "Total Students",
      value: reports?.summary.totalStudents ?? 0,
      icon: "🎓",
      color: "#2563eb"
    },
    {
      title: "Total Elections",
      value: reports?.summary.totalElections ?? 0,
      icon: "🗳️",
      color: "#7c3aed"
    },
    {
      title: "Total Candidates",
      value: reports?.summary.totalCandidates ?? 0,
      icon: "👥",
      color: "#0891b2"
    },
    {
      title: "Total Votes",
      value: reports?.summary.totalVotes ?? 0,
      icon: "📊",
      color: "#059669"
    }
  ];

  const activeElections =
    reports?.elections.filter((election) => election.status === "active") ?? [];

  const recentElections = reports?.elections.slice(0, 5) ?? [];

  const cardStyle = {
    background: "#ffffff",
    borderRadius: "14px",
    padding: "22px",
    border: "1px solid #e5e7eb",
    boxShadow: "0 3px 12px rgba(15, 23, 42, 0.05)"
  };

  return (
    <div style={{ minHeight: "100vh", background: "#f4f7fb" }}>
      <Navbar />

      <main
        style={{
          maxWidth: "1250px",
          margin: "0 auto",
          padding: "30px 22px"
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "15px",
            marginBottom: "28px"
          }}
        >
          <div>
            <h1 style={{ color: "#142f52", margin: 0, fontSize: "28px" }}>
              {isAdmin ? "Admin Dashboard" : "Student Dashboard"}
            </h1>
            <p style={{ color: "#64748b", margin: "8px 0 0" }}>
              Welcome back, {user?.fullName || "User"}!
            </p>
          </div>

          <span
            style={{
              background: "#e0ecff",
              color: "#1e40af",
              padding: "9px 15px",
              borderRadius: "20px",
              fontWeight: 600,
              fontSize: "13px"
            }}
          >
            {isAdmin ? "Administrator" : "Student Account"}
          </span>
        </div>

        {isAdmin ? (
          <>
            <h2 style={{ color: "#142f52", fontSize: "19px" }}>
              University Overview
            </h2>

            {error && (
              <div
                role="alert"
                style={{
                  ...cardStyle,
                  color: "#b91c1c",
                  background: "#fef2f2",
                  borderColor: "#fecaca",
                  marginBottom: "18px"
                }}
              >
                {error}
              </div>
            )}

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                gap: "18px",
                margin: "18px 0 30px"
              }}
            >
              {metricCards.map((card) => (
                <div key={card.title} style={cardStyle}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center"
                    }}
                  >
                    <span style={{ color: "#64748b", fontSize: "14px" }}>
                      {card.title}
                    </span>
                    <span style={{ fontSize: "25px" }}>{card.icon}</span>
                  </div>

                  <div
                    style={{
                      color: card.color,
                      fontSize: "32px",
                      fontWeight: 700,
                      marginTop: "12px"
                    }}
                  >
                    {loading ? "..." : card.value.toLocaleString()}
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                gap: "16px",
                marginBottom: "30px"
              }}
            >
              {[
                {
                  title: "Active Elections",
                  value: reports?.summary.activeElections ?? 0,
                  color: "#15803d"
                },
                {
                  title: "Upcoming Elections",
                  value: reports?.summary.upcomingElections ?? 0,
                  color: "#b45309"
                },
                {
                  title: "Completed Elections",
                  value: reports?.summary.completedElections ?? 0,
                  color: "#475569"
                },
                {
                  title: "Approved Voters",
                  value: reports?.summary.approvedVoters ?? 0,
                  color: "#1d4ed8"
                }
              ].map((item) => (
                <div key={item.title} style={cardStyle}>
                  <p style={{ color: "#64748b", margin: 0 }}>{item.title}</p>
                  <h2 style={{ color: item.color, margin: "10px 0 0" }}>
                    {loading ? "..." : item.value.toLocaleString()}
                  </h2>
                </div>
              ))}
            </div>

            <section style={{ ...cardStyle, marginBottom: "28px" }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px"
                }}
              >
                <h2 style={{ color: "#142f52", fontSize: "19px", margin: 0 }}>
                  Active Elections
                </h2>
                <Link to="/admin/elections" style={{ color: "#2563eb" }}>
                  Manage Elections
                </Link>
              </div>

              {loading ? (
                <p style={{ color: "#64748b" }}>Loading active elections...</p>
              ) : activeElections.length === 0 ? (
                <p style={{ color: "#64748b", marginBottom: 0 }}>
                  There are currently no active elections.
                </p>
              ) : (
                <div style={{ overflowX: "auto", marginTop: "15px" }}>
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      minWidth: "550px"
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f1f5f9", textAlign: "left" }}>
                        <th style={{ padding: "12px" }}>Election</th>
                        <th style={{ padding: "12px" }}>Class</th>
                        <th style={{ padding: "12px" }}>Candidates</th>
                        <th style={{ padding: "12px" }}>Votes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeElections.map((election) => (
                        <tr key={election.electionId}>
                          <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb" }}>
                            {election.title}
                          </td>
                          <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb" }}>
                            {election.targetClass || "All Classes"}
                            {election.targetSection
                              ? ` / ${election.targetSection}`
                              : ""}
                          </td>
                          <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb" }}>
                            {election.totalCandidates}
                          </td>
                          <td style={{ padding: "13px", borderBottom: "1px solid #e5e7eb" }}>
                            {election.totalVotes}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section style={{ ...cardStyle, marginBottom: "28px" }}>
              <h2 style={{ color: "#142f52", fontSize: "19px", marginTop: 0 }}>
                Recent Elections
              </h2>

              {recentElections.length === 0 ? (
                <p style={{ color: "#64748b" }}>No elections found yet.</p>
              ) : (
                <div style={{ display: "grid", gap: "12px" }}>
                  {recentElections.map((election) => (
                    <div
                      key={election.electionId}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: "10px",
                        padding: "12px 0",
                        borderBottom: "1px solid #e5e7eb"
                      }}
                    >
                      <div>
                        <strong style={{ color: "#1e293b" }}>
                          {election.title}
                        </strong>
                        <p style={{ color: "#64748b", margin: "5px 0 0", fontSize: "13px" }}>
                          {new Date(election.createdAt).toLocaleDateString()}
                        </p>
                      </div>

                      <span
                        style={{
                          padding: "5px 10px",
                          borderRadius: "15px",
                          background:
                            election.status === "active"
                              ? "#dcfce7"
                              : "#e2e8f0",
                          color:
                            election.status === "active"
                              ? "#166534"
                              : "#334155",
                          fontSize: "12px",
                          fontWeight: 600,
                          textTransform: "capitalize"
                        }}
                      >
                        {election.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        ) : (
          <div style={{ display: "grid", gap: "22px" }}>
            <section
              style={{
                ...cardStyle,
                background: "linear-gradient(135deg, #142f52, #24588a)",
                color: "#ffffff",
                border: "none"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "18px", flexWrap: "wrap" }}>
                <div
                  style={{
                    width: "65px",
                    height: "65px",
                    borderRadius: "50%",
                    background: "#ffffff",
                    color: "#142f52",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "27px",
                    fontWeight: 700
                  }}
                >
                  {user?.fullName?.charAt(0)?.toUpperCase() || "S"}
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: "23px" }}>
                    {user?.fullName || "Student"}
                  </h2>
                  <p style={{ margin: "6px 0 0", color: "#dbeafe" }}>
                    University Student Portal
                  </p>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "14px",
                  marginTop: "25px"
                }}
              >
                {[
                  { label: "Roll Number", value: user?.rollNumber || "Not available" },
                  { label: "Class", value: user?.className || "Not available" },
                  { label: "Section", value: user?.section || "Not available" }
                ].map((item) => (
                  <div
                    key={item.label}
                    style={{
                      background: "rgba(255,255,255,0.12)",
                      borderRadius: "10px",
                      padding: "14px"
                    }}
                  >
                    <p style={{ color: "#dbeafe", fontSize: "12px", margin: "0 0 6px" }}>
                      {item.label}
                    </p>
                    <strong style={{ fontSize: "16px" }}>{item.value}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section style={cardStyle}>
              <h2 style={{ color: "#142f52", marginTop: 0, fontSize: "20px" }}>
                Welcome to Your Student Dashboard
              </h2>
              <p style={{ color: "#64748b", lineHeight: 1.7, marginBottom: 0 }}>
                Access elections assigned to your class and section, review your voting history, and receive important university announcements.
              </p>
            </section>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
              {[
                {
                  title: "Participate in Elections",
                  description: "Check available elections and cast your vote when eligible.",
                  path: "/voter/elections",
                  icon: "🗳️"
                },
                {
                  title: "Voting History",
                  description: "Review your previous voting records.",
                  path: "/voter/history",
                  icon: "📋"
                },
                {
                  title: "University Updates",
                  description: "Read important university announcements.",
                  path: "/notifications",
                  icon: "🔔"
                }
              ].map((item) => (
                <div key={item.path} style={cardStyle}>
                  <div style={{ fontSize: "28px" }}>{item.icon}</div>
                  <h3 style={{ color: "#142f52", fontSize: "17px" }}>{item.title}</h3>
                  <p style={{ color: "#64748b", fontSize: "13px", lineHeight: 1.6 }}>
                    {item.description}
                  </p>
                  <Link to={item.path} style={{ color: "#2563eb", fontWeight: 600, textDecoration: "none" }}>
                    Open Page →
                  </Link>
                </div>
              ))}
            </div>

            <section style={{ ...cardStyle, background: "#eff6ff", borderColor: "#bfdbfe" }}>
              <h3 style={{ color: "#1e40af", marginTop: 0, fontSize: "16px" }}>
                Important Reminder
              </h3>
              <p style={{ color: "#1e3a8a", marginBottom: 0, lineHeight: 1.6 }}>
                Review election details before voting. Your available elections depend on the class and section assigned to your student account.
              </p>
            </section>
          </div>
        )}

        <section style={{ marginTop: "30px" }}>
          <h2 style={{ color: "#142f52", fontSize: "20px", marginBottom: "16px" }}>
            {isAdmin ? "Quick Actions" : "Student Services"}
          </h2>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
              gap: "16px"
            }}
          >
            {(isAdmin ? adminActions : studentActions).map((action) => (
              <Link
                key={action.path}
                to={action.path}
                style={{
                  ...cardStyle,
                  textDecoration: "none",
                  color: "inherit",
                  display: "block",
                  transition: "transform 0.2s ease"
                }}
              >
                <div style={{ fontSize: "27px" }}>{action.icon}</div>
                <h3 style={{ color: "#142f52", margin: "12px 0 7px", fontSize: "17px" }}>
                  {action.title}
                </h3>
                <p style={{ color: "#64748b", margin: 0, fontSize: "13px", lineHeight: 1.6 }}>
                  {action.description}
                </p>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

export default Dashboard;
