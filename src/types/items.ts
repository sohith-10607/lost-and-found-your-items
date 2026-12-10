export type ItemType = 'lost' | 'found';

export type ItemCategory =
  | 'ID Cards'
  | 'Electronics'
  | 'Wallets'
  | 'Books'
  | 'Personal Accessories';

export type WorkflowStage =
  | 'Reported'
  | 'AI Matched'
  | 'Verification Sent'
  | 'Ownership Verified'
  | 'Pickup Scheduled'
  | 'Recovered';

export const WORKFLOW_STAGES: WorkflowStage[] = [
  'Reported',
  'AI Matched',
  'Verification Sent',
  'Ownership Verified',
  'Pickup Scheduled',
  'Recovered',
];

export const ITEM_CATEGORIES: ItemCategory[] = [
  'ID Cards',
  'Electronics',
  'Wallets',
  'Books',
  'Personal Accessories',
];

export interface LostFoundItem {
  id: string;
  type: ItemType;
  title: string;
  category: ItemCategory;
  description: string;
  /**
   * Sensitive/unique traits (e.g., partial ID number, wallet contents, lock-screen notes)
   * Kept hidden on public Found Item cards until ownership is verified.
   */
  privateDetails: string;
  location: string;
  campusZone: string;
  timestamp: string;
  imageUrl?: string;
  reporterName: string;
  reporterContact: string;
  submittedByUid?: string;
  workflowStage: WorkflowStage;
  isSample?: boolean;
  createdAt: string;
}

export interface ScoreBreakdown {
  overall: number;
  visual: number;
  description: number;
  location: number;
  time: number;
}

export interface VerificationQuestion {
  id: string;
  prompt: string;
  hint: string;
}

export interface VerificationAnswerEvaluation {
  questionId: string;
  passed: boolean;
  feedback: string;
}

export interface VerificationResult {
  passed: boolean;
  confidence: number;
  verdictSummary: string;
  evaluations: VerificationAnswerEvaluation[];
  evaluatedAt: string;
  engineUsed: 'gemini-2.5-flash' | 'local-heuristic';
}

export interface HandoverPlan {
  deskLocation: string;
  pickupWindow: string;
  confirmationCode: string;
  scheduledAt: string;
  recoveredAt?: string;
}

export type MatchStatus =
  | 'candidate'
  | 'verification_pending'
  | 'verified'
  | 'rejected'
  | 'scheduled'
  | 'recovered';

export interface MatchCandidate {
  id: string;
  lostItemId: string;
  foundItemId: string;
  scores: ScoreBreakdown;
  reasoning: string;
  matchingTraits: string[];
  discrepancies: string[];
  engineUsed: 'gemini-2.5-flash' | 'local-heuristic';
  fallbackNotice?: string;
  status: MatchStatus;
  verificationQuestions?: VerificationQuestion[];
  verificationAnswers?: Record<string, string>;
  verificationResult?: VerificationResult;
  claimedByUid?: string;
  claimedByName?: string;
  claimedByEmail?: string;
  handoverPlan?: HandoverPlan;
  createdAt: string;
  updatedAt: string;
}

export type NotificationSeverity = 'info' | 'action' | 'success' | 'warning';

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: NotificationSeverity;
  matchId?: string;
  itemId?: string;
  recipientUid?: string;
  read: boolean;
  createdAt: string;
}

export interface NewItemInput {
  type: ItemType;
  title: string;
  category: ItemCategory;
  description: string;
  privateDetails: string;
  location: string;
  campusZone: string;
  timestamp: string;
  imageUrl?: string;
  reporterName: string;
  reporterContact: string;
  submittedByUid?: string;
}

export type UserRole = 'Campus Member' | 'Demo Reviewer';

export type AuthProviderKind = 'google' | 'password' | 'demo';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  provider: AuthProviderKind;
  isDemo: boolean;
  photoURL?: string;
}

export type AgentRole =
  | 'Vision Analysis Agent'
  | 'Metadata & Proximity Scorer'
  | 'Verification Question Generator'
  | 'Notification Dispatcher';

export const AGENT_PIPELINE_ROLES: AgentRole[] = [
  'Vision Analysis Agent',
  'Metadata & Proximity Scorer',
  'Verification Question Generator',
  'Notification Dispatcher',
];

export interface AgentTraceEntry {
  id: string;
  agent: AgentRole;
  actionSummary: string;
  engineUsed: 'gemini-2.5-flash' | 'local-heuristic';
  status: 'completed' | 'fallback';
  durationMs?: number;
  caseTitle?: string;
  timestamp: string;
}
