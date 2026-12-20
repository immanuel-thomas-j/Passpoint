<div align="center">

<img src="https://img.shields.io/badge/PassPoint-One%20Pass.%20Every%20Entry.%20Even%20Offline.-1E2547?style=for-the-badge&logo=ticktick&logoColor=FFFFFF" alt="PassPoint" />

# PassPoint
### Offline-First Event Pass & Check-In Desk · Built for ShipFast (15-Hour Sprint)

[![React](https://img.shields.io/badge/Frontend-React%2019%20+%20TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Build%20Tool-Vite%208-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/UI-Tailwind%20CSS%20v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Database-Supabase%20PostgreSQL%20+%20RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com)
[![Cloudflare Pages](https://img.shields.io/badge/Hosting-Cloudflare%20Pages%20Free-F38020?style=flat-square&logo=cloudflare&logoColor=white)](https://pages.cloudflare.com)
[![IndexedDB](https://img.shields.io/badge/Offline-IndexedDB%20+%20Service%20Worker-1E2547?style=flat-square)](#offline-first-architecture)
[![Budget](https://img.shields.io/badge/Recurring%20Cost-$0%2Fmonth-059669?style=flat-square)](./FREE_TIER_GUIDE.md)

**One pass. Every entry. Even offline.**  
Web Crypto QR Tokens · Camera & Manual Door Scanning · Atomic Duplicate Blocking · Durable IndexedDB Queue · Multi-Gate Conflict Resolution · Role-Based Access

[GitHub Repository](https://github.com/immanuel-thomas-j/Passpoint) · [Setup & Deployment](./CLOUDFLARE_DEPLOYMENT.md) · [Free-Tier Audit](./FREE_TIER_GUIDE.md) · [LinkedIn (Immanuel Thomas J)](https://www.linkedin.com/in/immanuel-thomas-j/)

</div>

---

## Repository Access & QR Code

| GitHub Repository | Architecture |
|---|---|
| <img src="https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=https://github.com/immanuel-thomas-j/Passpoint" alt="PassPoint GitHub Repo QR" width="140" /> | **Static SPA + Supabase Free ($0/mo)**<br/>Cloudflare Pages (`dist/` + `_redirects`)<br/>Supabase PostgreSQL + Auth + RLS + Realtime<br/>Browser-native IndexedDB + Service Worker (`sw.js`) |
| **[github.com/immanuel-thomas-j/Passpoint](https://github.com/immanuel-thomas-j/Passpoint)** | **Author:** [Immanuel Thomas J](https://www.linkedin.com/in/immanuel-thomas-j/) |

---

## The Problem

Campus festivals with **500+ students** and multiple concurrent workshops frequently suffer from manual paper/spreadsheet check-ins, pass sharing (duplicate screenshots at the door), and **auditorium Wi-Fi dropouts** mid-rush.

**PassPoint** unifies pass issuance, cryptographic QR verification, duplicate entry blocking, and offline-first door check-ins in one platform—engineered to run on a strict **\$0/month recurring budget**.

---

## Offline-First Architecture

- **Pre-Cached Pass Registry:** When online, PassPoint syncs `workshops`, `passes`, `check_in_logs`, and `conflicts` from Supabase into local **IndexedDB** (`idb`).
- **Durable Offline Check-In (`Scan -> Store -> Sync`):**
  1. **Scan:** Volunteers verify QR codes locally via `@zxing/browser` camera scanning or manual Pass Code / Roll No lookup.
  2. **Store:** When Wi-Fi drops (or network timeouts occur even if `navigator.onLine` stays `true`), every scan is written atomically to the IndexedDB `offlineQueue` with a unique `idempotency_key` *before* displaying an amber **PROVISIONAL** acceptance banner. Local duplicate checks continue blocking repeat scans offline.
  3. **Sync:** On startup, browser `online` event, Background Sync (where supported), or manual **Sync Now**, queued check-ins replay idempotently against Supabase's `check_in_pass` RPC (`SELECT ... FOR UPDATE`). Concurrent offline scans across different gates are flagged in **Offline & Conflicts** for admin resolution.
- **PWA App Shell ([`public/sw.js`](public/sw.js)):** Caches static SPA assets for offline availability and handles optional Web Push (VAPID) notifications.

---

## Core Modules & Role-Based Access

| Role / Route | What it does |
|---|---|
| **Public Home & Auth** (`/`, `/login`) | Product overview, live event stats, 2×2 workshop schedule with seat availability, offline reliability explainer, and role-based login (Email/Password + 1-click Demo Login) |
| **Organizer Dashboard** (`/dashboard`, Admin only) | Live KPIs, Auditorium Readiness Summary, Workshop Attendance Recharts comparison, Gate Health Status, and Recent Check-In Activity |
| **Passes & QR** (`/passes`) | Admin pass issuance (React Hook Form + Zod), CSPRNG QR token generation (`qrcode` + Web Crypto API), PNG download / print modal, bulk CSV import/export (`papaparse`), and pass revocation; read-only directory lookup for volunteers |
| **Check-In Desk** (`/check-in`) | Live camera QR scanner (`@zxing/browser`), manual Pass Code / Roll No entry, workshop door restriction filter, color-coded verdict banners (`VERIFIED`, `PROVISIONAL`, `DUPLICATE BLOCKED`, `INVALID`, `REVOKED`, `WRONG DOOR`), and recent door scans |
| **Offline & Conflicts** (`/sync`) | Inspect durable IndexedDB offline queue, trigger manual **Sync Now**, and Admin conflict resolution (`Keep Scan A` / `Keep Scan B` with audit notes) |
| **Student Pass Wallet** (`/my-passes`, Student only) | Uses the student's saved Profile to register for workshops (1 active pass per email per workshop) and display downloadable/printable QR passes |
| **Profile & Preferences** (`/profile`, `/settings`) | Unified user profile (`full_name`, `phone`, `student_id`, `department`, `section`), optional browser alerts, and Admin CSV/JSON backup exports |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router, Framer Motion, Recharts, Lucide React
- **Forms & Data:** React Hook Form, Zod, PapaParse
- **QR & Offline:** `qrcode`, `@zxing/browser`, `idb` (IndexedDB), Web Crypto API, Service Worker (`public/sw.js`)
- **Backend & Auth:** Supabase Free (PostgreSQL, Auth, Row Level Security, PL/pgSQL `FOR UPDATE` RPC, Realtime, Edge Functions)
- **Email (Optional):** Resend Free via server-side Supabase Edge Function (`supabase/functions/send-notification/index.ts`, capped at 95/day)
- **Hosting:** Cloudflare Pages Free (`public/_redirects` SPA fallback)

---

## Database Schema & Security (Supabase)

Defined in `supabase/migrations/`:
1. [`001_init.sql`](supabase/migrations/001_init.sql) — Normalized tables (`profiles`, `workshops`, `passes`, `check_in_logs`, `conflicts`, `notifications`, `push_subscriptions`), performance indexes, RLS policies, auto-profile trigger, atomic `check_in_pass` RPC (`FOR UPDATE` row locking + idempotency + multi-gate conflict detection), and 4 seeded workshops (500 total seats).
2. [`002_profile_fields.sql`](supabase/migrations/002_profile_fields.sql) — Adds `phone`, `department`, `section`, `profile_completed` to `profiles`, updates `handle_new_user()`, and adds student self-registration RLS policies.

---

## Running Locally

### 1. Clone & Install
```bash
git clone https://github.com/immanuel-thomas-j/Passpoint.git
cd Passpoint
npm install
```

### 2. Configure Environment (Optional for Local Demo Mode)
```bash
cp .env.example .env
# Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY)
```
Run [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql) and [`supabase/migrations/002_profile_fields.sql`](supabase/migrations/002_profile_fields.sql) in your Supabase SQL Editor.

### 3. Start Dev Server & Build
```bash
npm run dev
# Production build:
npm run build
```

### Demo Roles (Available on `/login`)
- **Organizer / Admin:** `organizer@campus.edu`
- **Gate Volunteer:** `volunteer@campus.edu`
- **Student Attendee:** `aarav.sharma@campus.edu`

---

## Documentation
- [FREE_TIER_GUIDE.md](./FREE_TIER_GUIDE.md) — \$0/month quota audit, risks, and fallbacks
- [SUPABASE_SETUP.md](./SUPABASE_SETUP.md) — Database migration, RLS, and Edge Function setup
- [CLOUDFLARE_DEPLOYMENT.md](./CLOUDFLARE_DEPLOYMENT.md) — Cloudflare Pages Free deployment guide
- [EMAIL_SETUP.md](./EMAIL_SETUP.md) — Optional Resend Free setup & rate limiting
- [DATABASE_BACKUP.md](./DATABASE_BACKUP.md) — Manual export & recovery instructions
- [SUBMISSION_GUIDE.md](./SUBMISSION_GUIDE.md) — ShipFast Part 2 template & 90-second demo script

## Assumptions & Limitations
- 500 seats are distributed evenly across 4 technical workshops (**125 seats each**), with 1 active pass per student email per workshop.
- Supabase Free projects can pause after 7 days of inactivity and do not include automated backups; manual CSV/JSON backups are built into **Settings** (Admin).
