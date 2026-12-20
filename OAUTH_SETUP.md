# Google OAuth Free Setup Guide (Supabase Auth)

## 1. Create Free Google OAuth Credentials

1. Open https://console.cloud.google.com/apis/credentials (standard Google OAuth 2.0 is free).
2. Configure **OAuth Consent Screen** (External, Testing/Published) with scopes: `email`, `profile`, `openid`.
3. Create **Credentials → OAuth client ID → Web application**.
4. Add **Authorized JavaScript origins**:
   - `http://localhost:5173`
   - `https://<your-project>.pages.dev`
5. Add **Authorized redirect URI** (from Supabase Dashboard → Auth → Providers → Google):
   - `https://<your-supabase-ref>.supabase.co/auth/v1/callback`

## 2. Enable in Supabase Free

1. In Supabase Dashboard → **Authentication → Providers → Google**, toggle **Enabled**.
2. Paste your Google **Client ID** and **Client Secret**.
3. Under **Authentication → URL Configuration**:
   - **Site URL:** `https://<your-project>.pages.dev`
   - **Redirect URLs:** add `http://localhost:5173/**` and `https://<your-project>.pages.dev/**`

## 3. Fallback Behavior

If OAuth credentials are not configured, PassPoint remains fully usable via Supabase Email/Password auth or Local Demo Mode with role switching (`admin`, `volunteer`, `student`).
