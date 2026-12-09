import path from "path";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import authRoutes from "./modules/auth/routes/auth.routes";
import electionRoutes from "./modules/elections/routes/election.routes";
import candidateRoutes from "./modules/candidates/routes/candidate.routes";
import candidateImageRoutes from "./modules/candidates/routes/candidate-image.routes";
import voteRoutes from "./modules/votes/routes/vote.routes";
import resultRoutes from "./modules/results/routes/result.routes";
import userRoutes from "./modules/users/routes/user.routes";
import reportRoutes from "./modules/reports/routes/report.routes";
import notificationRoutes from "./modules/notifications/routes/notification.routes";

const app = express();

// Frontend (alag port) ko images load karne dene ke liye cross-origin allow
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);
app.use(cors());
app.use(express.json());

app.use("/uploads", express.static(path.resolve(process.cwd(), "uploads")));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  message: {
    success: false,
    message: "Too many authentication attempts. Try again later."
  }
});

app.get("/", (_req, res) => {
  res.json({ message: "Welcome to University Online Voting System" });
});

app.get("/ping", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "University Voting System API is running!",
    status: "OK"
  });
});

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/elections", electionRoutes);
app.use("/api/candidates", candidateImageRoutes);
app.use("/api/candidates", candidateRoutes);
app.use("/api/votes", voteRoutes);
app.use("/api/results", resultRoutes);
app.use("/api/users", userRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/notifications", notificationRoutes);

export default app;