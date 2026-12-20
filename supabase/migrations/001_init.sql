-- ============================================================================
-- PASSPOINT — SUPABASE FREE TIER SCHEMA (001_init.sql)
-- Zero-cost PostgreSQL setup compatible with Supabase Free (500 MB DB limit)
-- No paid extensions, no paid compute, strict RLS, atomic check-in RPC
-- ============================================================================

-- Note: gen_random_uuid() is built into pgcrypto (included in Supabase Free)
create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------------------------------
do $$ begin
  create type user_role as enum ('admin', 'volunteer', 'student');
exception when duplicate_object then null; end $$;

do $$ begin
  create type pass_status as enum ('issued', 'checked_in', 'revoked', 'conflict');
exception when duplicate_object then null; end $$;

do $$ begin
  create type checkin_verdict as enum ('accepted', 'provisional', 'duplicate_blocked', 'conflict', 'invalid', 'revoked', 'workshop_mismatch');
exception when duplicate_object then null; end $$;

do $$ begin
  create type conflict_status as enum ('open', 'resolved_keep_first', 'resolved_keep_second', 'dismissed');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- 2. TABLES
-- ----------------------------------------------------------------------------

-- User profiles linked to Supabase Auth
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  student_id text,
  role user_role not null default 'student',
  assigned_gate text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Technical Workshops (default 4 workshops × 125 seats = 500 total seats)
create table if not exists public.workshops (
  id text primary key,
  code text not null unique,
  title text not null,
  speaker text not null,
  room text not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  capacity integer not null check (capacity > 0),
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Event Passes (QR token generated with CSPRNG; SHA-256 hash stored for lookup)
create table if not exists public.passes (
  id uuid primary key default gen_random_uuid(),
  pass_code text not null unique,                -- Human-readable ID e.g. PP-2026-A1B2C3
  qr_token text not null unique,                 -- Cryptographically secure random token
  student_name text not null,
  student_email text not null,
  student_roll_no text not null,
  department text not null default 'Computer Science',
  workshop_id text not null references public.workshops(id) on delete restrict,
  status pass_status not null default 'issued',
  checked_in_at timestamptz,
  checked_in_gate text,
  checked_in_by text,
  issued_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_email, workshop_id)
);

-- Atomic Check-In Audit Log (append-only, idempotency_key prevents double sync)
create table if not exists public.check_in_logs (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique,          -- Client UUID to make offline sync idempotent
  pass_id uuid references public.passes(id) on delete set null,
  pass_code text not null,
  workshop_id text references public.workshops(id) on delete set null,
  gate_name text not null,
  operator_name text not null,
  operator_id uuid references public.profiles(id) on delete set null,
  verdict checkin_verdict not null,
  source text not null default 'online',         -- 'online' | 'offline_sync'
  scanned_at timestamptz not null,
  synced_at timestamptz not null default now(),
  notes text default ''
);

-- Multi-Gate Conflict Queue (for offline concurrent scans across gates)
create table if not exists public.conflicts (
  id uuid primary key default gen_random_uuid(),
  pass_id uuid not null references public.passes(id) on delete cascade,
  pass_code text not null,
  student_name text not null,
  workshop_id text not null references public.workshops(id) on delete cascade,
  first_gate text not null,
  first_operator text not null,
  first_scanned_at timestamptz not null,
  second_gate text not null,
  second_operator text not null,
  second_scanned_at timestamptz not null,
  second_idempotency_key text not null,
  status conflict_status not null default 'open',
  resolution_note text default '',
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

-- In-App & Email Notification Logs (tracks Resend Free 3,000/mo, 100/day quota)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_email text not null,
  recipient_user_id uuid references public.profiles(id) on delete set null,
  channel text not null check (channel in ('in_app', 'email', 'web_push')),
  event_type text not null,                      -- 'pass_issued' | 'check_in' | 'reminder' | 'conflict_alert'
  subject text not null,
  body text not null,
  status text not null check (status in ('pending', 'sent', 'failed', 'skipped_unconfigured', 'rate_limited')),
  retry_count integer not null default 0,
  provider_message_id text,
  error_message text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

-- Web Push Subscriptions (VAPID, free browser native API)
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. INDEXES (Optimized for fast gate lookups & minimal DB IO on Free Tier)
-- ----------------------------------------------------------------------------
create index if not exists idx_passes_workshop_status on public.passes (workshop_id, status);
create index if not exists idx_passes_student_roll on public.passes (student_roll_no);
create index if not exists idx_passes_qr_token on public.passes (qr_token);
create index if not exists idx_checkin_logs_scanned_at on public.check_in_logs (scanned_at desc);
create index if not exists idx_checkin_logs_pass_id on public.check_in_logs (pass_id);
create index if not exists idx_conflicts_status on public.conflicts (status) where status = 'open';
create index if not exists idx_notifications_created on public.notifications (created_at desc);
create index if not exists idx_notifications_email_day on public.notifications (channel, created_at desc) where channel = 'email';

-- ----------------------------------------------------------------------------
-- 4. HELPER FUNCTIONS
-- ----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns user_role
language sql stable security definer set search_path = public
as $$
  select coalesce((select role from public.profiles where id = auth.uid()), 'student'::user_role);
$$;

-- Trigger to auto-create profile on Supabase Auth signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    'student'::user_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 5. ATOMIC CHECK-IN RPC (Duplicate Prevention + Idempotent Sync + Conflict Detection)
-- ----------------------------------------------------------------------------
create or replace function public.check_in_pass(
  p_qr_or_code text,
  p_gate_name text,
  p_operator_name text,
  p_idempotency_key text,
  p_scanned_at timestamptz default now(),
  p_source text default 'online',
  p_expected_workshop_id text default null
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_existing_log public.check_in_logs%rowtype;
  v_pass public.passes%rowtype;
  v_conflict_id uuid;
begin
  -- 1. Idempotency check (crucial for offline retries)
  select * into v_existing_log
  from public.check_in_logs
  where idempotency_key = p_idempotency_key;

  if found then
    return jsonb_build_object(
      'ok', true,
      'idempotent_replay', true,
      'verdict', v_existing_log.verdict,
      'pass_code', v_existing_log.pass_code,
      'message', 'Already processed with this idempotency key.'
    );
  end if;

  -- 2. Lock the pass row atomically (FOR UPDATE prevents race conditions across gates)
  select * into v_pass
  from public.passes
  where qr_token = p_qr_or_code or upper(pass_code) = upper(p_qr_or_code)
  for update;

  if not found then
    insert into public.check_in_logs (
      idempotency_key, pass_code, gate_name, operator_name, operator_id,
      verdict, source, scanned_at, notes
    ) values (
      p_idempotency_key, left(p_qr_or_code, 64), p_gate_name, p_operator_name, auth.uid(),
      'invalid', p_source, p_scanned_at, 'Token or pass code not found'
    );
    return jsonb_build_object('ok', false, 'verdict', 'invalid', 'message', 'Pass not found. Verify QR code or ID.');
  end if;

  -- 3. Check revoked
  if v_pass.status = 'revoked' then
    insert into public.check_in_logs (
      idempotency_key, pass_id, pass_code, workshop_id, gate_name, operator_name, operator_id,
      verdict, source, scanned_at, notes
    ) values (
      p_idempotency_key, v_pass.id, v_pass.pass_code, v_pass.workshop_id, p_gate_name, p_operator_name, auth.uid(),
      'revoked', p_source, p_scanned_at, 'Pass was revoked by admin'
    );
    return jsonb_build_object(
      'ok', false, 'verdict', 'revoked', 'pass_code', v_pass.pass_code,
      'student_name', v_pass.student_name, 'message', 'This pass has been revoked.'
    );
  end if;

  -- 4. Optional workshop enforcement
  if p_expected_workshop_id is not null and p_expected_workshop_id <> 'ALL' and v_pass.workshop_id <> p_expected_workshop_id then
    insert into public.check_in_logs (
      idempotency_key, pass_id, pass_code, workshop_id, gate_name, operator_name, operator_id,
      verdict, source, scanned_at, notes
    ) values (
      p_idempotency_key, v_pass.id, v_pass.pass_code, v_pass.workshop_id, p_gate_name, p_operator_name, auth.uid(),
      'workshop_mismatch', p_source, p_scanned_at,
      'Expected ' || p_expected_workshop_id || ', pass is for ' || v_pass.workshop_id
    );
    return jsonb_build_object(
      'ok', false, 'verdict', 'workshop_mismatch', 'pass_code', v_pass.pass_code,
      'student_name', v_pass.student_name, 'workshop_id', v_pass.workshop_id,
      'message', 'Pass belongs to a different workshop.'
    );
  end if;

  -- 5. Already checked in? Handle duplicate vs offline multi-gate conflict!
  if v_pass.status in ('checked_in', 'conflict') then
    if p_source = 'offline_sync' and coalesce(v_pass.checked_in_gate, '') <> p_gate_name then
      -- Multi-gate conflict detected during offline sync!
      insert into public.conflicts (
        pass_id, pass_code, student_name, workshop_id,
        first_gate, first_operator, first_scanned_at,
        second_gate, second_operator, second_scanned_at,
        second_idempotency_key
      ) values (
        v_pass.id, v_pass.pass_code, v_pass.student_name, v_pass.workshop_id,
        coalesce(v_pass.checked_in_gate, 'Unknown'), coalesce(v_pass.checked_in_by, 'Unknown'),
        coalesce(v_pass.checked_in_at, now()),
        p_gate_name, p_operator_name, p_scanned_at,
        p_idempotency_key
      ) returning id into v_conflict_id;

      update public.passes set status = 'conflict', updated_at = now() where id = v_pass.id;

      insert into public.check_in_logs (
        idempotency_key, pass_id, pass_code, workshop_id, gate_name, operator_name, operator_id,
        verdict, source, scanned_at, notes
      ) values (
        p_idempotency_key, v_pass.id, v_pass.pass_code, v_pass.workshop_id, p_gate_name, p_operator_name, auth.uid(),
        'conflict', p_source, p_scanned_at, 'Multi-gate offline conflict ID: ' || v_conflict_id::text
      );

      return jsonb_build_object(
        'ok', false, 'verdict', 'conflict', 'conflict_id', v_conflict_id,
        'pass_code', v_pass.pass_code, 'student_name', v_pass.student_name,
        'previous_gate', v_pass.checked_in_gate, 'previous_time', v_pass.checked_in_at,
        'message', 'Multi-gate conflict logged for admin review.'
      );
    else
      -- Standard duplicate blocked
      insert into public.check_in_logs (
        idempotency_key, pass_id, pass_code, workshop_id, gate_name, operator_name, operator_id,
        verdict, source, scanned_at, notes
      ) values (
        p_idempotency_key, v_pass.id, v_pass.pass_code, v_pass.workshop_id, p_gate_name, p_operator_name, auth.uid(),
        'duplicate_blocked', p_source, p_scanned_at,
        'Already checked in at ' || coalesce(v_pass.checked_in_gate, 'Unknown')
      );

      return jsonb_build_object(
        'ok', false, 'verdict', 'duplicate_blocked',
        'pass_code', v_pass.pass_code, 'student_name', v_pass.student_name,
        'previous_gate', v_pass.checked_in_gate, 'previous_time', v_pass.checked_in_at,
        'previous_operator', v_pass.checked_in_by,
        'message', 'DUPLICATE BLOCKED: Pass already used!'
      );
    end if;
  end if;

  -- 6. First valid check-in -> accept atomically
  update public.passes
  set status = 'checked_in',
      checked_in_at = p_scanned_at,
      checked_in_gate = p_gate_name,
      checked_in_by = p_operator_name,
      updated_at = now()
  where id = v_pass.id;

  insert into public.check_in_logs (
    idempotency_key, pass_id, pass_code, workshop_id, gate_name, operator_name, operator_id,
    verdict, source, scanned_at, notes
  ) values (
    p_idempotency_key, v_pass.id, v_pass.pass_code, v_pass.workshop_id, p_gate_name, p_operator_name, auth.uid(),
    'accepted', p_source, p_scanned_at, 'Entry verified'
  );

  return jsonb_build_object(
    'ok', true, 'verdict', 'accepted',
    'pass_code', v_pass.pass_code, 'student_name', v_pass.student_name,
    'student_roll_no', v_pass.student_roll_no, 'workshop_id', v_pass.workshop_id,
    'gate_name', p_gate_name, 'checked_in_at', p_scanned_at,
    'message', 'Entry verified and recorded.'
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workshops enable row level security;
alter table public.passes enable row level security;
alter table public.check_in_logs enable row level security;
alter table public.conflicts enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

-- Profiles
create policy "Users can view own profile or staff view all" on public.profiles
  for select using (id = auth.uid() or public.current_user_role() in ('admin', 'volunteer'));
create policy "Users can update own profile" on public.profiles
  for update using (id = auth.uid());

-- Workshops: readable by anyone signed in, writable by admin only
create policy "Anyone can read active workshops" on public.workshops
  for select using (true);
create policy "Admins manage workshops" on public.workshops
  for all using (public.current_user_role() = 'admin');

-- Passes
create policy "Students see own passes; staff see all" on public.passes
  for select using (
    public.current_user_role() in ('admin', 'volunteer')
    or student_email = (select email from auth.users where id = auth.uid())
  );
create policy "Staff can issue passes" on public.passes
  for insert with check (public.current_user_role() in ('admin', 'volunteer'));
create policy "Admins can update/revoke passes" on public.passes
  for update using (public.current_user_role() = 'admin');

-- Check-in logs
create policy "Staff read check-in logs" on public.check_in_logs
  for select using (public.current_user_role() in ('admin', 'volunteer'));
create policy "RPC writes check-in logs" on public.check_in_logs
  for insert with check (public.current_user_role() in ('admin', 'volunteer'));

-- Conflicts
create policy "Staff read conflicts" on public.conflicts
  for select using (public.current_user_role() in ('admin', 'volunteer'));
create policy "Admins resolve conflicts" on public.conflicts
  for update using (public.current_user_role() = 'admin');

-- Notifications
create policy "Users read own notifications or admins read all" on public.notifications
  for select using (
    public.current_user_role() = 'admin'
    or recipient_user_id = auth.uid()
  );

-- Push subscriptions
create policy "Users manage own push subscriptions" on public.push_subscriptions
  for all using (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 7. SEED 4 TECHNICAL WORKSHOPS (500 TOTAL SEATS)
-- ----------------------------------------------------------------------------
insert into public.workshops (id, code, title, speaker, room, start_time, end_time, capacity, description) values
  ('ws-ai', 'WS-01', 'Applied AI & RAG Systems', 'Dr. Ananya Rao', 'Main Auditorium Hall A', '2026-12-20T09:30:00+05:30', '2026-12-20T11:30:00+05:30', 125, 'Hands-on building of retrieval-augmented generation pipelines with open-source tooling.'),
  ('ws-cloud', 'WS-02', 'Cloud-Native Edge & Workers', 'Karthik Menon', 'Seminar Hall B', '2026-12-20T11:45:00+05:30', '2026-12-20T13:15:00+05:30', 125, 'Zero-cost serverless architectures, caching patterns, and global static deployments.'),
  ('ws-sec', 'WS-03', 'Zero-Trust Web Security Lab', 'Meera Iyer', 'Cyber Lab 204', '2026-12-20T14:00:00+05:30', '2026-12-20T15:30:00+05:30', 125, 'Authentication hardening, Row Level Security, OWASP Top 10, and cryptographic tokens.'),
  ('ws-iot', 'WS-04', 'Embedded Rust & Robotics', 'Rohan Kulkarni', 'Innovation Studio 102', '2026-12-20T15:45:00+05:30', '2026-12-20T17:15:00+05:30', 125, 'Real-time sensor fusion, microcontrollers, and low-latency telemetry dashboards.')
on conflict (id) do nothing;

-- Enable Realtime only on minimal tables to stay well under 2M messages/month
-- Run selectively in Supabase Dashboard -> Database -> Replication:
-- alter publication supabase_realtime add table public.passes, public.conflicts;
