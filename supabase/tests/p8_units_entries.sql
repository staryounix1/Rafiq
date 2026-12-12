-- Rafiq · P8 regression: units.entry and the primary-curriculum seed (0021).
--
-- The admin's unit picker showed bare «الوحدة 1» rows, so a unit repeated across
-- subjects or a مدخل of one Islamic-education unit could not be told apart. 0021
-- adds units.entry and seeds the primary cycle; this test covers what it
-- promises, on the year 0001 seeds and 0020 fills:
--   * units.entry exists;
--   * the official subject matrix: 8 subjects from السنة الأولى, 9 from
--     الرابعة (الاجتماعيات), 10 from الخامسة (اللغة الإنجليزية), 53 in total;
--   * six numbered units per subject, and 30 rows (6 units × 5 مداخل) for
--     التربية الإسلامية;
--   * no duplicate (subject, title, entry) row;
--   * the demo lesson سورة الفاتحة: published, in السنة الأولى · التربية
--     الإسلامية · الوحدة 1 (التزكية), visible in published_lessons, with five
--     approved questions;
--   * the themed units that were already there are untouched;
--   * the seed log is not readable by anon or authenticated.
--
-- Runs after p7_official_levels.sql.

\set ON_ERROR_STOP on

create or replace function p8_assert(p_ok boolean, p_msg text)
returns void
language plpgsql
as $$
begin
  if p_ok is not true then
    raise exception 'FAILED: %', p_msg;
  end if;
  raise notice 'ok: %', p_msg;
end $$;

grant execute on function p8_assert(boolean, text) to authenticated;

do $$
declare
  v_year uuid;
  v_level uuid;
  v_levels integer;
  v_subjects integer;
  v_units integer;
  v_unit uuid;
  v_lesson uuid;
begin
  -- -------------------------------------------------------------------------
  -- 1. The column the whole change rests on.
  -- -------------------------------------------------------------------------
  perform p8_assert(
    exists (
      select 1 from information_schema.columns
      where table_schema = 'rafiq' and table_name = 'units' and column_name = 'entry'
    ),
    'units.entry exists'
  );

  select l.year_id into v_year
  from rafiq.units u
  join rafiq.subjects s on s.id = u.subject_id
  join rafiq.levels l on l.id = s.level_id
  where u.title = 'الوحدة 3 · الأعداد والعمليات'
  limit 1;
  perform p8_assert(v_year is not null, 'the seeded year is the one 0001 and 0020 fill');

  -- -------------------------------------------------------------------------
  -- 2. The subject matrix, level by level.
  -- -------------------------------------------------------------------------
  select count(*) into v_levels
  from rafiq.levels l
  join rafiq.cycles c on c.id = l.cycle_id
  where l.year_id = v_year and c.code = 'primary' and l.active;
  perform p8_assert(v_levels = 6, 'the primary cycle has six active levels');

  perform p8_assert(
    (select count(*)
     from rafiq.subjects s
     join rafiq.levels l on l.id = s.level_id
     where l.year_id = v_year and l.name = 'السنة الأولى ابتدائي (التحضيري)') = 8,
    'السنة الأولى carries eight subjects'
  );
  perform p8_assert(
    (select count(*)
     from rafiq.subjects s
     join rafiq.levels l on l.id = s.level_id
     where l.year_id = v_year and l.name = 'السنة الرابعة ابتدائي') = 9,
    'السنة الرابعة carries nine subjects (الاجتماعيات starts here)'
  );
  perform p8_assert(
    (select count(*)
     from rafiq.subjects s
     join rafiq.levels l on l.id = s.level_id
     where l.year_id = v_year and l.name = 'السنة الخامسة ابتدائي') = 10,
    'السنة الخامسة carries ten subjects (اللغة الإنجليزية starts here)'
  );
  perform p8_assert(
    not exists (
      select 1
      from rafiq.subjects s
      join rafiq.levels l on l.id = s.level_id
      where l.year_id = v_year
        and l.name in ('السنة الأولى ابتدائي (التحضيري)', 'السنة الثانية ابتدائي', 'السنة الثالثة ابتدائي')
        and s.name in ('الاجتماعيات', 'اللغة الإنجليزية')
    ),
    'الاجتماعيات and اللغة الإنجليزية are absent before their first level'
  );

  select count(*) into v_subjects
  from rafiq.subjects s
  join rafiq.levels l on l.id = s.level_id
  where l.year_id = v_year;
  perform p8_assert(v_subjects = 53, 'the primary ladder carries 53 subjects');

  -- -------------------------------------------------------------------------
  -- 3. Units: six per subject, thirty for التربية الإسلامية.
  -- -------------------------------------------------------------------------
  select count(*) into v_units
  from rafiq.units u
  join rafiq.subjects s on s.id = u.subject_id
  join rafiq.levels l on l.id = s.level_id
  where l.year_id = v_year;
  perform p8_assert(v_units = 462, 'the primary ladder carries 462 unit rows');

  perform p8_assert(
    (select count(*) from (
       select s.id, count(u.id) as n
       from rafiq.subjects s
       join rafiq.levels l on l.id = s.level_id
       left join rafiq.units u on u.subject_id = s.id
       where l.year_id = v_year and s.name <> 'التربية الإسلامية'
       group by s.id
     ) t where t.n = 6) = 47,
    'every subject outside التربية الإسلامية has six units'
  );

  perform p8_assert(
    (select count(*) from (
       select s.id
       from rafiq.subjects s
       join rafiq.levels l on l.id = s.level_id
       left join rafiq.units u on u.subject_id = s.id
       where l.year_id = v_year and s.name = 'التربية الإسلامية'
       group by s.id
       having count(u.id) = 30
     ) t) = 6,
    'each التربية الإسلامية subject has thirty rows (6 units × 5 مداخل)'
  );

  perform p8_assert(
    not exists (
      select 1
      from rafiq.units u
      join rafiq.subjects s on s.id = u.subject_id
      join rafiq.levels l on l.id = s.level_id
      where l.year_id = v_year and s.name = 'التربية الإسلامية'
      group by s.id, u.title, u.entry
      having count(*) > 1
    ),
    'no Islamic-education unit is duplicated for the same مدخل'
  );

  perform p8_assert(
    (select count(distinct u.entry)
     from rafiq.units u
     join rafiq.subjects s on s.id = u.subject_id
     join rafiq.levels l on l.id = s.level_id
     where l.year_id = v_year and s.name = 'التربية الإسلامية') = 5,
    'the five مداخل are the only entry values'
  );

  -- -------------------------------------------------------------------------
  -- 4. The demo lesson.
  -- -------------------------------------------------------------------------
  select u.id into v_unit
  from rafiq.units u
  join rafiq.subjects s on s.id = u.subject_id
  join rafiq.levels l on l.id = s.level_id
  where l.year_id = v_year
    and l.name = 'السنة الأولى ابتدائي (التحضيري)'
    and s.name = 'التربية الإسلامية'
    and u.title = 'الوحدة 1'
    and u.entry = 'التزكية';
  perform p8_assert(v_unit is not null, 'الوحدة 1 (التزكية) exists in السنة الأولى');

  select id into v_lesson from rafiq.lessons where slug = 'rafiq-fatiha-n1-s1';
  perform p8_assert(v_lesson is not null, 'the demo lesson سورة الفاتحة is seeded');
  perform p8_assert(
    exists (
      select 1 from rafiq.lessons
      where id = v_lesson and unit_id = v_unit and status = 'published' and published_version = 1
    ),
    'the demo lesson is published on الوحدة 1 (التزكية)'
  );
  perform p8_assert(
    exists (select 1 from rafiq.published_lessons where id = v_lesson),
    'the demo lesson is visible through published_lessons'
  );
  perform p8_assert(
    (select count(*) from rafiq.questions where lesson_id = v_lesson and status = 'approved') = 5,
    'the demo lesson carries its five approved questions'
  );
  perform p8_assert(
    (select count(*) from rafiq.questions where lesson_id = v_lesson and type = 'mcq') >= 3,
    'the demo lesson mixes multiple-choice questions'
  );
  perform p8_assert(
    (select jsonb_array_length(content) from rafiq.lessons where id = v_lesson) >= 10,
    'the demo lesson keeps its content blocks'
  );

  -- -------------------------------------------------------------------------
  -- 5. Nothing that was already there was replaced.
  -- -------------------------------------------------------------------------
  perform p8_assert(
    exists (
      select 1
      from rafiq.units u
      join rafiq.subjects s on s.id = u.subject_id
      join rafiq.levels l on l.id = s.level_id
      where l.year_id = v_year
        and s.name = 'الرياضيات'
        and u.title = 'الوحدة 3 · الأعداد والعمليات'
    ),
    'the themed unit that was already there is untouched'
  );
  perform p8_assert(
    (select count(*)
     from rafiq.subjects s
     join rafiq.levels l on l.id = s.level_id
     where l.year_id = v_year and l.name = 'السنة الثالثة ابتدائي') = 8,
    'السنة الثالثة keeps its two demo subjects and gains six'
  );

  -- -------------------------------------------------------------------------
  -- 6. The seed log stays internal.
  -- -------------------------------------------------------------------------
  perform p8_assert(
    not has_table_privilege('anon', 'rafiq.curriculum_seed_log', 'select')
      and not has_table_privilege('authenticated', 'rafiq.curriculum_seed_log', 'select'),
    'the seed log is not readable by anon or authenticated'
  );
end $$;
