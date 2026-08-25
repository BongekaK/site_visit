export type VisitStatus = 'COMPLETED' | 'ISSUE_FOUND';

export interface SiteVisit {
  id?: number;
  siteName: string;
  technicianName: string;
  visitDateTime: string; // ISO String
  status: VisitStatus;
  notes?: string;
  createdAt?: string; // ISO String or ISO timestamp
}
