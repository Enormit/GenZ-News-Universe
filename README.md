# GenZ News Universe

A serverless, low-cost AI multi-source news aggregation and personalization platform built with Next.js 15, TypeScript, Drizzle ORM, Neon PostgreSQL (`pgvector`), Upstash Redis, Cloudflare R2, and Google Gemini API.

## Documentation & Technical Diagrams
- System Design Specification: [docs/system_design.md](docs/system_design.md)
- Draw.io Technical Diagrams (`docs/diagrams/`):
  - `01_architecture_and_data_lifecycle.drawio` — Serverless Polyglot Architecture & Hot/Warm/Cold Data Tiering
  - `02_database_erd.drawio` — 19-table Normalized ERD (Neon PostgreSQL + `pgvector`)
  - `03_use_case_diagram.drawio` — Guest, User, Admin & System Cron Use Cases
  - `04_sequence_diagrams.drawio` — 8 Dedicated Per-Feature Sequence Diagrams

## Getting Started

1. Install Node.js 20+ and dependencies:
   ```bash
   npm install
   ```
2. Copy environment variables:
   ```bash
   cp .env.example .env.local
   ```
3. Push Drizzle schema to Neon PostgreSQL:
   ```bash
   npm run db:push
   ```
4. Start the development server:
   ```bash
   npm run dev
   ```
