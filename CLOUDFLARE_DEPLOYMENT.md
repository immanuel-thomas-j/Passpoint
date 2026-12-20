# Cloudflare Pages Free Deployment Guide

PassPoint is deployed as a **static Vite SPA** on **Cloudflare Pages Free** (\$0/month, free HTTPS, free `*.pages.dev` subdomain, automatic GitHub deployments).

## 1. Repository Prep

- `public/_redirects` is already included with:
  ```
  /*    /index.html   200
  ```
  This ensures deep links (`/passes`, `/check-in`, `/sync`, `/workshops`, `/settings`) resolve cleanly inside the React SPA without 404 errors.

## 2. Connect GitHub to Cloudflare Pages

1. Log in to https://dash.cloudflare.com (Free account, **no paid plan required**).
2. Go to **Workers & Pages → Create → Pages → Connect to Git**.
3. Select your public GitHub repository containing PassPoint.
4. Use these build settings:
   - **Framework preset:** `Vite`
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
5. Add **Environment Variables** (Production & Preview):
   - `VITE_SUPABASE_URL` (optional — app still runs in IndexedDB offline mode without it)
   - `VITE_SUPABASE_ANON_KEY` (optional)
   - `VITE_VAPID_PUBLIC_KEY` (optional)
   - **Never** add `RESEND_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` here.
6. Click **Save and Deploy**.

## 3. Verify Free Deployment

- Visit your generated `https://<project>.pages.dev` URL.
- Confirm HTTPS lock icon is active.
- Refresh `/check-in` directly to verify SPA routing fallback via `_redirects`.
- Open DevTools → Application → Service Workers to verify `sw.js` is registered for offline mode.

## 4. Cost Safety

- Do **not** enable paid Workers plans, R2 paid buckets, or paid add-ons.
- Static assets on Cloudflare Pages Free do not incur per-request compute charges.
