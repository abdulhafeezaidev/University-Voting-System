
import { useEffect, useState } from "react";
import api from "../../services/api";

interface Student {
  id: string;
  fullName: string;
  rollNumber: string;
  className: string;
  section: string;
  isActive: boolean;
  createdAt?: string;
}

export default function StudentManagement() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    fullName: "",
    rollNumber: "",
    className: "",
    section: "",
    accessCode: ""
  });

  const loadStudents = async () => {
    try {
      setLoading(true);
      const response = await api.get("/users/students");
      setStudents(response.data.data || []);
      setError("");
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to load students."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleAddStudent = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    try {
      setSaving(true);

      await api.post("/users/students", {
        ...form,
        fullName: form.fullName.trim(),
        rollNumber: form.rollNumber.trim(),
        className: form.className.trim(),
        section: form.section.trim()
      });

      setSuccess("Student added successfully.");

      setForm({
        fullName: "",
        rollNumber: "",
        className: "",
        section: "",
        accessCode: ""
      });

      await loadStudents();
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to add student."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (student: Student) => {
    setError("");
    setSuccess("");

    try {
      await api.patch(`/users/students/${student.id}`, {
        isActive: !student.isActive
      });

      setSuccess(
        `${student.fullName} has been ${
          student.isActive ? "deactivated" : "activated"
        }.`
      );

      await loadStudents();
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to update student."
      );
    }
  };

  const handleEdit = async (student: Student) => {
    const fullName = window.prompt("Student name:", student.fullName);
    if (fullName === null) return;

    const className = window.prompt("Class:", student.className);
    if (className === null) return;

    const section = window.prompt("Section:", student.section);
    if (section === null) return;

    const accessCode = window.prompt(
      "New access code (leave blank to keep current code):"
    );

    if (accessCode === null) return;

    const updatedData: {
      fullName: string;
      className: string;
      section: string;
      accessCode?: string;
    } = {
      fullName: fullName.trim(),
      className: className.trim(),
      section: section.trim()
    };

    if (accessCode.trim()) {
      updatedData.accessCode = accessCode.trim();
    }

    try {
      setError("");
      setSuccess("");

      await api.patch(
        `/users/students/${student.id}`,
        updatedData
      );

      setSuccess("Student information updated.");
      await loadStudents();
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Unable to edit student."
      );
    }
  };

  return (
    <div className="container py-4">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-4">
        <div>
          <h2 className="fw-bold mb-1">Student Management</h2>
          <p className="text-muted mb-0">
            Add and manage approved students.
          </p>
        </div>

        <span className="badge bg-primary fs-6">
          Total Students: {students.length}
        </span>
      </div>

      {error && (
        <div className="alert alert-danger">{error}</div>
      )}

      {success && (
        <div className="alert alert-success">{success}</div>
      )}

      <div className="card border-0 shadow-sm mb-4">
        <div className="card-header bg-white py-3">
          <h5 className="mb-0 fw-bold">Add New Student</h5>
        </div>

        <div className="card-body">
          <form onSubmit={handleAddStudent}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Full Name</label>
                <input
                  className="form-control"
                  name="fullName"
                  value={form.fullName}
                  onChange={handleChange}
                  placeholder="Student full name"
                  minLength={3}
                  maxLength={100}
                  required
                />
              </div>

              <div className="col-md-6">
                <label className="form-label">Roll Number</label>
                <input
                  className="form-control"
                  name="rollNumber"
                  value={form.rollNumber}
                  onChange={handleChange}
                  placeholder="e.g. BSCS-001"
                  maxLength={50}
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">Class</label>
                <input
                  className="form-control"
                  name="className"
                  value={form.className}
                  onChange={handleChange}
                  placeholder="e.g. BSCS"
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">Section</label>
                <input
                  className="form-control"
                  name="section"
                  value={form.section}
                  onChange={handleChange}
                  placeholder="e.g. A"
                  required
                />
              </div>

              <div className="col-md-4">
                <label className="form-label">Private Access Code</label>
                <input
                  className="form-control"
                  type="password"
                  name="accessCode"
                  value={form.accessCode}
                  onChange={handleChange}
                  placeholder="Minimum 6 characters"
                  minLength={6}
                  maxLength={72}
                  required
                />
              </div>

              <div className="col-12">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? "Adding..." : "Add Student"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <div className="card border-0 shadow-sm">
        <div className="card-header bg-white py-3">
          <h5 className="mb-0 fw-bold">Registered Students</h5>
        </div>

        <div className="card-body">
          {loading ? (
            <p className="text-center py-4">Loading students...</p>
          ) : students.length === 0 ? (
            <p className="text-center text-muted py-4">
              No students have been added yet.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Roll Number</th>
                    <th>Class</th>
                    <th>Section</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {students.map((student) => (
                    <tr key={student.id}>
                      <td className="fw-semibold">
                        {student.fullName}
                      </td>
                      <td>{student.rollNumber}</td>
                      <td>{student.className}</td>
                      <td>{student.section}</td>
                      <td>
                        <span
                          className={`badge ${
                            student.isActive
                              ? "bg-success"
                              : "bg-secondary"
                          }`}
                        >
                          {student.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td>
                        <div className="d-flex gap-2 flex-wrap">
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleEdit(student)}
                          >
                            Edit
                          </button>

                          <button
                            className={`btn btn-sm ${
                              student.isActive
                                ? "btn-outline-danger"
                                : "btn-outline-success"
                            }`}
                            onClick={() => handleStatusChange(student)}
                          >
                            {student.isActive ? "Deactivate" : "Activate"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
