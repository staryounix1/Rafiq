-- Rafiq · Lesson progress identity: close F1 and F2 and keep pre-link progress.
--
-- Review-only file. Do NOT apply it to any database (staging or production)
-- without an explicit approval; nothing here is executed by the build.
--
-- F1: rafiq.lesson_progress_for(text) returned every row whose student_key
--     matched the caller-supplied text, so anyone holding a key could read
--     that student's progress.
-- F2: rafiq.save_lesson_progress(...) upserted rows under the caller-supplied
--     key, so anyone holding a key could create or overwrite that student's
--     progress.
--
-- The fix derives the progress key on the server from the caller's JWT
-- (auth.uid() -> rafiq.student_accounts.auth_user_id) instead of trusting the
-- client, and quarantines every caller without a student identity:
--
--   signed-in learner        -> student_accounts.id::text   (the database owns it)
--   signed-in parent/teacher -> 'user:' || auth.uid()       (preview sandbox)
--   anonymous visitor        -> 'guest:' || client key      (guess-proof namespace)
--
-- A learner who made progress before their account existed keeps it. Their
-- device key stays in localStorage, the client sends it once after sign-in,
-- and rafiq.claim_progress() moves those rows into the account key. The claim
-- is recorded in rafiq.progress_claims, so a key is claimable exactly once and
-- only by the account that got there first - the guarantee is a primary key,
-- not the secrecy of the value. After that, reads and writes use the account
-- key alone and never look back at the device key.

-- ---------------------------------------------------------------------------
-- 1. Key shape check (client keys: UUIDs and guest-<...> strings only)
--
--    No ':' in the accepted set, so a client can never address the guest: or
--    user: namespaces directly - those prefixes are added by the server only.
-- ---------------------------------------------------------------------------
create or replace function rafiq.progress_key_is_safe(p_key text)
returns boolean
language sql
immutable
as $$
  select p_key similar to '[A-Za-z0-9._-]{8,64}';
$$;

revoke all on function rafiq.progress_key_is_safe(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Stored form of a device key: what the data step in section 10 writes for
--    pre-migration rows, and what a claim looks up.
-- ---------------------------------------------------------------------------
create or replace function rafiq.progress_source_key(p_key text)
returns text
language sql
immutable
as $$
  select case when p_key like 'guest:%' then p_key else 'guest:' || p_key end;
$$;

revoke all on function rafiq.progress_source_key(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Result ratio. score, max_score, stage and answers are copied as one
--    record, so a merged row can never contradict itself.
-- ---------------------------------------------------------------------------
create or replace function rafiq.progress_ratio(p_score int, p_max int)
returns numeric
language sql
immutable
as $$
  select coalesce(p_score, 0)::numeric / greatest(coalesce(p_max, 0), 1);
$$;

revoke all on function rafiq.progress_ratio(int, int) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Claim ledger: one device key, one account, one claim, for ever.
-- ---------------------------------------------------------------------------
create table if not exists rafiq.progress_claims (
  student_key text primary key,
  claimed_by  uuid not null references rafiq.student_accounts(id) on delete cascade,
  claimed_at  timestamptz not null default now()
);

alter table rafiq.progress_claims enable row level security;
revoke all on rafiq.progress_claims from public, anon, authenticated;

-- Every read filters on student_key; without this the table is always seq-scanned.
create index if not exists lesson_progress_student_key_idx
  on rafiq.lesson_progress (student_key);

-- ---------------------------------------------------------------------------
-- 5. Merge pre-link device rows into the learner's account key.
--
--    Identity comes from the session, the target is verified here, and the
--    ledger makes the claim one-shot. Called by claim_progress() and by
--    save_lesson_progress() (belt and braces); never executable by a client.
-- ---------------------------------------------------------------------------
create or replace function rafiq.claim_progress_rows(p_from text, p_to text)
returns void
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_uid   uuid := auth.uid();
  v_owner uuid;
  v_from  text;
  v_new   int;
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;

  select s.id into v_owner
  from rafiq.student_accounts s
  where s.auth_user_id = v_uid
  limit 1;

  -- The target must be the caller's own student account.
  if v_owner is null or p_to is distinct from v_owner::text then
    raise exception 'not_your_progress';
  end if;

  if p_from is null
     or not rafiq.progress_key_is_safe(replace(trim(p_from), 'guest:', '')) then
    raise exception 'invalid_student_key';
  end if;

  v_from := rafiq.progress_source_key(trim(p_from));

  -- A key naming any student account is never claimable, in either shape:
  -- those rows belong to the account that wrote them.
  if exists (
    select 1 from rafiq.student_accounts s
    where s.id::text = replace(v_from, 'guest:', '')
  ) then
    raise exception 'not_your_progress';
  end if;

  if v_from = p_to then
    return;
  end if;

  -- Nothing to claim: do not record the key, so it is not squatted.
  if not exists (select 1 from rafiq.lesson_progress where student_key = v_from) then
    return;
  end if;

  insert into rafiq.progress_claims (student_key, claimed_by)
  values (v_from, v_owner)
  on conflict (student_key) do nothing;
  get diagnostics v_new = row_count;

  if v_new = 0 and not exists (
    select 1 from rafiq.progress_claims c
    where c.student_key = v_from and c.claimed_by = v_owner
  ) then
    raise exception 'progress_already_claimed';
  end if;

  -- (a) Lessons the account has not seen: the row keeps its own numbers.
  update rafiq.lesson_progress lp
  set student_key = p_to, updated_at = now()
  where lp.student_key = v_from
    and not exists (
      select 1 from rafiq.lesson_progress lp2
      where lp2.lesson_id = lp.lesson_id and lp2.student_key = p_to
    );

  -- (b) Lessons both sides have: the better result wins as a whole record and
  --     attempts is the sum of the two histories. score and max_score move
  --     together, so score can never end up above max_score.
  update rafiq.lesson_progress t
  set score     = case when w.ratio > rafiq.progress_ratio(t.score, t.max_score)
                       then w.score     else t.score     end,
      max_score = case when w.ratio > rafiq.progress_ratio(t.score, t.max_score)
                       then w.max_score else t.max_score end,
      stage     = case when w.ratio > rafiq.progress_ratio(t.score, t.max_score)
                       then w.stage     else t.stage     end,
      answers   = case when w.ratio > rafiq.progress_ratio(t.score, t.max_score)
                       then w.answers   else t.answers   end,
      passed    = t.passed or w.passed,
      attempts  = t.attempts + w.attempts,
      student_name = coalesce(t.student_name, w.student_name),
      updated_at = now()
  from (
    select lp.lesson_id,
           rafiq.progress_ratio(lp.score, lp.max_score) as ratio,
           lp.score, lp.max_score, lp.passed, lp.stage, lp.answers,
           lp.attempts, lp.student_name
    from rafiq.lesson_progress lp
    where lp.student_key = v_from
  ) w
  where t.lesson_id = w.lesson_id
    and t.student_key = p_to;

  delete from rafiq.lesson_progress where student_key = v_from;
end;
$$;

revoke all on function rafiq.claim_progress_rows(text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6. The one place the progress key is decided.
-- ---------------------------------------------------------------------------
create or replace function rafiq.progress_key_for(p_student_key text)
returns text
language plpgsql
stable
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_student_id uuid;
  v_requested text := nullif(trim(coalesce(p_student_key, '')), '');
begin
  if v_requested is null or not rafiq.progress_key_is_safe(v_requested) then
    raise exception 'invalid_student_key';
  end if;

  if v_uid is null then
    -- Anonymous: never a student namespace, whatever key the client sends.
    return 'guest:' || v_requested;
  end if;

  select s.id into v_student_id
  from rafiq.student_accounts s
  where s.auth_user_id = v_uid
  limit 1;

  if v_student_id is null then
    -- Signed-in parent/teacher/admin previewing lessons: own sandbox only.
    return 'user:' || v_uid::text;
  end if;

  -- A contributor key that belongs to any student account is never readable
  -- unless it is the caller's own id (which is what the next line returns).
  if v_requested <> v_student_id::text
     and exists (select 1 from rafiq.student_accounts s2 where s2.id::text = v_requested) then
    raise exception 'not_your_progress';
  end if;

  -- Signed-in learner: reads always use the account key, never a device key.
  return v_student_id::text;
end;
$$;

revoke all on function rafiq.progress_key_for(text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Claim RPC: the client calls it once after a learner signs in, passing the
--    device key still in localStorage. Never fails the sign-in: a key already
--    owned by another account is ignored, and the learner keeps the account's
--    own progress.
-- ---------------------------------------------------------------------------
create or replace function rafiq.claim_progress(p_device_key text)
returns int
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_student_id uuid;
  v_raw text := nullif(trim(coalesce(p_device_key, '')), '');
  v_n int;
begin
  if v_uid is null then
    raise exception 'not_signed_in';
  end if;

  select s.id into v_student_id
  from rafiq.student_accounts s
  where s.auth_user_id = v_uid
  limit 1;

  if v_student_id is null then
    return 0;
  end if;

  if v_raw is null
     or not rafiq.progress_key_is_safe(v_raw)
     or v_raw = v_student_id::text then
    return 0;
  end if;

  select count(*) into v_n
  from rafiq.lesson_progress
  where student_key = rafiq.progress_source_key(v_raw);

  if v_n = 0 then
    return 0;
  end if;

  begin
    perform rafiq.claim_progress_rows(v_raw, v_student_id::text);
  exception when others then
    if sqlerrm = 'progress_already_claimed' then
      return 0;
    end if;
    raise;
  end;

  return v_n;
end;
$$;

revoke all on function rafiq.claim_progress(text) from public;
grant execute on function rafiq.claim_progress(text) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. F2 fix: save under the server-derived key only
-- ---------------------------------------------------------------------------
create or replace function rafiq.save_lesson_progress(
  p_lesson_id uuid,
  p_student_key text,
  p_score int default 0,
  p_max_score int default 0,
  p_passed boolean default false,
  p_stage text default 'result',
  p_answers jsonb default '[]'::jsonb,
  p_student_name text default null
)
returns void
language plpgsql
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_student_id uuid;
  v_key text;
  v_requested text := nullif(trim(coalesce(p_student_key, '')), '');
  v_max int := greatest(coalesce(p_max_score, 0), 0);
  v_score int;
begin
  if v_requested is null or not rafiq.progress_key_is_safe(v_requested) then
    raise exception 'invalid_student_key';
  end if;
  if not exists (select 1 from rafiq.lessons where id = p_lesson_id) then
    raise exception 'lesson_not_found';
  end if;

  -- A client cannot report more than a full score.
  v_score := least(greatest(coalesce(p_score, 0), 0), v_max);

  if v_uid is not null then
    select s.id into v_student_id
    from rafiq.student_accounts s
    where s.auth_user_id = v_uid
    limit 1;
  end if;

  if v_student_id is not null then
    -- Signed-in learner: the account owns the rows, the client never picks a key.
    if v_requested <> v_student_id::text then
      perform rafiq.claim_progress_rows(v_requested, v_student_id::text);
    end if;
    v_key := v_student_id::text;
  elsif v_uid is not null then
    v_key := 'user:' || v_uid::text;
  else
    v_key := 'guest:' || v_requested;
  end if;

  insert into rafiq.lesson_progress(lesson_id, student_key, student_name, stage, score, max_score, passed, attempts, answers)
  values (p_lesson_id, v_key, p_student_name, coalesce(p_stage, 'result'),
          v_score, v_max, coalesce(p_passed, false), 1, coalesce(p_answers, '[]'::jsonb))
  on conflict (lesson_id, student_key) do update
    set score     = case when rafiq.progress_ratio(excluded.score, excluded.max_score)
                              > rafiq.progress_ratio(rafiq.lesson_progress.score, rafiq.lesson_progress.max_score)
                         then excluded.score     else rafiq.lesson_progress.score     end,
        max_score = case when rafiq.progress_ratio(excluded.score, excluded.max_score)
                              > rafiq.progress_ratio(rafiq.lesson_progress.score, rafiq.lesson_progress.max_score)
                         then excluded.max_score else rafiq.lesson_progress.max_score end,
        stage     = case when rafiq.progress_ratio(excluded.score, excluded.max_score)
                              > rafiq.progress_ratio(rafiq.lesson_progress.score, rafiq.lesson_progress.max_score)
                         then excluded.stage     else rafiq.lesson_progress.stage     end,
        answers   = case when rafiq.progress_ratio(excluded.score, excluded.max_score)
                              > rafiq.progress_ratio(rafiq.lesson_progress.score, rafiq.lesson_progress.max_score)
                         then excluded.answers   else rafiq.lesson_progress.answers   end,
        passed    = rafiq.lesson_progress.passed or excluded.passed,
        attempts  = rafiq.lesson_progress.attempts + 1,
        student_name = coalesce(excluded.student_name, rafiq.lesson_progress.student_name);
end;
$$;

revoke all on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) from public;
grant execute on function rafiq.save_lesson_progress(uuid, text, int, int, boolean, text, jsonb, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 9. F1 fix: read only the server-derived key
-- ---------------------------------------------------------------------------
create or replace function rafiq.lesson_progress_for(p_student_key text)
returns table (lesson_id uuid, score int, max_score int, passed boolean, attempts int, stage text, updated_at timestamptz)
language plpgsql
stable
security definer
set search_path = rafiq, pg_temp
as $$
declare
  v_key text := rafiq.progress_key_for(p_student_key);
begin
  return query
  select p.lesson_id, p.score, p.max_score, p.passed, p.attempts, p.stage, p.updated_at
  from rafiq.lesson_progress p
  where p.student_key = v_key
  order by p.updated_at desc;
end;
$$;

revoke all on function rafiq.lesson_progress_for(text) from public;
grant execute on function rafiq.lesson_progress_for(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 10. One-time data migration: quarantine every legacy key that is not a
--     student account id (raw device UUIDs, invite aliases, anything else).
--     Guessable keys stop being a path to student rows, and a signed-out
--     device still finds its own rows under the guest: prefix.
-- ---------------------------------------------------------------------------
update rafiq.lesson_progress lp
set student_key = 'guest:' || lp.student_key
where lp.student_key not like 'guest:%'
  and lp.student_key not like 'user:%'
  and not exists (
    select 1 from rafiq.student_accounts s where s.id::text = lp.student_key
  );

-- ---------------------------------------------------------------------------
-- 11. F5: future functions must not inherit the hard-wired PUBLIC execute
--     grant. This has to be the global form: PostgreSQL silently ignores a
--     per-schema revoke of an implicit grant (it stores no pg_default_acl row,
--     verified on 16/15), so `in schema rafiq` would look right and do nothing.
--     Existing functions are unaffected; a future function in another schema
--     that must be callable by clients needs an explicit grant.
-- ---------------------------------------------------------------------------
alter default privileges for role postgres revoke execute on functions from public;
