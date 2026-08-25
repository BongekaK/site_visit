// Set environment to test to use in-memory SQLite database
process.env.NODE_ENV = 'test';

import request from 'supertest';
import app from '../src/app';
import { getDatabase, closeDatabase } from '../src/db/database';

describe('Site Visits API', () => {
  beforeAll(async () => {
    // Force database initialization and migration run
    await getDatabase();
  });

  afterAll(async () => {
    // Close the DB connections
    await closeDatabase();
  });

  beforeEach(async () => {
    const db = await getDatabase();
    // Clear any visits before each test to guarantee exact, reproducible outcomes
    await db.run('DELETE FROM site_visits');
  });

  describe('POST /api/visits', () => {
    it('should successfully create a new site visit with valid inputs', async () => {
      const payload = {
        siteName: 'North Station Alpha',
        technicianName: 'John Doe',
        visitDateTime: '2026-08-24T12:00:00.000Z',
        status: 'COMPLETED',
        notes: 'Everything was running normally.'
      };

      const res = await request(app)
        .post('/api/visits')
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body).toHaveProperty('id');
      expect(res.body.siteName).toBe('North Station Alpha');
      expect(res.body.technicianName).toBe('John Doe');
      expect(res.body.visitDateTime).toBe('2026-08-24T12:00:00.000Z');
      expect(res.body.status).toBe('COMPLETED');
      expect(res.body.notes).toBe('Everything was running normally.');
      expect(res.body).toHaveProperty('createdAt');
    });

    it('should return 400 Bad Request if required fields are missing', async () => {
      const invalidPayload = {
        technicianName: 'John Doe',
        visitDateTime: '2026-08-24T12:00:00.000Z',
        status: 'COMPLETED'
      };

      const res = await request(app)
        .post('/api/visits')
        .send(invalidPayload);

      expect(res.status).toBe(400);
      expect(res.body).toHaveProperty('errors');
      expect(res.body.errors.length).toBeGreaterThan(0);
    });

    it('should return 400 Bad Request if status is invalid', async () => {
      const invalidStatusPayload = {
        siteName: 'Station 2',
        technicianName: 'John Doe',
        visitDateTime: '2026-08-24T12:00:00.000Z',
        status: 'UNKNOWN_STATUS'
      };

      const res = await request(app)
        .post('/api/visits')
        .send(invalidStatusPayload);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].msg).toContain('Status must be either COMPLETED or ISSUE_FOUND');
    });

    it('should return 400 Bad Request if visitDateTime is not valid ISO 8601', async () => {
      const invalidDatePayload = {
        siteName: 'Station 2',
        technicianName: 'John Doe',
        visitDateTime: 'invalid-date-format',
        status: 'COMPLETED'
      };

      const res = await request(app)
        .post('/api/visits')
        .send(invalidDatePayload);

      expect(res.status).toBe(400);
      expect(res.body.errors[0].msg).toContain('Visit date and time must be a valid ISO 8601 timestamp');
    });
  });

  describe('GET /api/visits', () => {
    beforeEach(async () => {
      // Seed test data
      const db = await getDatabase();
      const insertQuery = `
        INSERT INTO site_visits (siteName, technicianName, visitDateTime, status, notes)
        VALUES (?, ?, ?, ?, ?)
      `;

      await db.run(insertQuery, ['Downtown Hub', 'Alice Smith', '2026-08-20T10:00:00.000Z', 'COMPLETED', 'Cleaned up server rack.']);
      await db.run(insertQuery, ['East Substation Beta', 'Bob Jones', '2026-08-22T14:30:00.000Z', 'ISSUE_FOUND', 'Router was unresponsive, restarted.']);
      await db.run(insertQuery, ['Downtown Office', 'Alice Smith', '2026-08-23T09:00:00.000Z', 'COMPLETED', 'Routine inspection.']);
    });

    it('should retrieve all site visits, ordered newest first', async () => {
      const res = await request(app).get('/api/visits');

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(3);
      // Newest should be 'Downtown Office' on August 23rd
      expect(res.body[0].siteName).toBe('Downtown Office');
      expect(res.body[1].siteName).toBe('East Substation Beta');
      expect(res.body[2].siteName).toBe('Downtown Hub');
    });

    it('should filter visits by site name substring (case-insensitive)', async () => {
      // Substring 'town' should match 'Downtown Hub' and 'Downtown Office'
      const res = await request(app)
        .get('/api/visits')
        .query({ site: 'town' });

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(2);
      expect(res.body[0].siteName).toBe('Downtown Office');
      expect(res.body[1].siteName).toBe('Downtown Hub');
    });

    it('should filter visits by exact site name (case-insensitive)', async () => {
      // Exact but lowercase
      const res = await request(app)
        .get('/api/visits')
        .query({ site: 'east substation beta' });

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(1);
      expect(res.body[0].siteName).toBe('East Substation Beta');
    });

    it('should filter visits by inclusive date range', async () => {
      // From Aug 21st to Aug 22nd inclusive (should only match Bob's checkin on Aug 22)
      const res = await request(app)
        .get('/api/visits')
        .query({
          startDate: '2026-08-21T00:00:00.000Z',
          endDate: '2026-08-22T23:59:59.000Z'
        });

      expect(res.status).toBe(200);
      expect(res.body.length).toBe(1);
      expect(res.body[0].siteName).toBe('East Substation Beta');
    });
  });
});
