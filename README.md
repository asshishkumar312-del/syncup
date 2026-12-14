# SyncSpace

Collaborative folders, rich documents, live presence, version history, and revocable share links built with Next.js, Drizzle ORM, and PostgreSQL (Supabase).

## Setup

1. Copy `.env.example` to `.env` and set `DATABASE_URL` to your Supabase Pooler connection string.
2. Install dependencies and push the schema:
   ```bash
   npm install
   npx drizzle-kit push
   ```
3. Run locally:
   ```bash
   npm run dev
   ```
