import sqlite3 from 'sqlite3';
import { open, Database } from 'sqlite';
import * as path from 'path';

let dbInstance: Database | null = null;

const migrations = [
  {
    id: 1,
    name: '001_create_site_visits_table',
    up: `
      CREATE TABLE IF NOT EXISTS site_visits (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        siteName TEXT NOT NULL,
        technicianName TEXT NOT NULL,
        visitDateTime TEXT NOT NULL,
        status TEXT CHECK(status IN ('COMPLETED', 'ISSUE_FOUND')) NOT NULL,
        notes TEXT,
        createdAt TEXT NOT NULL DEFAULT (datetime('now', 'utc'))
      );
    `
  }
];

export async function getDatabase(dbPath?: string): Promise<Database> {
  if (dbInstance && !dbPath) {
    return dbInstance;
  }

  const defaultDbPath = process.env.NODE_ENV === 'test' 
    ? ':memory:' 
    : path.resolve(process.cwd(), process.env.DATABASE_FILE || 'database.sqlite');

  const selectedPath = dbPath || defaultDbPath;

  const db = await open({
    filename: selectedPath,
    driver: sqlite3.Database
  });

  // Enable foreign keys
  await db.run('PRAGMA foreign_keys = ON;');

  // Run migrations
  await runMigrations(db);

  if (!dbPath) {
    dbInstance = db;
  }

  return db;
}

async function runMigrations(db: Database) {
  // Create migrations table if it doesn't exist
  await db.run(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY,
      name TEXT UNIQUE NOT NULL,
      executed_at TEXT NOT NULL DEFAULT (datetime('now', 'utc'))
    );
  `);

  // Get list of executed migrations
  const executed = (await db.all('SELECT id, name FROM schema_migrations')) as { id: number; name: string }[];
  const executedIds = new Set(executed.map((m: { id: number }) => m.id));

  for (const migration of migrations) {
    if (!executedIds.has(migration.id)) {
      // Start transaction or run sequentially
      await db.run('BEGIN TRANSACTION;');
      try {
        await db.exec(migration.up);
        await db.run(
          'INSERT INTO schema_migrations (id, name) VALUES (?, ?)',
          migration.id,
          migration.name
        );
        await db.run('COMMIT;');
        console.log(`Migration applied: ${migration.name}`);
      } catch (error) {
        await db.run('ROLLBACK;');
        console.error(`Migration failed: ${migration.name}`, error);
        throw error;
      }
    }
  }
}

export async function closeDatabase(): Promise<void> {
  if (dbInstance) {
    await dbInstance.close();
    dbInstance = null;
  }
}
