import { Request, Response } from 'express';
import { getDatabase } from '../db/database';
import { SiteVisit } from '../models/siteVisit';
import { validationResult } from 'express-validator';

export async function createVisit(req: Request, res: Response): Promise<void> {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return;
  }

  const { siteName, technicianName, visitDateTime, status, notes } = req.body;

  try {
    const db = await getDatabase();
    
    const query = `
      INSERT INTO site_visits (siteName, technicianName, visitDateTime, status, notes)
      VALUES (?, ?, ?, ?, ?)
    `;
    
    const result = await db.run(query, [
      siteName.trim(),
      technicianName.trim(),
      visitDateTime, // ISO string validation has been handled by routes/express-validator
      status,
      notes ? notes.trim() : null
    ]);

    const createdVisitId = result.lastID;
    
    // Fetch the newly created record to return
    const newVisit = await db.get<SiteVisit>(
      'SELECT id, siteName, technicianName, visitDateTime, status, notes, createdAt FROM site_visits WHERE id = ?',
      createdVisitId
    );

    res.status(201).json(newVisit);
  } catch (error) {
    console.error('Error creating site visit:', error);
    res.status(500).json({ message: 'Internal server error while saving site visit' });
  }
}

// Let's implement getVisits with filtering
export async function getVisits(req: Request, res: Response): Promise<void> {
  const { site, startDate, endDate } = req.query;

  try {
    const db = await getDatabase();
    let query = 'SELECT id, siteName, technicianName, visitDateTime, status, notes, createdAt FROM site_visits';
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

    // Sort by visitDateTime descending (newest first)
    query += ' ORDER BY visitDateTime DESC';

    const visits = await db.all<SiteVisit[]>(query, params);
    res.status(200).json(visits);
  } catch (error) {
    console.error('Error retrieving site visits:', error);
    res.status(500).json({ message: 'Internal server error while fetching site visits' });
  }
}
