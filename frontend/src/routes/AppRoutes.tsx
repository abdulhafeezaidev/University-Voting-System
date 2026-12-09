
import AdminResults from "../pages/admin/AdminResults";
import { Routes, Route, Navigate } from "react-router-dom";

// Authentication
import Login from "../pages/Login";
import Register from "../pages/Register";

// Dashboard
import Dashboard from "../pages/Dashboard";

// Admin Pages
import StudentManagement from "../pages/admin/StudentManagement";
import ElectionManagement from "../pages/admin/ElectionManagement";
import CandidateManagement from "../pages/admin/CandidateManagement";
import VoterManagement from "../pages/admin/VoterManagement";
import AdminReports from "../pages/admin/AdminReports";
import AnnouncementManagement from "../pages/admin/AnnouncementManagement";

// Voter Pages
import StudentLogin from "../pages/voter/StudentLogin";
import AvailableElections from "../pages/voter/AvailableElections";
import CandidateListing from "../pages/voter/CandidateListing";
import CandidateDetails from "../pages/voter/CandidateDetails";
import VotingPage from "../pages/voter/VotingPage";
import VotingHistory from "../pages/voter/VotingHistory";
import ElectionResults from "../pages/voter/ElectionResults";

// Shared Pages
import Notifications from "../pages/Notifications";
import NotFound from "../pages/NotFound";

// Route Protection
import ProtectedRoute from "./ProtectedRoute";

function AppRoutes() {
  return (
    <Routes>
      {/* Default Route */}
      <Route
        path="/"
        element={<Navigate to="/student-login" replace />}
      />

      {/* Authentication Routes */}
      <Route
        path="/admin-login"
        element={<Login role="admin" />}
      />

      <Route
        path="/voter-login"
        element={<Login role="voter" />}
      />

      <Route
        path="/student-login"
        element={<StudentLogin />}
      />

      <Route
        path="/login"
        element={<Navigate to="/student-login" replace />}
      />

      <Route
        path="/register"
        element={<Register />}
      />

      {/* ADMIN PROTECTED ROUTES */}
      <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
        <Route
          path="/admin/students"
          element={<StudentManagement />}
        />
<Route
  path="/admin/results"
  element={<AdminResults />}
/>
        <Route
          path="/admin/elections"
          element={<ElectionManagement />}
        />

        <Route
          path="/admin/candidates"
          element={<CandidateManagement />}
        />

        <Route
          path="/admin/voters"
          element={<VoterManagement />}
        />

        <Route
          path="/admin/reports"
          element={<AdminReports />}
        />

        <Route
          path="/admin/announcements"
          element={<AnnouncementManagement />}
        />
      </Route>

      {/* STUDENT / VOTER PROTECTED ROUTES */}
      <Route element={<ProtectedRoute allowedRoles={["voter"]} />}>
        <Route
          path="/voter/elections"
          element={<AvailableElections />}
        />

        <Route
          path="/voter/elections/:electionId/candidates"
          element={<CandidateListing />}
        />

        <Route
          path="/voter/elections/:electionId/candidates/:candidateId"
          element={<CandidateDetails />}
        />

        <Route
          path="/voter/elections/:electionId/vote"
          element={<VotingPage />}
        />

        <Route
          path="/voter/history"
          element={<VotingHistory />}
        />

        <Route
          path="/voter/elections/:electionId/results"
          element={<ElectionResults />}
        />

        <Route
          path="/notifications"
          element={<Notifications />}
        />
      </Route>

      {/* SHARED DASHBOARD */}
      <Route
        element={
          <ProtectedRoute allowedRoles={["admin", "voter"]} />
        }
      >
        <Route
          path="/dashboard"
          element={<Dashboard />}
        />
      </Route>

      {/* NOT FOUND */}
      <Route
        path="*"
        element={<NotFound />}
      />
    </Routes>
  );
}

export default AppRoutes;
