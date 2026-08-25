export type VisitStatus = 'COMPLETED' | 'ISSUE_FOUND';

export interface SiteVisit {
  id?: number;
  siteName: string;
  technicianName: string;
  visitDateTime: string; // ISO String
  status: VisitStatus;
  notes?: string;
  createdAt?: string; // ISO String or ISO timestamp
  idempotencyKey?: string;
}

export interface VisitHistory {
  id?: number;
  visitId: number;
  previousStatus: VisitStatus;
  newStatus: VisitStatus;
  previousNotes?: string;
  newNotes?: string;
  changedBy: string;
  reason?: string;
  changedAt?: string;
}

export interface WeeklySummary {
  siteName: string;
  weekStart: string;
  totalVisits: number;
  issueFoundCount: number;
}

