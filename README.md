# Orbit — API Testing Workspace

Orbit is a portfolio project for building a private web workspace for API development. The long-term goal is to let users organize API requests, send them, inspect responses, and create automated checks. The frontend and backend are separate applications in this repository.

## Project status

### Implemented

- Separate Next.js frontend and Express backend.
- PostgreSQL database on Neon, configured with Prisma 7.
- Initial `User` and `Session` models and the `init_auth` migration.
- Account registration with username, email, and password, plus email/password login. Passwords are hashed with bcrypt before storage.
- Server-side sessions stored in PostgreSQL. The browser receives an HTTP-only cookie; the database stores a hash of the session token.
- Logout and `GET /api/auth/me`, with backend authentication middleware for protected API routes.
- Orbit landing page and an authenticated dashboard workspace UI. The dashboard currently shows empty states and a visual request editor.
- Public documentation placeholder pages at `/docs/guides` and `/docs/api-reference`.

The request editor and landing-page preview are illustrative. **Orbit cannot currently send actual API requests or save requests or collections.** The preview does not make network requests.

### Planned

- Execute HTTP requests and inspect real status codes, headers, timings, and response bodies.
- Create collections and save, edit, and organize requests per user.
- Request history and automated API tests.
- Production hardening, automated test coverage, and deployment.

## Technology stack

| Area | Technologies |
| --- | --- |
| Frontend | Next.js App Router, React, TypeScript, Tailwind CSS |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL hosted on Neon |
| ORM | Prisma 7 with the PostgreSQL driver adapter |
| Authentication | bcrypt password hashing, database-backed sessions, HTTP-only cookies |

## Application structure

```text
frontend/
  src/app/          Routes and layouts: landing, login, register, dashboard, docs
  src/features/     Auth, landing, workspace, and documentation features
  src/components/   Shared layout and UI components
  src/services/     HTTP communication with the backend

backend/
  src/modules/auth/ Registration, login, logout, and current-user endpoints
  src/middleware/   Authentication and error handling
  src/config/       Reusable Prisma Client configuration
  prisma/schema/    Prisma 7 multi-file schema and migrations
```

The frontend talks to the backend over HTTP. It does not connect directly to Neon. Database credentials belong only in the backend environment file.

## Local development

You need Node.js and npm, plus a Neon PostgreSQL database for backend work. Run each application in its own terminal.

### 1. Start the backend

From the repository root, in a backend terminal:

```powershell
cd backend
npm install
Copy-Item .env.example .env
```

Edit `backend/.env` locally and fill in the values described below. Keep this file private; it is ignored by Git.

Validate the schema, generate Prisma Client, and apply pending migrations:

```powershell
npm run db:validate
npm run db:generate
npm run db:migrate
npm run dev
```

The API listens at `http://localhost:5000` by default. Its health endpoint is `GET /api/health`.

### 2. Start the frontend

In a separate terminal from the repository root:

```powershell
cd frontend
npm install
```

Create `frontend/.env.local` with:

```ini
NEXT_PUBLIC_API_URL="http://localhost:5000"
```

This is the backend's public base URL, not a credential. Then start Next.js:

```powershell
npm run dev
```

The frontend runs at `http://localhost:3000`.

## Environment variables

### Backend: `backend/.env`

Copy `backend/.env.example` and replace the placeholders on your computer. Get the pooled and direct PostgreSQL connection strings from your Neon project settings. Do not put these values in frontend files, source code, or Git.

```ini
DATABASE_URL="YOUR_NEON_POOLED_CONNECTION_STRING"
DIRECT_URL="YOUR_NEON_DIRECT_CONNECTION_STRING"
SESSION_SECRET="REPLACE_WITH_A_LONG_RANDOM_VALUE"
PORT=5000
FRONTEND_URL="http://localhost:3000"
NODE_ENV="development"
```

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Neon connection used by the reusable Prisma Client for application queries. |
| `DIRECT_URL` | Direct Neon connection used by Prisma CLI migrations and database management. |
| `PORT` | Backend HTTP port; defaults to `5000`. |
| `FRONTEND_URL` | Frontend origin allowed by Express CORS; local default is `http://localhost:3000`. |
| `NODE_ENV` | Runtime mode; controls production cookie behavior. |
| `SESSION_SECRET` | Present in the environment template, but the current session implementation does not read it. Session tokens are generated randomly and stored as hashes. |

### Frontend: `frontend/.env.local`

`NEXT_PUBLIC_API_URL` tells browser code where the backend is. The `NEXT_PUBLIC_` prefix makes it available to the frontend, so use it only for this non-secret URL. Never use that prefix for database credentials or other secrets.

## Prisma and database migrations

Prisma configuration is in `backend/prisma.config.ts`. It points to `prisma/schema/` and reads `DIRECT_URL` for migration operations. The Prisma Client in `backend/src/config/database.ts` uses the pooled `DATABASE_URL` through the PostgreSQL adapter.

The current schema contains only `User` and `Session`. The repository includes the `init_auth` migration, which has been applied to the configured development database. For a new or updated development database, run these commands from `backend/`:

```powershell
npm run db:validate
npm run db:generate
npm run db:migrate
```

When you later change the schema and need a named migration, use a descriptive name, for example:

```powershell
npm run db:migrate -- --name add_request_model
```

`db:migrate` applies pending migrations; it does not reset the database. Do not use a reset command against a database containing data.

## Authentication API

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account |
| `POST` | `/api/auth/login` | Verify credentials and start a session |
| `POST` | `/api/auth/logout` | Invalidate the current session |
| `GET` | `/api/auth/me` | Return the signed-in user's basic details |

Collections, saved requests, request execution, request history, and automated tests are not implemented yet.
