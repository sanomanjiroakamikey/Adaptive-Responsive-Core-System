# Workspace

## Overview

ARCS+ (Adaptive Rehabilitation Contract System Plus) — a full-stack disaster rehabilitation task coordination dashboard.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Frontend**: React + Vite, TailwindCSS, Recharts, Wouter, Shadcn UI, Framer Motion
- **Frontend artifact**: `artifacts/arcs-plus` → served at `/`
- **API artifact**: `artifacts/api-server` → served at `/api`

## ARCS+ Features

1. **Task Board** — filterable task cards (by priority, status, area) with inline status updates
2. **AI Task Generator** — simulates task generation based on area, population, damage level
3. **Smart Assignment Engine** — assigns tasks to NGOs by capacity and performance score
4. **Anti-Duplication System** — blocks duplicate tasks per area
5. **Auto Reallocation** — reallocates delayed/failed tasks to available NGOs
6. **Proof of Completion** — NGOs submit proof text + optional image URL
7. **NGO Performance Score** — tracks completed, delayed, failed tasks and success rate
8. **Dead Zone Detection** — alerts when areas have no progress
9. **Priority + Impact Engine** — priority (high/medium/low) + numeric impact score per task
10. **Dashboard** — summary stats, Recharts bar chart, area stats table, active alerts

## DB Tables

- `tasks` — rehabilitation tasks
- `ngos` — registered NGO organizations
- `alerts` — system alerts (dead zones, delays, duplicates, overloads)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## API Endpoints

- `GET /api/tasks` — list tasks (filter: status, priority, area)
- `POST /api/tasks` — create task (anti-duplication check)
- `POST /api/tasks/generate` — AI task generation
- `GET /api/tasks/:id` — get task
- `PATCH /api/tasks/:id` — update task
- `POST /api/tasks/:id/reallocate` — auto-reallocate task
- `GET /api/ngos` — list NGOs
- `POST /api/ngos` — register NGO
- `GET /api/ngos/:id` — get NGO
- `POST /api/assign` — smart/manual task assignment
- `POST /api/proof` — submit proof of completion
- `GET /api/alerts` — list alerts
- `GET /api/dashboard/summary` — dashboard stats
- `GET /api/dashboard/completion-chart` — chart data
- `GET /api/dashboard/area-stats` — per-area stats

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
