# Smart Campus IS — Engineering Architecture

## Architecture Pattern
Hexagonal (Ports & Adapters) + Modular Monolith on Next.js 16 App Router.

- **Configuration (`config/app.config.ts`, `lib/config/env.ts`)**: Centralized Zod-validated server and client runtime configuration.
- **Domain Layer (`lib/domain/`)**: Pure framework-agnostic TypeScript modules (`constants.ts`, `types.ts`, `categories.ts`, `formatters.ts`, `filters.ts`, `metrics.ts`, `rbac.ts`, `seed-data.ts`, and `schemas/`).
- **Database Layer (`db/`)**: Drizzle ORM (`0.45.4`) with separated schema modules (`db/schema/enums.ts`, `users.ts`, `complaints.ts`, `notifications.ts`, `index.ts`) supporting Docker PostgreSQL locally and Neon Cloud PostgreSQL (auto-TLS + serverless pool sizing) with zero code changes.
- **Ports (`lib/ports/contracts.ts`, `lib/ports/email.ts`)**: Segregated (ISP) contracts for `AuthPort`, `ComplaintRepository`, `CampusBackendPlugin`, and `EmailPort`.
- **Adapters (`lib/adapters/`)**:
  - `http/`: Next.js App Router REST backend (`app/api/*`) backed by PostgreSQL + Drizzle ORM + Firebase ID Token verification (`jose`).
  - `firebase/`: Firebase Auth-only SDK (`signInWithPopup`, `signInWithEmailAndPassword`, `createUserWithEmailAndPassword`, `sendPasswordResetEmail`, `onIdTokenChanged`).
  - `local/`: Local sandbox plugin (`localStorage` + `sessionStorage`) preserving full 5-state workflow parity when `NEXT_PUBLIC_ENABLE_DEMO_MODE="true"`.
  - `email/`: Portable `EmailPort` implementations (`smtp-email-adapter.ts` via Nodemailer v10+, `console-email-adapter.ts` for tests) rendering `react-email` templates.
- **File Upload Pipeline (`lib/utils/file-upload.ts`)**: Validates MIME type and binary file magic bytes (JPEG/PNG/WebP), scales down and compresses up to 3 evidence photos under 90KB each.

## Strict Multi-Role Isolation (Student · Staff · Admin)
- **Navigation Isolation**: `WorkspaceSidebar` renders strictly `getNavPoliciesForRole(user.role)`—never leaking Admin or Staff items into Student navigation.
- **Route Isolation**: Every route in `app/(workspace)/` is wrapped in `RouteGuard` enforcing explicit `allowedRoles` and `requiredPermission`.
- **Server API & Data Isolation**: Every `/api/*` route verifies Firebase JWT signatures via `jose`, resolves authoritative role from PostgreSQL `users`, scopes queries to `userId == uid` (Student), `assignedStaffUid == uid` (Staff), or campus-wide (Admin), and strips `isInternal` notes from Student responses and emails.
