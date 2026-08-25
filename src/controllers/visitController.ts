import { Request, Response } from 'express';
import { getDatabase } from '../db/database';
import { SiteVisit } from '../models/siteVisit';
import { validationResult } from 'express-validator';

function getWeekStart(dateStr: string): string {
  const d = new Date(dateStr);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return monday.toISOString().split('T')[0];
}

export async function createVisit(req: Request, res: Response): Promise<void> {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return;
  }

  const { siteName, technicianName, visitDateTime, status, notes, idempotencyKey } = req.body;
  const key = idempotencyKey || `${technicianName.trim()}-${siteName.trim()}-${visitDateTime}`;

  try {
    const db = await getDatabase();
    
    const existing = await db.get<SiteVisit>(
      'SELECT id, siteName, technicianName, visitDateTime, status, notes, createdAt, idempotencyKey FROM site_visits WHERE idempotencyKey = ?',
      key
    );

    if (existing) {
      res.status(200).json(existing);
      return;
    }

    const query = `
      INSERT INTO site_visits (siteName, technicianName, visitDateTime, status, notes, idempotencyKey)
      VALUES (?, ?, ?, ?, ?, ?)
    `;
    
    let result;
    try {
      result = await db.run(query, [
        siteName.trim(),
        technicianName.trim(),
        visitDateTime,
        status,
        notes ? notes.trim() : null,
        key
      ]);
    } catch (insertError: any) {
      if (insertError.message && insertError.message.includes('UNIQUE constraint failed')) {
        const raceExisting = await db.get<SiteVisit>(
          'SELECT id, siteName, technicianName, visitDateTime, status, notes, createdAt, idempotencyKey FROM site_visits WHERE idempotencyKey = ?',
          key
        );
        if (raceExisting) {
          res.status(200).json(raceExisting);
          return;
        }
      }
      throw insertError;
    }

    const createdVisitId = result.lastID;
    
    const newVisit = await db.get<SiteVisit>(
      'SELECT id, siteName, technicianName, visitDateTime, status, notes, createdAt, idempotencyKey FROM site_visits WHERE id = ?',
      createdVisitId
    );

    res.status(201).json(newVisit);
  } catch (error) {
    console.error('Error creating site visit:', error);
    res.status(500).json({ message: 'Internal server error while saving site visit' });
  }
}

export async function getVisits(req: Request, res: Response): Promise<void> {
  const { site, startDate, endDate } = req.query;

  try {
    const db = await getDatabase();
    let query = 'SELECT id, siteName, technicianName, visitDateTime, status, notes, createdAt, idempotencyKey FROM site_visits';
    const params: any[] = [];
    const conditions: string[] = [];

    if (site && typeof site === 'string') {
      conditions.push('siteName LIKE ?');
      params.push(`%${site}%`);
    }

    if (startDate && typeof startDate === 'string') {
      conditions.push('visitDateTime >= ?');
      params.push(startDate);
    }

    if (endDate && typeof endDate === 'string') {
      conditions.push('visitDateTime <= ?');
      params.push(endDate);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY visitDateTime DESC';

    const visits = await db.all<SiteVisit[]>(query, params);
    res.status(200).json(visits);
  } catch (error) {
    console.error('Error retrieving site visits:', error);
    res.status(500).json({ message: 'Internal server error while fetching site visits' });
  }
}

export async function getWeeklySummary(req: Request, res: Response): Promise<void> {
  try {
    const db = await getDatabase();
    const visits = await db.all<SiteVisit[]>('SELECT siteName, visitDateTime, status FROM site_visits');

    const summaryMap = new Map<string, { siteName: string; weekStart: string; totalVisits: number; issueFoundCount: number }>();

    for (const v of visits) {
      const weekStart = getWeekStart(v.visitDateTime);
      const site = v.siteName.trim();
      const mapKey = `${site}__${weekStart}`;

      let entry = summaryMap.get(mapKey);
      if (!entry) {
        entry = { siteName: site, weekStart, totalVisits: 0, issueFoundCount: 0 };
        summaryMap.set(mapKey, entry);
      }

      entry.totalVisits += 1;
      if (v.status === 'ISSUE_FOUND') {
        entry.issueFoundCount += 1;
      }
    }

    const summaries = Array.from(summaryMap.values()).sort((a, b) => {
      if (b.weekStart !== a.weekStart) {
        return b.weekStart.localeCompare(a.weekStart);
      }
      return a.siteName.localeCompare(b.siteName);
    });

    res.status(200).json(summaries);
  } catch (error) {
    console.error('Error generating weekly summary:', error);
    res.status(500).json({ message: 'Internal server error while generating weekly summary' });
  }
}

export async function updateVisit(req: Request, res: Response): Promise<void> {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return;
  }

  const visitId = parseInt(req.params.id, 10);
  if (isNaN(visitId)) {
    res.status(400).json({ message: 'Invalid visit ID' });
    return;
  }

  const { status, notes, changedBy, reason } = req.body;

  try {
    const db = await getDatabase();

    const existingVisit = await db.get<SiteVisit>(
      'SELECT id, siteName, technicianName, visitDateTime, status, notes, createdAt, idempotencyKey FROM site_visits WHERE id = ?',
      visitId
    );

    if (!existingVisit) {
      res.status(404).json({ message: 'Visit not found' });
      return;
    }

    const newStatus = status !== undefined ? status : existingVisit.status;
    const newNotes = notes !== undefined ? (notes ? notes.trim() : null) : existingVisit.notes;
    const author = changedBy ? changedBy.trim() : (existingVisit.technicianName || 'Technician');
    const updateReason = reason ? reason.trim() : 'Visit correction';

    if (newStatus === existingVisit.status && newNotes === existingVisit.notes) {
      res.status(200).json(existingVisit);
      return;
    }

    await db.run('BEGIN TRANSACTION;');
    try {
      await db.run(
        `INSERT INTO visit_history (visitId, previousStatus, newStatus, previousNotes, newNotes, changedBy, reason)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [visitId, existingVisit.status, newStatus, existingVisit.notes || null, newNotes || null, author, updateReason]
      );

      await db.run(
        `UPDATE site_visits SET status = ?, notes = ? WHERE id = ?`,
        [newStatus, newNotes, visitId]
      );

      await db.run('COMMIT;');
    } catch (txError) {
      await db.run('ROLLBACK;');
      throw txError;
    }

    const updatedVisit = await db.get<SiteVisit>(
      'SELECT id, siteName, technicianName, visitDateTime, status, notes, createdAt, idempotencyKey FROM site_visits WHERE id = ?',
      visitId
    );

    res.status(200).json(updatedVisit);
  } catch (error) {
    console.error('Error updating visit:', error);
    res.status(500).json({ message: 'Internal server error while updating visit' });
  }
}

export async function getVisitHistory(req: Request, res: Response): Promise<void> {
  const visitId = parseInt(req.params.id, 10);
  if (isNaN(visitId)) {
    res.status(400).json({ message: 'Invalid visit ID' });
    return;
  }

  try {
    const db = await getDatabase();
    const history = await db.all(
      'SELECT id, visitId, previousStatus, newStatus, previousNotes, newNotes, changedBy, reason, changedAt FROM visit_history WHERE visitId = ? ORDER BY changedAt DESC',
      visitId
    );
    res.status(200).json(history);
  } catch (error) {
    console.error('Error fetching visit history:', error);
    res.status(500).json({ message: 'Internal server error while fetching visit history' });
  }
}

