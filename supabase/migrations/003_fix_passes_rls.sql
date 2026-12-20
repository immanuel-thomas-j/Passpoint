-- ============================================================================
-- PASSPOINT — MIGRATION 003: Fix passes RLS policy (avoid auth.users select)
-- Uses auth.jwt() ->> 'email' instead of querying auth.users directly
-- ============================================================================

drop policy if exists "Students see own passes; staff see all" on public.passes;
create policy "Students see own passes; staff see all" on public.passes
  for select using (
    public.current_user_role() in ('admin', 'volunteer')
    or lower(student_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "Students can self-register own pass" on public.passes;
create policy "Students can self-register own pass" on public.passes
  for insert with check (
    auth.uid() is not null
    and lower(student_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
