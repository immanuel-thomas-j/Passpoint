export type UserRole = 'admin' | 'volunteer' | 'student';

export type PassStatus = 'issued' | 'checked_in' | 'revoked' | 'conflict';

export type CheckInVerdict =
  | 'accepted'
  | 'provisional'
  | 'duplicate_blocked'
  | 'conflict'
  | 'invalid'
  | 'revoked'
  | 'workshop_mismatch';

export type ConflictStatus =
  | 'open'
  | 'resolved_keep_first'
  | 'resolved_keep_second'
  | 'dismissed';

export type NotificationStatus =
  | 'pending'
  | 'sent'
  | 'failed'
  | 'skipped_unconfigured'
  | 'rate_limited';

export interface Workshop {
  id: string;
  code: string;
  title: string;
  speaker: string;
  room: string;
  startTime: string;
  endTime: string;
  capacity: number;
  description: string;
  isActive: boolean;
}

export interface PassRecord {
  id: string;
  passCode: string;       // e.g. PP-2026-X7K9M2
  qrToken: string;        // CSPRNG high-entropy token embedded in QR
  studentName: string;
  studentEmail: string;
  studentRollNo: string;
  department: string;
  workshopId: string;
  status: PassStatus;
  checkedInAt?: string | null;
  checkedInGate?: string | null;
  checkedInBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CheckInLog {
  id: string;
  idempotencyKey: string;
  passId?: string | null;
  passCode: string;
  studentName?: string;
  workshopId?: string | null;
  gateName: string;
  operatorName: string;
  verdict: CheckInVerdict;
  source: 'online' | 'offline_sync';
  scannedAt: string;
  syncedAt: string;
  notes?: string;
}

export interface OfflineQueueItem {
  id: string;
  idempotencyKey: string;
  qrOrCode: string;
  passCode?: string;
  studentName?: string;
  workshopId?: string;
  gateName: string;
  operatorName: string;
  scannedAt: string;
  status: 'pending' | 'synced' | 'conflict' | 'failed';
  retryCount: number;
  lastError?: string;
  resolutionMessage?: string;
}

export interface ConflictRecord {
  id: string;
  passId: string;
  passCode: string;
  studentName: string;
  workshopId: string;
  firstGate: string;
  firstOperator: string;
  firstScannedAt: string;
  secondGate: string;
  secondOperator: string;
  secondScannedAt: string;
  secondIdempotencyKey: string;
  status: ConflictStatus;
  resolutionNote: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  recipientEmail: string;
  channel: 'in_app' | 'email' | 'web_push';
  eventType: 'pass_issued' | 'check_in' | 'reminder' | 'conflict_alert' | 'event_update';
  subject: string;
  body: string;
  status: NotificationStatus;
  retryCount: number;
  errorMessage?: string;
  read: boolean;
  createdAt: string;
}

export interface CheckInResult {
  ok: boolean;
  verdict: CheckInVerdict;
  message: string;
  pass?: PassRecord;
  previousGate?: string | null;
  previousTime?: string | null;
  previousOperator?: string | null;
  queueItemId?: string;
  conflictId?: string;
}

export interface AppUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  studentId?: string;
  department?: string;
  section?: string;
  profileCompleted?: boolean;
  role: UserRole;
  assignedGate: string;
  isDemo: boolean;
}

export const GATES = [
  'Gate A — Main Auditorium',
  'Gate B — Seminar Hall B',
  'Gate C — Cyber Lab 204',
  'Gate D — Innovation Studio',
] as const;

export const DEPARTMENTS = [
  'Computer Science',
  'Artificial Intelligence & DS',
  'Electronics & Comm.',
  'Information Technology',
  'Mechanical Engineering',
  'Electrical Engineering',
] as const;
