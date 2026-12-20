// Supabase Edge Function: send-notification
// Zero-Cost Email Delivery via Resend Free (3,000 emails/month, 100 emails/day)
// Never exposes RESEND_API_KEY to the frontend!
// Deploy: supabase functions deploy send-notification
// Set secrets: supabase secrets set RESEND_API_KEY=re_xxx FROM_EMAIL="PassPoint <onboarding@resend.dev>"

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DAILY_LIMIT = 95; // Safety buffer under Resend Free's 100/day cap
const MAX_RETRIES = 2;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface NotificationPayload {
  recipient_email: string;
  event_type: 'pass_issued' | 'check_in' | 'reminder' | 'conflict_alert' | 'event_update';
  subject: string;
  body: string;
  pass_code?: string;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    const fromEmail = Deno.env.get('FROM_EMAIL') || 'PassPoint <onboarding@resend.dev>';

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const payload = (await req.json()) as NotificationPayload;

    if (!payload.recipient_email || !payload.subject || !payload.body) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Missing required fields' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 1. Always log in-app notification record first
    const { data: logRow, error: insertError } = await supabase
      .from('notifications')
      .insert({
        recipient_email: payload.recipient_email,
        channel: 'email',
        event_type: payload.event_type,
        subject: payload.subject,
        body: payload.body,
        status: resendApiKey ? 'pending' : 'skipped_unconfigured',
        error_message: resendApiKey ? null : 'RESEND_API_KEY not configured; preserved as in-app notification.',
      })
      .select()
      .single();

    if (insertError) throw insertError;

    // 2. Graceful fallback if Resend credentials are missing
    if (!resendApiKey) {
      return new Response(
        JSON.stringify({
          ok: true,
          status: 'skipped_unconfigured',
          message: 'Email credentials not configured. Notification logged safely for in-app viewing.',
          notification_id: logRow.id,
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. Enforce Resend Free daily quota rate limit (100/day, cap at 95 for safety)
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const { count: sentToday } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('channel', 'email')
      .eq('status', 'sent')
      .gte('created_at', startOfDay.toISOString());

    if ((sentToday ?? 0) >= DAILY_LIMIT) {
      await supabase
        .from('notifications')
        .update({
          status: 'rate_limited',
          error_message: `Daily free-tier safety cap (${DAILY_LIMIT}/100) reached.`,
        })
        .eq('id', logRow.id);

      return new Response(
        JSON.stringify({
          ok: false,
          status: 'rate_limited',
          message: 'Daily Resend Free limit buffer reached. Kept as in-app notification.',
        }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 4. Send via Resend API with simple retry
    let lastError = '';
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [payload.recipient_email],
            subject: payload.subject,
            text: payload.body,
          }),
        });

        const data = await res.json();
        if (res.ok) {
          await supabase
            .from('notifications')
            .update({
              status: 'sent',
              provider_message_id: data.id ?? null,
              retry_count: attempt,
            })
            .eq('id', logRow.id);

          return new Response(
            JSON.stringify({ ok: true, status: 'sent', id: data.id, notification_id: logRow.id }),
            { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        lastError = data?.message || `HTTP ${res.status}`;
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    }

    await supabase
      .from('notifications')
      .update({
        status: 'failed',
        retry_count: MAX_RETRIES,
        error_message: lastError,
      })
      .eq('id', logRow.id);

    return new Response(
      JSON.stringify({ ok: false, status: 'failed', error: lastError }),
      { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
