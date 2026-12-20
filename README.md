# Smart Campus IS (`autonomate-ui`)

Campus Complaint & Service Management System for **Rabindra Maitree University**, built with Next.js 16 (App Router), Firebase Authentication, PostgreSQL + Drizzle ORM, and portable Google SMTP + React Email notifications.

## Architecture Overview

- **Root Configuration (`config/app.config.ts`, `lib/config/env.ts`)**: Zod-validated public and server environment settings.
- **Database (`db/schema/`, `db/index.ts`, `db/seed.ts`)**: Separated Drizzle ORM schema modules (`enums.ts`, `users.ts`, `complaints.ts`, `notifications.ts`) compatible with both local **Docker Compose** PostgreSQL and **Neon Cloud** PostgreSQL (zero Docker required on Windows/cloud).
- **Authentication & RBAC (`lib/adapters/firebase/`, `lib/server/auth/verify.ts`)**: Firebase Auth only (Google Sign-In, Email/Password, and Password Reset) verified on the server via `jose` against Google's Firebase JWKS, with authoritative roles (`student`, `staff`, `admin`) enforced in PostgreSQL.
- **Dual-Email Notification Preferences (`/account`)**: Users can keep their Sign-In Email locked while adding an optional University/Working Email (`universityEmail`) and routing alerts to `login`, `university`, or `both`.
- **5-State Verification Lifecycle**:
  1. `Pending` (Student submits -> Student confirmation + Admin triage email)
  2. `In Progress` (Admin assigns Staff / Staff logs progress updates; supports optional `Internal` notes hidden from students)
  3. `Awaiting Verification` (Staff marks repair complete -> Student notified to verify)
  4. `Reopened` (Student rejects fix with reason -> Staff & Admin notified immediately)
  5. `Resolved` (Student confirms fix -> ticket locked & Admin/Staff notified)
- **Portable Email Adapter (`lib/ports/email.ts`, `lib/adapters/email/`, `lib/email/templates/`)**: Hexagonal `EmailPort` powered by Nodemailer (`smtp.gmail.com`) and `react-email` templates with `notification_logs` auditing.

## Quick Local Setup

1. Copy `.env.example` to `.env` and fill in your `DATABASE_URL`, Firebase `NEXT_PUBLIC_FIREBASE_*` keys, `ADMIN_BOOTSTRAP_EMAILS`, and Google SMTP credentials (`SMTP_USER`, `SMTP_PASS`).
2. Install dependencies:
   ```bash
   bun install
   ```
3. Start PostgreSQL & Adminer (or skip Docker and paste a Neon Cloud `DATABASE_URL` in `.env`):
   ```bash
   docker compose up -d
   ```
4. Push schema & seed starter records:
   ```bash
   bun run db:push
   bun run db:seed
   ```
5. Start the development server:
   ```bash
   bun dev
   ```

## Vercel + Neon Deployment

1. Create a free PostgreSQL database on **Neon** and copy its pooled `DATABASE_URL` (`?sslmode=require`).
2. Push the schema once: `DATABASE_URL="<neon-url>" bun run db:push && DATABASE_URL="<neon-url>" bun run db:seed`.
3. Import the repo in **Vercel** (`vercel.json` is pre-configured with `sin1` region, `maxDuration: 15`, and security headers) and paste the variables from `.env.example` into Vercel Project Settings.

## Useful Commands

- `bun run typecheck` — Run TypeScript typechecking (`tsc --noEmit`)
- `bun run lint` — Run Oxlint (`oxlint .`)
- `bun test` — Run unit & contract test suite
- `bun run build` — Run production Next.js build
- `bun run db:studio` — Open Drizzle Studio database explorer (or use Adminer at `http://localhost:8080`)
