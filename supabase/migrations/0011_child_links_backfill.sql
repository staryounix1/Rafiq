-- Rafiq · P0: link the existing rows to real auth users — review only, do NOT apply.
--
-- Rules (decisions 2 and 9 of the P0 plan):
-- * A row is linked only when the e-mail matches exactly one auth user, that user's address is
--   already confirmed, its metadata role matches the table, and the row has no link yet.
-- * Ambiguous, missing or role-mismatched cases are reported, never guessed.
-- * Student rows are never matched by name. A student's parent link is only kept when it
--   already exists; otherwise it stays null and is counted in the report.
-- * No old invite code is deleted and no linked_at value is rewritten.

create table if not exists rafiq.backfill_reports (
  id uuid primary key default gen_random_uuid(),
  migration text not null,
  summary jsonb not null,
  created_at timestamptz not null default now()
);
revoke all on rafiq.backfill_reports from anon, authenticated;

do $$
declare
  v_parents_linked int := 0;
  v_parents_ambiguous int := 0;
  v_parents_unmatched int := 0;
  v_parents_role_mismatch int := 0;
  v_teachers_linked int := 0;
  v_teachers_ambiguous int := 0;
  v_teachers_unmatched int := 0;
  v_teachers_role_mismatch int := 0;
  v_students_total int := 0;
  v_students_without_parent int := 0;
begin
  -- Parents: link only when the address maps to exactly one confirmed auth user with the
  -- parent role AND exactly one unlinked parent row carries that address. Two rows whose
  -- addresses differ only by case would otherwise both take the same user, so they are
  -- reported, never merged.
  with candidates as (
    select rafiq.normalize_alias(u.email) as email, count(*) as n, (array_agg(u.id))[1] as user_id
    from auth.users u
    where u.email is not null
      and u.email_confirmed_at is not null
      and coalesce(u.raw_user_meta_data ->> 'rafiq_role', '') = 'parent'
    group by rafiq.normalize_alias(u.email)
  ), rows_per_email as (
    select rafiq.normalize_alias(p.email) as email, count(*) as n
    from rafiq.parent_accounts p
    where p.auth_user_id is null
    group by rafiq.normalize_alias(p.email)
  ), linked as (
    update rafiq.parent_accounts p
       set auth_user_id = c.user_id
      from candidates c
      join rows_per_email r on r.email = c.email
     where rafiq.normalize_alias(p.email) = c.email
       and c.n = 1
       and r.n = 1
       and p.auth_user_id is null
    returning p.id
  )
  select count(*) into v_parents_linked from linked;

  with candidates as (
    select rafiq.normalize_alias(u.email) as email, count(*) as n
    from auth.users u
    where u.email is not null
      and coalesce(u.raw_user_meta_data ->> 'rafiq_role', '') = 'parent'
    group by rafiq.normalize_alias(u.email)
  ), rows_per_email as (
    select rafiq.normalize_alias(p.email) as email, count(*) as n
    from rafiq.parent_accounts p
    where p.auth_user_id is null
    group by rafiq.normalize_alias(p.email)
  )
  select count(*) into v_parents_ambiguous
  from rows_per_email r
  left join candidates c on c.email = r.email
  where r.n > 1 or coalesce(c.n, 0) > 1;

  -- A confirmed auth user exists but does not carry the parent role: never linked, always
  -- counted, because it is the case an operator has to look at by hand.
  select count(*) into v_parents_role_mismatch
  from rafiq.parent_accounts p
  where p.auth_user_id is null
    and exists (
      select 1 from auth.users u
      where lower(u.email) = rafiq.normalize_alias(p.email)
        and u.email_confirmed_at is not null
        and coalesce(u.raw_user_meta_data ->> 'rafiq_role', '') <> 'parent'
    );

  select count(*) into v_parents_unmatched
  from rafiq.parent_accounts p
  where p.auth_user_id is null
    and not exists (
      select 1 from auth.users u
      where rafiq.normalize_alias(u.email) = rafiq.normalize_alias(p.email)
    );

  -- Teachers: same rule as parents.
  with candidates as (
    select rafiq.normalize_alias(u.email) as email, count(*) as n, (array_agg(u.id))[1] as user_id
    from auth.users u
    where u.email is not null
      and u.email_confirmed_at is not null
      and coalesce(u.raw_user_meta_data ->> 'rafiq_role', '') = 'teacher'
    group by rafiq.normalize_alias(u.email)
  ), rows_per_email as (
    select rafiq.normalize_alias(t.email) as email, count(*) as n
    from rafiq.teacher_accounts t
    where t.auth_user_id is null
    group by rafiq.normalize_alias(t.email)
  ), linked as (
    update rafiq.teacher_accounts t
       set auth_user_id = c.user_id
      from candidates c
      join rows_per_email r on r.email = c.email
     where rafiq.normalize_alias(t.email) = c.email
       and c.n = 1
       and r.n = 1
       and t.auth_user_id is null
    returning t.id
  )
  select count(*) into v_teachers_linked from linked;

  with candidates as (
    select rafiq.normalize_alias(u.email) as email, count(*) as n
    from auth.users u
    where u.email is not null
      and coalesce(u.raw_user_meta_data ->> 'rafiq_role', '') = 'teacher'
    group by rafiq.normalize_alias(u.email)
  ), rows_per_email as (
    select rafiq.normalize_alias(t.email) as email, count(*) as n
    from rafiq.teacher_accounts t
    where t.auth_user_id is null
    group by rafiq.normalize_alias(t.email)
  )
  select count(*) into v_teachers_ambiguous
  from rows_per_email r
  left join candidates c on c.email = r.email
  where r.n > 1 or coalesce(c.n, 0) > 1;

  select count(*) into v_teachers_role_mismatch
  from rafiq.teacher_accounts t
  where t.auth_user_id is null
    and exists (
      select 1 from auth.users u
      where lower(u.email) = rafiq.normalize_alias(t.email)
        and u.email_confirmed_at is not null
        and coalesce(u.raw_user_meta_data ->> 'rafiq_role', '') <> 'teacher'
    );

  select count(*) into v_teachers_unmatched
  from rafiq.teacher_accounts t
  where t.auth_user_id is null
    and not exists (
      select 1 from auth.users u
      where rafiq.normalize_alias(u.email) = rafiq.normalize_alias(t.email)
    );

  select count(*) into v_students_total from rafiq.student_accounts;
  select count(*) into v_students_without_parent
  from rafiq.student_accounts where parent_id is null;

  insert into rafiq.backfill_reports (migration, summary)
  values ('0011_child_links_backfill', jsonb_build_object(
    'parents_linked', v_parents_linked,
    'parents_ambiguous', v_parents_ambiguous,
    'parents_unmatched', v_parents_unmatched,
    'parents_role_mismatch', v_parents_role_mismatch,
    'teachers_linked', v_teachers_linked,
    'teachers_ambiguous', v_teachers_ambiguous,
    'teachers_unmatched', v_teachers_unmatched,
    'teachers_role_mismatch', v_teachers_role_mismatch,
    'students_total', v_students_total,
    'students_without_parent', v_students_without_parent,
    'ran_at', now()
  ));
end;
$$;

create or replace function rafiq.backfill_report()
returns setof rafiq.backfill_reports
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select * from rafiq.backfill_reports order by created_at desc limit 20;
$$;

revoke all on function rafiq.backfill_report() from public, anon, authenticated;
