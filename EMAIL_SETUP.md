# Resend Free Email Setup Guide

PassPoint uses **Resend Free** strictly through a server-side Supabase Edge Function (`supabase/functions/send-notification/index.ts`).

## Published Free-Tier Limits

- **3,000 emails / month**
- **100 emails / day** (PassPoint enforces a safety buffer cap of **95 emails/day** in the Edge Function)

> Note: Supabase's built-in default auth email service is heavily rate-limited for testing only. Configure custom SMTP (e.g., Resend SMTP) in Supabase Auth settings for reliable password reset & verification emails.

## 1. Obtain Free API Key

1. Sign up at https://resend.com (Free plan, no paid subscription required).
2. Create an API key with sending access (`re_...`).
3. Verify a custom domain or use Resend's sandbox sender (`onboarding@resend.dev`) for testing.

## 2. Configure Server-Side Secrets Only

```bash
supabase secrets set RESEND_API_KEY=re_xxxxxxxxxxxxx
supabase secrets set FROM_EMAIL="PassPoint <onboarding@resend.dev>"
supabase functions deploy send-notification
```

**NEVER** place `RESEND_API_KEY` in `.env` or Cloudflare Pages frontend variables.

## 3. Built-In Protections

- **Delivery Status & Logs:** Every send attempt writes to `public.notifications` (`sent`, `failed`, `skipped_unconfigured`, `rate_limited`).
- **Retry Handling:** Up to 2 automatic retries with backoff.
- **Rate Limiting:** Queries today's sent count and stops at 95/day.
- **Graceful Fallback:** If `RESEND_API_KEY` is missing or quota is exhausted, notifications remain visible in the **in-app notification center** without crashing pass issuance.
