-- Rafiq · P11 regression: the lesson editorial plan (0024).
--
-- The live lesson creator keeps a lesson's sessions — and the ordered stages inside
-- each session, with the teacher's role and the learner's role — in
-- rafiq.lessons.plan. 0024 adds that column; this test covers what it promises:
--   * lessons.plan exists, is jsonb, not null and defaults to '{}';
--   * the shape guard refuses anything that is not a JSON object;
--   * sessions and stages round-trip with their Arabic text, order and roles;
--   * a lesson written by the older editor (no plan in the payload) still saves and
--     gets the empty default, so nothing that already worked breaks;
--   * the student side is untouched: published_lessons has no plan column and the
--     demo lesson is still published.
--
-- Runs after p10_orphan_accounts.sql.

\set ON_ERROR_STOP on

create or replace function p11_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

create or replace function p11_error(p_sql text)
returns text
language plpgsql
as $$
begin
  execute p_sql;
  return 'none';
exception when others then
  return sqlstate || ':' || sqlerrm;
end $$;

grant execute on function p11_assert(boolean, text) to authenticated;
grant execute on function p11_error(text) to authenticated;

do $$
declare
  v_unit uuid;
  v_lesson uuid;
  v_err text;
  v_plan jsonb;
begin
  -- -------------------------------------------------------------------------
  -- 1. The column the whole change rests on.
  -- -------------------------------------------------------------------------
  perform p11_assert(
    exists (
      select 1 from information_schema.columns
      where table_schema = 'rafiq' and table_name = 'lessons' and column_name = 'plan'
    ),
    'lessons.plan exists'
  );

  perform p11_assert(
    (
      select data_type = 'jsonb' and is_nullable = 'NO'
      from information_schema.columns
      where table_schema = 'rafiq' and table_name = 'lessons' and column_name = 'plan'
    ),
    'lessons.plan is jsonb and not null'
  );

  perform p11_assert(
    (select column_default like '''{}''::jsonb' from information_schema.columns
      where table_schema = 'rafiq' and table_name = 'lessons' and column_name = 'plan'),
    'lessons.plan defaults to an empty object'
  );

  perform p11_assert(
    exists (
      select 1 from pg_constraint
      where conname = 'lessons_plan_is_object' and conrelid = 'rafiq.lessons'::regclass
    ),
    'the plan shape guard is installed'
  );

  -- -------------------------------------------------------------------------
  -- 2. A lesson inserted the way the older editor wrote it keeps working and
  --    starts from the empty plan.
  -- -------------------------------------------------------------------------
  select u.id into v_unit from rafiq.units u order by u.title limit 1;
  perform p11_assert(v_unit is not null, 'a unit exists to hang the test lesson on');

  insert into rafiq.lessons (unit_id, slug, title, summary, duration, status, sort, content, objectives, skills)
  values (v_unit, 'p11-plan-lesson', 'درس اختبار الخطة', 'خلاصة قصيرة لدرس الاختبار', 45, 'draft', 900,
          '[]'::jsonb, '["هدف أول"]'::jsonb, '[]'::jsonb)
  returning id, plan into v_lesson, v_plan;

  perform p11_assert(v_plan = '{}'::jsonb, 'a lesson saved without a plan gets {}');

  -- -------------------------------------------------------------------------
  -- 3. The shape guard.
  -- -------------------------------------------------------------------------
  v_err := p11_error(
    format($q$update rafiq.lessons set plan = '[]'::jsonb where id = %L$q$, v_lesson)
  );
  perform p11_assert(v_err like '23514:%', format('an array is refused by the plan check (%s)', v_err));

  -- -------------------------------------------------------------------------
  -- 4. Sessions and stages round-trip: Arabic text, order, both roles.
  -- -------------------------------------------------------------------------
  update rafiq.lessons
  set plan = $plan$
  {
    "sessions": [
      {
        "id": "s1",
        "title": "الحصة الأولى: الاستماع والفهم الإجمالي",
        "minutes": 20,
        "stages": [
          {"id": "g1", "title": "التهيئة", "minutes": 3,
           "teacher": "يستقبل المتعلمين ويطرح سؤالًا محفّزًا",
           "learner": "يجيب شفويًا ويستحضر مكتسباته",
           "tool": "سبورة"},
          {"id": "g2", "title": "الاستماع", "minutes": 12,
           "teacher": "يقرأ السورة قراءة نموذجية مرتّلة",
           "learner": "يستمع ويتتبع في المصحف",
           "tool": "تسجيل صوتي"}
        ]
      },
      {
        "id": "s2",
        "title": "الحصة الثانية: التحفيظ والتوظيف",
        "minutes": 25,
        "stages": [
          {"id": "g3", "title": "التحفيظ", "minutes": 15,
           "teacher": "يوزّع المقاطع ويصحّح الأخطاء",
           "learner": "يحفظ في ثنائيات ويتلو على زميله",
           "tool": "بطاقات"}
        ]
      }
    ]
  }
  $plan$::jsonb
  where id = v_lesson;

  select plan into v_plan from rafiq.lessons where id = v_lesson;

  perform p11_assert(jsonb_array_length(v_plan -> 'sessions') = 2, 'two sessions round-trip');
  perform p11_assert(
    (v_plan #>> '{sessions,0,title}') = 'الحصة الأولى: الاستماع والفهم الإجمالي',
    'the first session keeps its Arabic title'
  );
  perform p11_assert(
    jsonb_array_length(v_plan #> '{sessions,0,stages}') = 2,
    'the first session keeps both stages'
  );
  perform p11_assert(
    (v_plan #>> '{sessions,0,stages,1,teacher}') = 'يقرأ السورة قراءة نموذجية مرتّلة',
    'a stage keeps the teacher role'
  );
  perform p11_assert(
    (v_plan #>> '{sessions,1,stages,0,learner}') = 'يحفظ في ثنائيات ويتلو على زميله',
    'a stage keeps the learner role'
  );
  perform p11_assert(
    (v_plan #>> '{sessions,1,minutes}') = '25',
    'session minutes survive as a number'
  );

  -- -------------------------------------------------------------------------
  -- 5. Saving the rest of the lesson leaves the plan alone (the old editor's
  --    update path never names the column).
  -- -------------------------------------------------------------------------
  update rafiq.lessons set title = 'درس اختبار الخطة (معدَّل)', summary = 'خلاصة محدَّثة' where id = v_lesson;
  perform p11_assert(
    (select jsonb_array_length(plan -> 'sessions') from rafiq.lessons where id = v_lesson) = 2,
    'an update that does not name plan keeps the sessions'
  );

  delete from rafiq.lessons where id = v_lesson;
end $$;

-- ---------------------------------------------------------------------------
-- 6. The student side is untouched: the plan stays out of the published view and
--    the demo lesson is still readable there.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'rafiq' and table_name = 'published_lessons' and column_name = 'plan'
  ) then
    raise exception 'published_lessons exposes the editorial plan';
  end if;

  if not exists (select 1 from rafiq.published_lessons p where p.slug = 'rafiq-fatiha-n1-s1') then
    raise exception 'the demo lesson is no longer published after 0024';
  end if;

  if not exists (
    select 1 from rafiq.lessons l where l.slug = 'rafiq-fatiha-n1-s1' and l.plan = '{}'::jsonb
  ) then
    raise exception 'the existing demo lesson did not get the empty plan default';
  end if;

  raise notice 'ok: published_lessons is unchanged and the demo lesson is still published';
end $$;
