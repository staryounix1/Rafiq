-- Rafiq · P12 regression: the next lesson waiting for one child (0025).
--
-- The parent home asks `child_next_lesson` for something real to do today. This
-- test covers what the function promises:
--   * only the child's own parent may ask (anon and other parents are refused);
--   * the answer is the first *published* lesson of the child's level that the
--     child has not passed, walking subject → unit → lesson;
--   * passed, draft and hidden lessons are skipped, and a level with nothing left
--     returns no row at all;
--   * the returned names and duration come from the child's curriculum, and
--     another level's lessons never leak in.
--
-- Runs after p11_lesson_plan.sql.

\set ON_ERROR_STOP on

create or replace function p12_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

create or replace function p12_error(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return 'none';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;

create or replace function p12_as(p_uid uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, false);
$$;

create or replace function p12_as_anon()
returns void
language sql
as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;

create or replace function p12_next(p_child uuid)
returns int
language sql
as $$
  select count(*)::int from rafiq.child_next_lesson(p_child);
$$;

-- ---------------------------------------------------------------------------
-- 1. Grants: anon reaches nothing, a signed-in account does.
-- ---------------------------------------------------------------------------
do $$
begin
  if has_function_privilege('anon', 'rafiq.child_next_lesson(uuid)', 'execute') then
    raise exception 'anon can execute child_next_lesson';
  end if;
  if not has_function_privilege('authenticated', 'rafiq.child_next_lesson(uuid)', 'execute') then
    raise exception 'authenticated cannot execute child_next_lesson';
  end if;
  raise notice 'ok: child_next_lesson is open to authenticated only';
end $$;

-- ---------------------------------------------------------------------------
-- 2. A small curriculum of the test's own, two families and two levels.
-- ---------------------------------------------------------------------------
do $$
declare
  v_parent1 uuid := 'cb000000-0000-0000-0000-0000000000a1';
  v_parent2 uuid := 'cb000000-0000-0000-0000-0000000000a2';
  v_child1 uuid := 'cb000000-0000-0000-0000-0000000000c1';
  v_child2 uuid := 'cb000000-0000-0000-0000-0000000000c2';
  v_other uuid := 'cb000000-0000-0000-0000-0000000000c3';
  v_nolevel uuid := 'cb000000-0000-0000-0000-0000000000c4';
  v_null_parent uuid := 'cb000000-0000-0000-0000-0000000000a3';
  v_year uuid := 'cb000000-0000-0000-0000-0000000000e1';
  v_level1 uuid := 'cb000000-0000-0000-0000-0000000000f1';
  v_level2 uuid := 'cb000000-0000-0000-0000-0000000000f2';
  v_islam uuid := 'cb000000-0000-0000-0000-000000000101';
  v_arabic uuid := 'cb000000-0000-0000-0000-000000000102';
  v_unit1 uuid := 'cb000000-0000-0000-0000-000000000201';
  v_unit2 uuid := 'cb000000-0000-0000-0000-000000000202';
  v_unit3 uuid := 'cb000000-0000-0000-0000-000000000203';
  v_l1 uuid := 'cb000000-0000-0000-0000-000000000301';
  v_l2 uuid := 'cb000000-0000-0000-0000-000000000302';
  v_draft uuid := 'cb000000-0000-0000-0000-000000000303';
  v_l3 uuid := 'cb000000-0000-0000-0000-000000000304';
  v_l4 uuid := 'cb000000-0000-0000-0000-000000000305';
  v_row record;
begin
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data,
                          is_sso_user, is_anonymous, deleted_at)
  values
    ('00000000-0000-0000-0000-000000000000', v_parent1, 'authenticated', 'authenticated',
     'p12-parent@rafiq.test', null, now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false, false, null),
    ('00000000-0000-0000-0000-000000000000', v_parent2, 'authenticated', 'authenticated',
     'p12-other@rafiq.test', null, now(), now(), now(), '{}'::jsonb, '{}'::jsonb, false, false, null)
  on conflict (id) do nothing;

  insert into rafiq.parent_accounts (id, auth_user_id, full_name, email, status)
  values
    (v_null_parent, null, 'ولي أمر بلا جلسة', 'p12-nosession@rafiq.test', 'active'),
    ('cb000000-0000-0000-0000-0000000000b1', v_parent1, 'يونس العمراني', 'p12-house@rafiq.test', 'active'),
    ('cb000000-0000-0000-0000-0000000000b2', v_parent2, 'ولي أمر آخر', 'p12-neighbour@rafiq.test', 'active')
  on conflict (id) do nothing;

  insert into rafiq.academic_years (id, name, active, sort)
  values (v_year, 'موسم اختبار 0025', true, 99) on conflict (id) do nothing;

  insert into rafiq.levels (id, year_id, name, stage, active, sort)
  values
    (v_level1, v_year, 'السنة الأولى ابتدائي', 'ابتدائي', true, 1),
    (v_level2, v_year, 'السنة الخامسة ابتدائي', 'ابتدائي', true, 5)
  on conflict (id) do nothing;

  insert into rafiq.student_accounts (id, parent_id, full_name, level_id, invite_code, status)
  values
    (v_child1, 'cb000000-0000-0000-0000-0000000000b1', 'أنوار العمراني', v_level1, 'P12C1', 'active'),
    (v_child2, 'cb000000-0000-0000-0000-0000000000b1', 'أناس العمراني', v_level2, 'P12C2', 'active'),
    (v_other, 'cb000000-0000-0000-0000-0000000000b2', 'طفل الجار', v_level1, 'P12C3', 'active'),
    (v_nolevel, 'cb000000-0000-0000-0000-0000000000b1', 'طفل بلا مستوى', null, 'P12C4', 'active')
  on conflict (id) do nothing;

  insert into rafiq.subjects (id, level_id, name, icon, tone, active, sort)
  values
    (v_islam, v_level1, 'التربية الإسلامية', 'moon', 'brand', true, 1),
    (v_arabic, v_level1, 'اللغة العربية', 'book-open', 'coral', true, 2)
  on conflict (id) do nothing;

  insert into rafiq.units (id, subject_id, title, active, sort)
  values
    (v_unit1, v_islam, 'الوحدة الأولى: القرآن الكريم', true, 1),
    (v_unit2, v_islam, 'الوحدة الثانية: العقيدة', true, 2),
    (v_unit3, v_arabic, 'الوحدة الأولى: القراءة', true, 1)
  on conflict (id) do nothing;

  insert into rafiq.lessons (id, unit_id, title, duration, status, sort)
  values
    (v_draft, v_unit1, 'درس مسودة لا يُقترح', 10, 'draft', 0),
    (v_l1, v_unit1, 'سورة الفاتحة', 15, 'published', 1),
    (v_l2, v_unit2, 'أركان الإيمان', 20, 'published', 1),
    (v_l3, v_unit3, 'حرف الألف', 25, 'published', 1),
    (v_l4, v_unit3, 'حرف الباء', 30, 'hidden', 2)
  on conflict (id) do nothing;

  -- -------------------------------------------------------------------------
  -- 3. The walk: subject → unit → lesson, drafts and hidden lessons skipped.
  -- -------------------------------------------------------------------------
  perform p12_as(v_parent1);

  perform p12_assert(p12_next(v_child1) = 1, 'the child has a next lesson');
  perform p12_assert(
    p12_error(format('select * from rafiq.child_next_lesson(%L)', v_child1)) = 'none',
    'the parent can query their own child'
  );

  select * into v_row from rafiq.child_next_lesson(v_child1);
  perform p12_assert(v_row.lesson_id = v_l1, 'the first unpassed published lesson comes first');
  perform p12_assert(v_row.lesson_title = 'سورة الفاتحة', 'the lesson name is the real one');
  perform p12_assert(v_row.subject_name = 'التربية الإسلامية', 'the subject name is the real one');
  perform p12_assert(v_row.unit_name = 'الوحدة الأولى: القرآن الكريم', 'the unit name is the real one');
  perform p12_assert(v_row.duration = 15, 'the duration comes from the lesson');

  -- Passing the first lesson advances to the next unit before the next subject.
  insert into rafiq.lesson_progress (lesson_id, student_key, score, max_score, passed, attempts)
  values (v_l1, v_child1::text, 10, 10, true, 1);

  select * into v_row from rafiq.child_next_lesson(v_child1);
  perform p12_assert(v_row.lesson_id = v_l2, 'a passed lesson is skipped and the next unit follows');

  -- An attempt that did not pass still leaves the lesson as the next thing to do.
  insert into rafiq.lesson_progress (lesson_id, student_key, score, max_score, passed, attempts)
  values (v_l2, v_child1::text, 3, 10, false, 2);

  select * into v_row from rafiq.child_next_lesson(v_child1);
  perform p12_assert(v_row.lesson_id = v_l2, 'a failed attempt keeps the lesson as the next step');

  update rafiq.lesson_progress set passed = true where lesson_id = v_l2 and student_key = v_child1::text;

  select * into v_row from rafiq.child_next_lesson(v_child1);
  perform p12_assert(v_row.lesson_id = v_l3, 'when a subject is finished the next subject follows');
  perform p12_assert(v_row.subject_name = 'اللغة العربية', 'the subject changes with the lesson');

  -- A hidden lesson is never suggested, even when it sorts first in its unit.
  perform p12_assert(
    (select count(*) from rafiq.child_next_lesson(v_child1) r where r.lesson_id = v_l4) = 0,
    'a hidden lesson is never the next lesson'
  );

  insert into rafiq.lesson_progress (lesson_id, student_key, score, max_score, passed, attempts)
  values (v_l3, v_child1::text, 9, 10, true, 1);

  perform p12_assert(p12_next(v_child1) = 0, 'a finished curriculum returns no row');

  -- -------------------------------------------------------------------------
  -- 4. Levels do not leak: the sibling on another level sees only their own.
  -- -------------------------------------------------------------------------
  perform p12_assert(p12_next(v_child2) = 0, 'another level sees none of this level''s lessons');

  insert into rafiq.subjects (id, level_id, name, icon, tone, active, sort)
  values ('cb000000-0000-0000-0000-000000000103', v_level2, 'الرياضيات', 'calculator', 'brand', true, 1)
  on conflict (id) do nothing;
  insert into rafiq.units (id, subject_id, title, active, sort)
  values ('cb000000-0000-0000-0000-000000000204', 'cb000000-0000-0000-0000-000000000103', 'الأعداد', true, 1)
  on conflict (id) do nothing;
  insert into rafiq.lessons (id, unit_id, title, duration, status, sort)
  values ('cb000000-0000-0000-0000-000000000307', 'cb000000-0000-0000-0000-000000000204', 'الأعداد من 1 إلى 9', 18, 'published', 1)
  on conflict (id) do nothing;

  select * into v_row from rafiq.child_next_lesson(v_child2);
  perform p12_assert(v_row.lesson_title = 'الأعداد من 1 إلى 9', 'the sibling gets their own level''s lesson');
  perform p12_assert(
    (select count(*) from rafiq.child_next_lesson(v_child1) r where r.lesson_id = 'cb000000-0000-0000-0000-000000000307') = 0,
    'another level''s lesson is not offered to this child'
  );

  -- A child with no level has nothing to suggest.
  perform p12_assert(p12_next(v_nolevel) = 0, 'a child without a level gets no suggestion');

  -- -------------------------------------------------------------------------
  -- 5. Ownership: another parent, anon and the signed-out all get nothing.
  -- -------------------------------------------------------------------------
  perform p12_assert(
    p12_error(format('select * from rafiq.child_next_lesson(%L)', v_other)) like '%not_your_child%',
    'a parent cannot read another parent''s child'
  );

  perform p12_as(v_parent2);
  perform p12_assert(
    p12_error(format('select * from rafiq.child_next_lesson(%L)', v_child1)) like '%not_your_child%',
    'the other family cannot read this child'
  );
  perform p12_assert(p12_next(v_other) >= 1, 'the other family can read their own child');

  perform p12_as_anon();
  perform p12_assert(
    p12_error(format('select * from rafiq.child_next_lesson(%L)', v_child1)) like '%not_signed_in%',
    'anon cannot ask for a child'
  );

  perform set_config('request.jwt.claims', '{}', false);
  perform p12_assert(
    p12_error(format('select * from rafiq.child_next_lesson(%L)', v_child1)) like '%not_signed_in%',
    'a request with no session cannot ask for a child'
  );

  -- -------------------------------------------------------------------------
  -- 6. Cleanup: the test's own curriculum and accounts.
  -- -------------------------------------------------------------------------
  delete from rafiq.lesson_progress where student_key in (v_child1::text, v_child2::text);
  delete from rafiq.lessons where id in (v_l1, v_l2, v_draft, v_l3, v_l4,
                                          'cb000000-0000-0000-0000-000000000307');
  delete from rafiq.units where id in (v_unit1, v_unit2, v_unit3,
                                       'cb000000-0000-0000-0000-000000000204');
  delete from rafiq.subjects where id in (v_islam, v_arabic, 'cb000000-0000-0000-0000-000000000103');
  delete from rafiq.student_accounts where id in (v_child1, v_child2, v_other, v_nolevel);
  delete from rafiq.parent_accounts where id in ('cb000000-0000-0000-0000-0000000000b1',
                                                 'cb000000-0000-0000-0000-0000000000b2',
                                                 v_null_parent);
  delete from rafiq.levels where id in (v_level1, v_level2);
  delete from rafiq.academic_years where id = v_year;
  delete from auth.users where id in (v_parent1, v_parent2);
end $$;
