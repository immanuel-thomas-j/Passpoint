# Zero-Cost Free-Tier Guide & Cost-Control Policy

PassPoint enforces a strict **\$0/month recurring infrastructure budget**. No paid plans, paid APIs, or billing-dependent services are used.

## External Services & Published Free-Tier Limits

| Service | Purpose | Free-Tier Limits | Upgrade Risk | Fallback Behaviour |
| --- | --- | --- | --- | --- |
| **Supabase Free** | PostgreSQL, Auth, RLS, RPC, Realtime, Edge Functions | 500 MB DB, 50,000 MAU, 1 GB Storage, 5 GB egress, 2M Realtime msgs/mo, 200 peak connections, 500k Edge Function invocations/mo | **Pause after 7 days idle.** No automatic backups. Exceeding limits requires manual opt-in upgrade. | Local IndexedDB mode continues working offline if paused or unreachable. Manual CSV/JSON backups exported client-side. |
| **Cloudflare Pages Free** | Static Vite SPA hosting, HTTPS, CI/CD, `*.pages.dev` | Unlimited static bandwidth (fair use), 500 builds/month | None for static assets if paid Workers/R2 are not enabled. | Run `npm run preview` locally or serve `dist/` from any static host. |
| **Google Cloud OAuth** | Optional Google Sign-In | Free for standard OAuth 2.0 consent & sign-in | None for normal sign-in scopes (`email`, `profile`, `openid`). | Email/password login via Supabase Auth or local demo mode. |
| **Resend Free** | Optional transactional email | 3,000 emails/month, 100 emails/day | Hard daily/monthly limit stops sends unless upgraded. | Edge Function enforces safety cap (`95/day`). Missing keys or quota hits fall back to in-app notifications. |
| **Web Push (VAPID)** | Optional browser notifications | Free W3C standard (no third-party paid service) | None. | In-app notification center works independently without push permission. |

## Cost-Protection Rules

1. **Never upgrade automatically:** No auto-scaling or paid billing add-ons are enabled.
2. **No privileged keys in frontend:** `SUPABASE_SERVICE_ROLE_KEY` and `RESEND_API_KEY` stay strictly in Supabase Edge Function secrets.
3. **Minimal Realtime surface:** Only `passes` and `conflicts` tables are enabled for Realtime (with `eventsPerSecond: 2`) to stay far below 2M messages/month.
4. **No repeated polling:** Data loads once on startup and updates on user actions, reconnection events, or explicit **Sync Now**.
5. **No paid analytics or QR APIs:** All QR codes (`qrcode`), camera scanning (`@zxing/browser`), charts (`recharts`), and CSV exports (`papaparse`) run locally in the browser.

## Monitoring & Alerts

- Check **Supabase Dashboard → Reports** before event day to confirm DB size is under 500 MB.
- Check **Resend Dashboard → Emails** to monitor the 100/day free cap.
- Note: Free-tier usage alerts reduce surprise but do not replace manual monitoring. No SLA is implied by free tiers.
