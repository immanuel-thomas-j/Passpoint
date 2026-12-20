# Supabase Free Setup Guide

## 1. Create a Free Project

1. Sign in to https://supabase.com and create a new project on the **Free** plan (\$0/month).
2. Choose a region closest to your campus.
3. **Do not** select paid compute add-ons or point-in-time recovery.

## 2. Apply the Database Schema

1. Open **SQL Editor** in your Supabase Dashboard.
2. Paste the contents of [`supabase/migrations/001_init.sql`](./supabase/migrations/001_init.sql) and click **Run**.
3. Verify tables created: `profiles`, `workshops` (seeded with 4 workshops = 500 seats), `passes`, `check_in_logs`, `conflicts`, `notifications`, `push_subscriptions`.
4. Verify the atomic RPC function `public.check_in_pass` exists.

## 3. Configure Minimal Realtime (Quota Protection)

In **Database → Replication**, enable Realtime **only** for:
- `public.passes`
- `public.conflicts`

Do not enable Realtime on `check_in_logs` or `notifications` to preserve the 2M monthly message free quota.

## 4. Connect the Frontend

1. Copy `.env.example` to `.env`.
2. In **Project Settings → API**, copy:
   - `Project URL` → `VITE_SUPABASE_URL`
   - `anon public` key → `VITE_SUPABASE_ANON_KEY`
3. **Never** copy the `service_role` key into `.env` or frontend code.

## 5. Deploy Optional Email Edge Function

```bash
npm install -g supabase
supabase login
supabase link --project-ref <your-project-ref>
supabase secrets set RESEND_API_KEY=re_xxxxxxxxxxxxx
supabase secrets set FROM_EMAIL="PassPoint <onboarding@resend.dev>"
supabase functions deploy send-notification
```

## 6. Important Free-Tier Caveats

- Projects pause automatically after **7 days of inactivity** (restore from dashboard in 1 click).
- **No automatic backups** on Free plan — follow [DATABASE_BACKUP.md](./DATABASE_BACKUP.md).
