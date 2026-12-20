# Database Backup & Recovery Guide

> **IMPORTANT:** Supabase Free **does not** include automatic daily backups or point-in-time recovery (PITR), and projects pause after **7 days of inactivity**.

## 1. Client-Side Zero-Cost Backups (Recommended Before & After Event)

1. Open **PassPoint → Auth & Settings**.
2. Click **Export Passes CSV** for a spreadsheet-ready roster of all passes and check-ins.
3. Click **Full JSON Snapshot** to archive workshops, passes, check-in logs, offline queues, conflicts, and notifications locally.

## 2. Direct PostgreSQL Export (`pg_dump`)

Using your Supabase Free connection string (Session Pooler / Direct):

```bash
pg_dump "postgresql://postgres:<PASSWORD>@db.<PROJECT_REF>.supabase.co:5432/postgres" \
  --schema=public --no-owner --no-privileges \
  -f passpoint-backup-$(date +%F).sql
```

## 3. Restoring From Backup

To restore into a fresh Supabase Free project:

1. Run [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql).
2. Import your data-only SQL dump (`psql "$DATABASE_URL" -f passpoint-backup.sql`) or bulk-import the CSV roster via **Passes & QR → Import CSV**.

## 4. Preventing Project Pause

- Before event week, sign in to the Supabase Dashboard and ensure the project status is **Active**.
- No paid tier upgrade is required to unpause a Free project (one-click restore in dashboard).
