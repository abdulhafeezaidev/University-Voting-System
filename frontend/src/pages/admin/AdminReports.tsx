
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../services/api";

interface ReportData {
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
    section: string;
    totalStudents: number;
  }[];
  elections: {
    electionId: string;
    title: string;
    status: string;
    targetClass: string | null;
    targetSection: string | null;
    totalVotes: number;
    totalCandidates: number;
  }[];
}

function AdminReports() {
  const navigate = useNavigate();

  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const response = await api.get("/reports");
        setReport(response.data.data);
      } catch (err: unknown) {
        const error = err as {
          response?: { data?: { message?: string } };
        };
        setError(
          error.response?.data?.message ||
          "Unable to load reports."
        );
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, []);

  const summary = report?.summary;

  const statistics = [
    { title: "Total Students", value: summary?.totalStudents ?? 0 },
    { title: "Approved Voters", value: summary?.approvedVoters ?? 0 },
    { title: "Total Elections", value: summary?.totalElections ?? 0 },
    { title: "Total Candidates", value: summary?.totalCandidates ?? 0 },
    { title: "Total Votes", value: summary?.totalVotes ?? 0 },
    { title: "Active Elections", value: summary?.activeElections ?? 0 },
    { title: "Completed Elections", value: summary?.completedElections ?? 0 },
    { title: "Upcoming Elections", value: summary?.upcomingElections ?? 0 }
  ];

  const exportCSV = () => {
    if (!report) return;

    const rows = [
      ["Election", "Status", "Class", "Section", "Candidates", "Votes"],
      ...report.elections.map((e) => [
        e.title,
        e.status,
        e.targetClass || "All",
        e.targetSection || "All",
        String(e.totalCandidates),
        String(e.totalVotes)
      ])
    ];

    const csv = rows
      .map((row) =>
        row.map((cell) =>
          `"${String(cell).replace(/"/g, '""')}"`
        ).join(",")
      ).join("\n");

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "university-election-reports.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-vh-100 bg-light">
      <nav className="navbar navbar-dark px-3 px-md-4 py-3"
        style={{ background: "#142f52" }}>
        <span className="navbar-brand fw-bold">
          University Voting System
        </span>
        <button className="btn btn-outline-light btn-sm"
          onClick={() => navigate("/dashboard")}>
          Dashboard
        </button>
      </nav>

      <main className="container-fluid px-3 px-md-5 py-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div>
            <h2 className="fw-bold mb-1">Admin Reports</h2>
            <p className="text-muted mb-0">
              University election statistics and analytics
            </p>
          </div>

          <button
            className="btn btn-primary"
            disabled={!report}
            onClick={exportCSV}
          >
            Download CSV Report
          </button>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" />
            <p className="mt-2">Loading reports...</p>
          </div>
        ) : error ? (
          <div className="alert alert-danger">{error}</div>
        ) : report ? (
          <>
            <div className="row g-3 mb-4">
              {statistics.map((item) => (
                <div className="col-12 col-sm-6 col-xl-3"
                  key={item.title}>
                  <div className="card border-0 shadow-sm h-100 p-4">
                    <p className="text-muted mb-2">{item.title}</p>
                    <h2 className="fw-bold mb-0">
                      {item.value.toLocaleString()}
                    </h2>
                  </div>
                </div>
              ))}
            </div>

            <div className="row g-4">
              <div className="col-12 col-xl-6">
                <div className="card border-0 shadow-sm p-4 h-100">
                  <h5 className="fw-bold mb-3">Class-wise Students</h5>
                  {report.classWise.length === 0 ? (
                    <p className="text-muted">No class data available.</p>
                  ) : report.classWise.map((item) => (
                    <div key={item.className} className="mb-3">
                      <div className="d-flex justify-content-between">
                        <strong>{item.className}</strong>
                        <span>{item.totalStudents} students</span>
                      </div>
                      <div className="progress mt-2" style={{ height: 9 }}>
                        <div
                          className="progress-bar"
                          style={{
                            width: `${
                              (item.totalStudents /
                                Math.max(...report.classWise.map(
                                  (x) => x.totalStudents
                                ), 1)) * 100
                            }%`
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="col-12 col-xl-6">
                <div className="card border-0 shadow-sm p-4 h-100">
                  <h5 className="fw-bold mb-3">Section-wise Students</h5>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle">
                      <thead>
                        <tr>
                          <th>Class</th>
                          <th>Section</th>
                          <th>Students</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.sectionWise.map((item, index) => (
                          <tr key={`${item.className}-${item.section}-${index}`}>
                            <td>{item.className}</td>
                            <td>{item.section || "N/A"}</td>
                            <td>{item.totalStudents}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="col-12">
                <div className="card border-0 shadow-sm p-4">
                  <h5 className="fw-bold mb-3">Election-wise Reports</h5>
                  <div className="table-responsive">
                    <table className="table table-hover align-middle">
                      <thead>
                        <tr>
                          <th>Election</th>
                          <th>Status</th>
                          <th>Class</th>
                          <th>Section</th>
                          <th>Candidates</th>
                          <th>Votes</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.elections.map((election) => (
                          <tr key={election.electionId}>
                            <td className="fw-semibold">{election.title}</td>
                            <td>
                              <span className="badge bg-primary">
                                {election.status}
                              </span>
                            </td>
                            <td>{election.targetClass || "All"}</td>
                            <td>{election.targetSection || "All"}</td>
                            <td>{election.totalCandidates}</td>
                            <td>{election.totalVotes}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {report.elections.length === 0 && (
                    <p className="text-muted mb-0">No elections available.</p>
                  )}
                </div>
              </div>
            </div>
          </>
        ) : null}
      </main>
    </div>
  );
}

export default AdminReports;
