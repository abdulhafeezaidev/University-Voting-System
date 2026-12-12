/** Canonical API shapes (docs/05-contracts/api-contracts.md). */

export const POSITIONS = [
  "President",
  "Vice President",
  "General Secretary",
  "Media Cameraman",
  "Graphic Designer",
] as const;

export type Position = (typeof POSITIONS)[number];

export type ElectionStatus = "draft" | "scheduled" | "active" | "completed";

export interface Election {
  id: string;
  title: string;
  description?: string | null;
  startDate: string;
  endDate: string;
  status: ElectionStatus;
  targetClass?: string | null;
  targetSection?: string | null;
  resultsPublished?: boolean;
  resultsPublishedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Candidate {
  id: string;
  fullName: string;
  position: string;
  manifesto?: string | null;
  electionId: string;
  imageUrl?: string | null;
  createdAt?: string;
}

export interface VoteReceipt {
  receiptId: string;
  auditReceiptToken: string;
  auditReceiptShort: string;
  electionId: string;
  positionsCount: number;
  submittedAt: string;
}

export interface VoteHistoryItem {
  id: string;
  electionId: string;
  electionTitle: string;
  electionStatus: ElectionStatus;
  resultsPublished: boolean;
  status: string;
  auditReceiptToken?: string | null;
  auditReceiptShort?: string | null;
  participatedAt: string;
}

export interface Turnout {
  eligibleVoters: number;
  totalVotersParticipated: number;
  turnoutPercentage: number;
}

export interface ResultCandidate {
  candidateId: string;
  candidateName: string;
  position?: string;
  manifesto?: string | null;
  imageUrl?: string | null;
  totalVotes: number;
  percentage: number;
  isWinner: boolean;
}

export interface PositionResult {
  position: string;
  totalVotes: number;
  resultStatus: string;
  winners: {
    candidateId: string;
    candidateName: string;
    imageUrl?: string | null;
    totalVotes: number;
    percentage: number;
  }[];
  candidates: ResultCandidate[];
}

export interface ResultElection {
  id: string;
  title: string;
  description?: string | null;
  status: ElectionStatus;
  targetClass?: string | null;
  targetSection?: string | null;
  startDate: string;
  endDate: string;
  resultsPublished: boolean;
  resultsPublishedAt?: string | null;
}

export interface ElectionResultData {
  masked: boolean;
  previewOnly?: boolean;
  resultsPublished: boolean;
  resultsPublishedAt?: string | null;
  sealReason?: "active_voting" | "pending_audit";
  election: ResultElection;
  turnout: Turnout;
  totalCandidates: number;
  totalVotersParticipated?: number;
  totalBallotsCast?: number;
  positions: PositionResult[];
}

export type NotificationType =
  | "announcement"
  | "election"
  | "reminder"
  | "important"
  | "vote_confirmation"
  | "results_published";

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: string;
}

export interface ReportSummary {
  totalStudents: number;
  approvedVoters: number;
  totalElections: number;
  totalCandidates: number;
  totalVotersParticipated: number;
  totalBallotsCast: number;
  totalVotes?: number;
  activeElections: number;
  completedElections: number;
  upcomingElections: number;
  publishedElections?: number;
}

export interface ReportElectionRow {
  id?: string;
  title: string;
  status?: string;
  eligibleVoters: number;
  totalVotersParticipated: number;
  totalBallotsCast: number;
  turnoutPercentage: number;
  resultsPublished?: boolean;
}

export interface Student {
  id: string;
  fullName: string;
  email?: string | null;
  rollNumber?: string | null;
  className?: string | null;
  section?: string | null;
  isActive?: boolean;
  role?: string;
}
