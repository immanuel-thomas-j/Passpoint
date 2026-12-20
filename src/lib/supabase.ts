import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseKey &&
    !supabaseUrl.includes('your-project') &&
    !supabaseKey.includes('your-anon-key') &&
    !supabaseKey.includes('your_key_here')
);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
      realtime: {
        params: {
          // Conservative event rate to stay comfortably under Supabase Free 2M msg/mo limit
          eventsPerSecond: 2,
        },
      },
    })
  : null;

export const getSupabaseStatus = () => ({
  configured: isSupabaseConfigured,
  url: isSupabaseConfigured ? supabaseUrl : null,
  hasVapidKey: Boolean(import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim()),
});
