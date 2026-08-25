# Project Context: Site Check-In Tool

## Architecture & Conventions
- Stack: TypeScript / Node.js Express backend / SQLite (or PostgreSQL) / Plain HTML & Tailwind CSS / Docker.
- Deployment Target: Google Cloud Run (Single container listening on process.env.PORT || 8080).
- Modular architecture: Keep routes, controllers, database models, and services isolated.
- Database: Use structured schema migrations so Phase 1 data is preserved when schemas evolve in Phase 2.
- Audit & Logging: Treat past technician records as immutable history.
- Verification: Always write minimal automated tests for data ingestion, deduplication, and aggregation logic.

## Phase 2 Additions
- **Deduplication:** Added client-side idempotency keys and backend deduplication logic preventing duplicate records on offline retries.
- **Weekly Summary:** Added `/api/visits/summary` aggregation endpoint and frontend weekly metrics view (visits per site per week, issue count).
- **Audit Logging:** Non-destructive visit edit history tracking via `visit_history` audit table.