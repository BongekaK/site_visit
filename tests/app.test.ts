import request from 'supertest';
import app from '../src/app';

describe('App Static Routing & Fallback', () => {
  it('should serve index.html on root path /', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Site Check-In Tool</title>');
  });

  it('should fallback to index.html on arbitrary non-API routes', async () => {
    const res = await request(app).get('/any-other-route');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>Site Check-In Tool</title>');
  });

  it('should not fallback to index.html on missing API routes', async () => {
    const res = await request(app).get('/api/nonexistent-route');
    expect(res.status).toBe(404);
    expect(res.text).not.toContain('<title>Site Check-In Tool</title>');
  });
});
