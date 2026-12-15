# Dentallyy

Dentallyy (package name `h-dental-frontend`) is a dental-clinic ERP for a small or mid-size practice. Staff sign in, then manage patients, appointments, treatment plans, payments, inventory, services, and a short operations report. The interface is Vietnamese. A dashboard can ask a server-side model for a short Vietnamese summary of aggregate clinic numbers.

The hosted pilot is [https://dentallyy.vercel.app](https://dentallyy.vercel.app).

## Features

- Email and password sign-in through Appwrite, with the server checking that session before it will call OpenAI.
- Patient records, appointments, treatment plans, payments, inventory, services, and staff.
- Role-based navigation for super admin, branch admin, doctor, and staff.
- Appointment booking that blocks a dentist's overlapping visits, not only an exact clock time.
- Dashboard AI summary of anonymous totals (patient trend, schedule, low stock, double-booked dentists).

## Roles

Appwrite user labels are the source of the role. A matching staff document is optional; doctors are also looked up in the staff collection by their auth user id.

| Role | Label | What they see |
| --- | --- | --- |
| `super_admin` | `SADMIN` | Whole clinic: dashboard, patients, schedule, treatments, payments, inventory, reports, staff, services, settings |
| `branch_admin` | `BADMIN` | Same screens, with list queries scoped to their branch when a staff profile is loaded |
| `doctor` | `DOCTOR` | Patients, appointments, treatments, settings. The home page sends them to patients |
| `staff` | `STAFF` | Settings. The home page sends them there |

The staff screen currently lists documents with `role = doctor` only. That filter is pre-existing.

## Architecture

The browser talks to Appwrite Cloud for almost all data. Next.js has three server routes: it checks the signed-in user, optionally checks an appointment overlap, and calls OpenAI with a key that never reaches the browser.

```mermaid
flowchart LR
  subgraph browser [Browser]
    UI[Next.js App Router UI]
  end
  subgraph vercel [Next.js server]
    MW[middleware]
    Auth["/api/auth/session"]
    Conflict["/api/appointments/conflicts"]
    AI["/api/openai"]
  end
  Appwrite[(Appwrite Cloud)]
  OpenAI[OpenAI API]

  UI -->|email session and documents| Appwrite
  UI -->|15 min JWT| Auth
  Auth -->|verify JWT| Appwrite
  Auth -->|httpOnly cookie| MW
  MW -->|verify JWT on page loads| Appwrite
  UI -->|dentist, day, time| Conflict
  Conflict -->|list that day's rows| Appwrite
  UI -->|aggregate counts only| AI
  AI -->|server key| OpenAI
```

Login still happens in the browser with `account.createEmailPasswordSession`. After Appwrite accepts it, the app asks for a JWT and the server verifies that JWT before setting an httpOnly cookie named `dently_session`. Middleware requires that cookie on every page except login, forgot-password, and change-password. The cookie expires with the JWT (15 minutes) and the client refreshes it while the tab is in use.

The OpenAI route allows 8 analyses per user and 40 across the instance in a 10-minute window. The limiter is in memory, so each Vercel instance counts separately.

Appointment overlap is decided by a pure function in `src/lib/appointments/overlap.ts`. The form loads that dentist's rows for the chosen day (not the first 20 appointments in the database) and treats cancelled visits as free. A visit occupies `[start, start + duration)`. The browser also asks `/api/appointments/conflicts`, which repeats the check with the user's session. If that route cannot be reached, the local check still blocks obvious overlaps. A client that writes straight to Appwrite can still skip both checks. Enforcing this on the server, with collection permissions that reject direct creates, is the next step.

## Tech stack

- Next.js 15 App Router, React 19, TypeScript
- Tailwind CSS and shadcn/ui
- TanStack Query, React Hook Form, Zod
- Appwrite Cloud Web SDK in the browser
- OpenAI official SDK, server-only
- Vitest for pure functions

## Local setup

```bash
npm ci
cp .env.example .env.local
# fill Appwrite endpoint, project, and collection ids
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). You need an Appwrite user whose labels are `SADMIN`, `BADMIN`, `DOCTOR`, or `STAFF`.

```bash
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Environment variables

Every variable the code reads is listed in `.env.example`. Do not commit real values.

| Variable | Where it is read |
| --- | --- |
| `NEXT_PUBLIC_APPWRITE_ENDPOINT` | Browser SDK, middleware, API routes, seed script |
| `NEXT_PUBLIC_APPWRITE_PROJECT_ID` | Same |
| `NEXT_PUBLIC_DATABASE_ID` and `NEXT_PUBLIC_*_COLLECTION` | Browser SDK, conflict route, seed script |
| `OPENAI_API_KEY` | `src/app/api/openai/route.ts` only |
| `OPENAI_MODEL` | Same route, optional, defaults to `gpt-4o-mini` |
| `APPWRITE_API_KEY` | `scripts/seed-demo.ts` only |
| `SEED_DEMO_CONFIRM` | Seed script. Must be `yes` or the script exits |
| `DEMO_USER_PASSWORD` | Seed script, optional |

`NEXT_PUBLIC_*` values are inlined at build time. On Vercel, set them before the production build. `OPENAI_API_KEY` must be set on the server for the dashboard summary. The app still runs without it; the AI card reports that analysis failed.

The API key for Appwrite is not required for login or for the AI route. Login uses the user's own JWT.

## Deployment

The app is built with `output: 'standalone'` and deployed on Vercel. Set the env vars above in the Vercel project, then redeploy so the `NEXT_PUBLIC_*` values are baked into the client and middleware.

Appwrite collection permissions must keep allowing signed-in users to read and write the documents the UI already touches. The new server routes use the user's JWT, so they see the same rows the browser can see. They do not use an admin key.

Confirm in the Appwrite console:

- Auth users have one of `SADMIN`, `BADMIN`, `DOCTOR`, `STAFF`.
- The staff document for a doctor stores that auth user id in `id`.
- `OPENAI_API_KEY` exists only as a server env var.

## Demo data

`scripts/seed-demo.ts` creates a branch named **Demo Clinic** plus fake patients, one doctor and two other staff profiles, services, appointments, treatments, payments, and inventory. It also ensures four logins:

| Role | Email |
| --- | --- |
| super_admin | `demo.super@dentallyy.test` |
| branch_admin | `demo.branch@dentallyy.test` |
| doctor | `demo.doctor@dentallyy.test` |
| staff | `demo.staff@dentallyy.test` |

The password is `DemoClinic#2026` unless `DEMO_USER_PASSWORD` is set. These are fake addresses on the `.test` domain.

The script will not write anything until you opt in, and it has not been run against a live project from this change:

```bash
# .env.local must contain APPWRITE_API_KEY and the public Appwrite ids
SEED_DEMO_CONFIRM=yes npm run seed:demo
```

The API key needs `users.write` and `databases.write`. Documents are created with read/update/delete for authenticated users (`Role.users()`). If a collection rejects those permissions, Appwrite's error is printed and nothing else is retried. Running the script again after **Demo Clinic** exists only ensures the four users; it does not add a second copy of the rows. Delete that branch in the console if you want a clean seed.

The staff screen will show the demo doctor. Branch admin and staff accounts sign in through their labels; they do not appear in the doctor-only staff query.

## Roadmap

1. **This pass:** session checks, rate limit, overlap detection, patient counts, lint during build, docs, seed script.
2. **Next:** enforce appointment conflicts in Appwrite (permissions or a server create), so a direct client write cannot skip the check.
3. Typed Appwrite documents, so `@typescript-eslint/no-explicit-any` can be an error again.
4. Zod 4 / OpenAI SDK 7 when the form schemas are ready for that major bump. `npm audit` still reports those as high and the safe non-major fix does not cover them.
5. More pilot feedback: real branch permissions, staff list for every role, and richer appointment editing (the "đổi lịch" action still opens the create form).
