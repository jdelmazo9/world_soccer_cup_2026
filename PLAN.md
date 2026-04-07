# World Cup 2026 API — Architecture Plan

## Overview

A TypeScript + Node.js API that serves information about all 48 national teams in the 2026 FIFA World Cup and their players (name + photo). The project has two main parts:

1. **Data collection scripts** — scrape team/player data from the web and populate a PostgreSQL database
2. **REST API** — a Fastify server that exposes normalized endpoints for teams and players

---

## Tech Stack

| Layer             | Technology                     |
|-------------------|--------------------------------|
| Runtime           | Node.js 20+                    |
| Language          | TypeScript 5+                  |
| API Framework     | Fastify                        |
| Database          | PostgreSQL 15+                 |
| ORM / Query       | Drizzle ORM                    |
| Scraping          | Cheerio + undici (fetch)       |
| Validation        | Zod (shared) + Fastify schemas |
| Dev tooling       | tsx, ESLint, Prettier           |

**Why Fastify?** Built-in JSON schema validation, first-class TypeScript support, excellent performance, and a rich plugin ecosystem (CORS, rate-limit, swagger).

**Why Drizzle?** Lightweight, type-safe, SQL-first ORM that gives us full control over queries without the magic of heavier ORMs. Pairs perfectly with TypeScript.

---

## Project Structure

```
world-cup-2026-api/
├── package.json
├── tsconfig.json
├── drizzle.config.ts
├── docker-compose.yml          # PostgreSQL for local dev
├── .env.example
│
├── src/
│   ├── db/
│   │   ├── schema.ts           # Drizzle table definitions
│   │   ├── migrations/         # Generated SQL migrations
│   │   ├── seed.ts             # Optional: seed from JSON
│   │   └── index.ts            # DB connection + drizzle instance
│   │
│   ├── scraper/
│   │   ├── index.ts            # Orchestrator: runs all scrapers
│   │   ├── teams.ts            # Scrape team list + metadata
│   │   ├── players.ts          # Scrape player names + photos per team
│   │   ├── images.ts           # Download + store player images
│   │   └── utils.ts            # Shared helpers (retry, throttle, parse)
│   │
│   ├── api/
│   │   ├── server.ts           # Fastify app setup + plugins
│   │   ├── routes/
│   │   │   ├── teams.ts        # GET /teams, GET /teams/:id
│   │   │   ├── players.ts      # GET /players, GET /players/:id
│   │   │   └── health.ts       # GET /health
│   │   └── schemas/            # JSON schemas for request/response validation
│   │       ├── team.ts
│   │       └── player.ts
│   │
│   └── shared/
│       ├── types.ts            # Shared TypeScript types
│       └── config.ts           # Env vars + configuration
│
├── data/
│   └── images/                 # Downloaded player photos (gitignored)
│
└── scripts/
    ├── scrape.ts               # Entry: `tsx scripts/scrape.ts`
    └── migrate.ts              # Entry: `tsx scripts/migrate.ts`
```

---

## Database Schema

### `confederations`

| Column     | Type         | Notes                          |
|------------|------------- |--------------------------------|
| id         | serial PK    |                                |
| name       | varchar(100) | e.g. "UEFA"                    |
| full_name  | varchar(255) | e.g. "Union of European..."    |

### `teams`

| Column           | Type         | Notes                              |
|------------------|--------------|------------------------------------|
| id               | serial PK    |                                    |
| name             | varchar(100) | e.g. "Argentina"                   |
| code             | char(3)      | FIFA code, e.g. "ARG"             |
| confederation_id | int FK       | → confederations.id                |
| flag_url         | text         | URL or local path to flag image    |
| group            | char(1)      | World Cup group (A-L), nullable    |

### `players`

| Column     | Type         | Notes                               |
|------------|--------------|--------------------------------------|
| id         | serial PK    |                                      |
| team_id    | int FK       | → teams.id                           |
| full_name  | varchar(255) | e.g. "Lionel Messi"                 |
| photo_url  | text         | URL to player headshot               |
| position   | varchar(50)  | Optional: GK, DF, MF, FW            |
| number     | smallint     | Optional: shirt number               |
| birth_date | date         | Optional: player's date of birth     |
| club_team  | varchar(255) | Optional: current club team           |

> Position, number, birth_date, and club_team are nice-to-haves. The MVP is just `full_name` + `photo_url`.

---

## Data Collection Strategy

### Source: Wikipedia

Primary target: `https://en.wikipedia.org/wiki/2026_FIFA_World_Cup_squads`

This page will list all 48 squads once rosters are announced (expected by June 1, 2026). Until then, we can use preliminary/provisional squad pages.

**Fallback sources:**
- FIFA.com team pages
- Individual team Wikipedia articles (e.g., "Argentina at the 2026 FIFA World Cup")

### Scraping Flow

```
1. Fetch team list page → extract 48 teams + FIFA codes + confederation
2. For each team:
   a. Fetch squad page → extract player names, positions, numbers
   b. For each player → extract photo URL from Wikipedia/Commons
3. Download player photos to /data/images/ (optional local cache)
4. Insert/upsert everything into PostgreSQL
```

### Key Scraping Decisions

- **Cheerio over Puppeteer**: Wikipedia is server-rendered HTML, no need for a headless browser
- **Rate limiting**: 1-2 requests/second with polite delays to respect Wikipedia
- **Idempotent**: scripts use upserts so they can be re-run safely
- **Image handling**: store URLs pointing to Wikipedia/Commons originals; optionally download locally for self-hosting

---

## API Design

### Endpoints

```
GET  /health                → { status: "ok" }

GET  /teams                 → Team[]
GET  /teams/:id             → Team (with players embedded)
GET  /teams?confederation=UEFA  → filtered by confederation

GET  /players               → Player[] (paginated)
GET  /players/:id           → Player (with team info)
GET  /players?team_id=5     → filtered by team
GET  /players?search=messi  → search by name
```

### Response Shapes

```typescript
// GET /teams
interface TeamSummary {
  id: number;
  name: string;
  code: string;
  confederation: string;
  flagUrl: string;
  group: string | null;
}

// GET /teams/:id
interface TeamDetail extends TeamSummary {
  players: PlayerSummary[];
}

// GET /players
interface PlayerSummary {
  id: number;
  fullName: string;
  photoUrl: string;
  position: string | null;
  number: number | null;
  teamId: number;
  teamName: string;
  teamCode: string;
}
```

### Pagination

Standard cursor or offset-based:

```
GET /players?limit=25&offset=0
→ { data: Player[], total: number, limit: number, offset: number }
```

---

## Implementation Phases

### Phase 1 — Project Scaffolding
- Initialize Node.js project with TypeScript
- Set up Fastify with basic health endpoint
- Docker Compose for PostgreSQL
- Drizzle ORM setup + schema + initial migration
- Environment config (.env)

### Phase 2 — Data Collection Scripts
- Team list scraper (48 teams from Wikipedia)
- Player scraper (names + photos per team)
- Image downloader (optional local cache)
- Database seeding script (upserts into PostgreSQL)

### Phase 3 — API Endpoints
- `GET /teams` (list + filter by confederation)
- `GET /teams/:id` (detail with embedded players)
- `GET /players` (list + filter + search + pagination)
- `GET /players/:id` (detail with team info)
- JSON schema validation on all responses
- Error handling middleware

### Phase 4 — Polish
- CORS configuration
- Rate limiting
- Auto-generated Swagger/OpenAPI docs (`@fastify/swagger`)
- Logging (pino, built into Fastify)
- Basic tests

---

## Local Development

```bash
# Start PostgreSQL
docker compose up -d

# Install dependencies
npm install

# Run migrations
npx tsx scripts/migrate.ts

# Run scraper
npx tsx scripts/scrape.ts

# Start API in dev mode
npx tsx watch src/api/server.ts
```

---

## Decisions Log

- **Image hosting**: Start with Wikipedia URLs. Download + self-host later.
- **Caching**: Not needed for MVP.
- **Groups/Schedule**: Out of scope.
- **Player details**: Add `birth_date` (date) and `club_team` (varchar). No caps/goals.
- **Frontend**: Out of scope. API only.
