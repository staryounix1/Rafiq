-- Rafiq · 0021: unit مدخل (entry) and the primary-curriculum seed.
--
-- Why: the admin's unit picker showed bare «الوحدة 1» rows, so two units with the
-- same number in different subjects — or the five مداخل of one Islamic-education
-- unit — were indistinguishable. Units now carry an optional `entry`.
--
-- What it seeds, for every active academic year, in the primary cycle (6 levels):
--   * the official primary subjects, each starting in the level the curriculum
--     starts it: the first eight from السنة الأولى, الاجتماعيات from الرابعة,
--     اللغة الإنجليزية from الخامسة (53 subjects per full year);
--   * six numbered units per subject, «الوحدة 1» … «الوحدة 6»;
--   * for التربية الإسلامية one unit row per unit × مدخل (التزكية، الاقتداء،
--     الاستجابة، القسط، الحكمة), 30 rows per level;
--   * one published demo lesson, سورة الفاتحة, under السنة الأولى · التربية
--     الإسلامية · الوحدة 1 (التزكية), with its five questions.
--
-- The seed is idempotent: an existing subject, unit or lesson is reused, never
-- duplicated, and a unit number that already has a themed row
-- («الوحدة 3 · الأعداد والعمليات») is not seeded again. Every row this migration
-- creates is logged in rafiq.curriculum_seed_log so 0021_down.sql removes exactly
-- those rows. Existing subjects keep their sort: the seed does not reorder data
-- that was already there.
--
-- The published demo lesson also gets its lesson_versions row, because
-- rafiq.published_lessons joins the version named by lessons.published_version.

alter table rafiq.units add column if not exists entry text;
comment on column rafiq.units.entry is 'المدخل في التربية الإسلامية (التزكية، الاقتداء، الاستجابة، القسط، الحكمة)؛ فارغ في بقية المواد.';
create index if not exists units_subject_entry_idx on rafiq.units (subject_id, entry) where entry is not null;

create table if not exists rafiq.curriculum_seed_log (
  migration text not null,
  entity text not null check (entity in ('subject', 'unit', 'lesson', 'question', 'lesson_version')),
  row_id uuid not null,
  label text,
  created_at timestamptz not null default now(),
  primary key (migration, entity, row_id)
);
alter table rafiq.curriculum_seed_log enable row level security;
revoke all on table rafiq.curriculum_seed_log from public, anon, authenticated;

do $seed$
declare
  v_year uuid;
  v_level uuid;
  v_level_sort int;
  v_subject uuid;
  v_unit uuid;
  v_lesson uuid;
  v_version uuid;
  v_question uuid;
  v_question_item jsonb;
  v_subject_name text;
  v_subject_icon text;
  v_subject_tone text;
  v_subject_sort int;
  v_from int;
  v_unit_no int;
  v_entry text;
  v_entry_no int;
  v_seeded_lesson boolean := false;
  v_entries text[] := array['التزكية', 'الاقتداء', 'الاستجابة', 'القسط', 'الحكمة'];
  v_curriculum jsonb := $matrix$[
    {"name":"التربية الإسلامية","icon":"book-open","tone":"mint","from":1},
    {"name":"اللغة العربية","icon":"book-text","tone":"coral","from":1},
    {"name":"اللغة الفرنسية","icon":"book-text","tone":"brand","from":1},
    {"name":"اللغة الأمازيغية","icon":"book","tone":"mint","from":1},
    {"name":"الرياضيات","icon":"calculator","tone":"brand","from":1},
    {"name":"النشاط العلمي","icon":"book","tone":"amber","from":1},
    {"name":"التربية الفنية","icon":"book","tone":"coral","from":1},
    {"name":"التربية البدنية","icon":"check-circle","tone":"mint","from":1},
    {"name":"الاجتماعيات","icon":"map-pin","tone":"amber","from":4},
    {"name":"اللغة الإنجليزية","icon":"book-text","tone":"brand","from":5}
  ]$matrix$::jsonb;
  v_lesson_content jsonb := $blocks$[{"type":"heading","text":"سورة الفاتحة"},{"type":"text","text":"المدخل: التزكية (القرآن الكريم) · الوحدة 1 · المستوى الأول · عدد الحصص: 2."},{"type":"heading","text":"الآيات السبع"},{"type":"table","headers":["الآية","النص"],"rows":[["1","بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ"],["2","الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ"],["3","الرَّحْمَنِ الرَّحِيمِ"],["4","مَالِكِ يَوْمِ الدِّينِ"],["5","إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ"],["6","اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ"],["7","صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ"]]},{"type":"heading","text":"المعنى العام للسورة"},{"type":"text","text":"إرشاد الله سبحانه وتعالى عباده إلى تمجيده والثناء عليه بذكر صفات الكمال مع محبته وتعظيمه، وأرشدهم إلى إفراد سبحانه بالعبادة والطاعة، وألا يشركوا معه غيره، وأن يستعينوا به على ذلك وعلى كل أمور حياتهم، وأرشدهم إلى سؤالهم إياه الهداية إلى الصراط المستقيم وصرفهم وإبعادهم عن طريق أهل الغضب والضلال من اليهود والنصارى والكافرين والمنافقين."},{"type":"definition","term":"اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ","text":"نسأل الله أن يوفقنا إلى الطريق الواضح المستقيم."},{"type":"definition","term":"غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ","text":"طريق أهل الغضب والضلال من اليهود والنصارى والكافرين والمنافقين، كما ورد في وثيقة الدرس."},{"type":"rule","text":"الفاتحة سورة جامعة: ثناء على الله، وإفراد له بالعبادة والاستعانة، وطلب الهداية إلى الصراط المستقيم."},{"type":"heading","text":"الحفظ والاستظهار"},{"type":"list","items":["أحفظ سورة الفاتحة بالتدرج آية آية.","أستظهر سورة الفاتحة كاملة.","أحاكي التلاوة الصحيحة في الحفظ والاستظهار، وقواعد التجويد مضمرة."]},{"type":"heading","text":"توظيف السورة في الصلاة"},{"type":"text","text":"أحفظ الفاتحة لأعبد ربي ولأداء صلاتي."},{"type":"example","text":"أقرأ الفاتحة في كل ركعة من ركعات الصلوات."}]$blocks$::jsonb;
  v_lesson_objectives jsonb := $objectives$["حفظ سورة الفاتحة شفهيًا","أن يفهم المتعلم المعنى العام للسورة","أن يتعرف المتعلم عظمة الله وأسماء الله الحسنى"]$objectives$::jsonb;
  v_lesson_skills jsonb := $skills$["الحفظ","الفهم","التزكية"]$skills$::jsonb;
  v_questions jsonb := $questions$[{"type":"mcq","difficulty":"easy","prompt":"كم عدد آيات سورة الفاتحة؟","options":["خمس آيات","ست آيات","سبع آيات","تسع آيات"],"answer":2,"hint":"عدّ الآيات المرقمة في الوثيقة.","explanation":"سورة الفاتحة سبع آيات، من (بسم الله الرحمن الرحيم) إلى (ولا الضالين).","points":1,"sort":1},{"type":"mcq","difficulty":"medium","prompt":"ما الذي تدل عليه الآية: (إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ)؟","options":["إفراد الله بالعبادة والاستعانة","العبادة لله والاستعانة بالناس","طلب الهداية فقط","الثناء على الأنبياء"],"answer":0,"hint":"تأمل كلمة (إياك) المكررة.","explanation":"الآية تدل على إفراد الله سبحانه بالعبادة والاستعانة، كما ورد في المعنى العام للدرس.","points":1,"sort":2},{"type":"short","difficulty":"easy","prompt":"أكمل الآية: (اهْدِنَا ......)","options":[],"answer":"الصراط المستقيم","hint":"الآية السادسة في السورة.","explanation":"الآية السادسة: (اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ)، ومعناها سؤال الله التوفيق إلى الطريق الواضح المستقيم.","points":1,"sort":3},{"type":"mcq","difficulty":"easy","prompt":"متى نقرأ سورة الفاتحة في الصلاة؟","options":["في الركعة الأولى فقط","في كل ركعة","في الركعة الأخيرة فقط","في صلاة الفجر فقط"],"answer":1,"hint":"راجع مرحلة توظيف السورة في الصلاة.","explanation":"أقرأ الفاتحة في كل ركعة من ركعات الصلوات.","points":1,"sort":4},{"type":"short","difficulty":"medium","prompt":"أكمل الآية: (مَالِكِ يَوْمِ ......)","options":[],"answer":"الدين","hint":"الآية الرابعة في السورة.","explanation":"الآية الرابعة: (مَالِكِ يَوْمِ الدِّينِ)، أي مالك يوم الحساب والجزاء.","points":1,"sort":5}]$questions$::jsonb;
begin
  for v_year in
    select y.id from rafiq.academic_years y where y.active order by y.sort desc, y.name
  loop
    for v_level_sort in 1..6 loop
      select l.id
        into v_level
      from rafiq.levels l
      join rafiq.cycles c on c.id = l.cycle_id
      where l.year_id = v_year
        and l.active
        and c.code = 'primary'
        and l.sort = v_level_sort
      order by l.name
      limit 1;

      if v_level is null then
        continue;
      end if;

      for v_subject_name, v_subject_icon, v_subject_tone, v_subject_sort, v_from in
        select
          item->>'name',
          item->>'icon',
          item->>'tone',
          ord::int,
          (item->>'from')::int
        from jsonb_array_elements(v_curriculum) with ordinality as t(item, ord)
      loop
        if v_from > v_level_sort then
          continue;
        end if;

        select s.id
          into v_subject
        from rafiq.subjects s
        where s.level_id = v_level
          and s.name = v_subject_name
        order by s.created_at
        limit 1;

        if v_subject is null then
          insert into rafiq.subjects (level_id, name, icon, tone, sort)
          values (v_level, v_subject_name, v_subject_icon, v_subject_tone, v_subject_sort)
          returning id into v_subject;

          insert into rafiq.curriculum_seed_log (migration, entity, row_id, label)
          values ('0021', 'subject', v_subject, v_subject_name);
        end if;

        for v_unit_no in 1..6 loop
          if v_subject_name = 'التربية الإسلامية' then
            for v_entry, v_entry_no in
              select e.name, e.sort
              from unnest(v_entries) with ordinality as e(name, sort)
            loop
              select u.id
                into v_unit
              from rafiq.units u
              where u.subject_id = v_subject
                and u.title = 'الوحدة ' || v_unit_no
                and u.entry = v_entry
              limit 1;

              if v_unit is null then
                insert into rafiq.units (subject_id, title, summary, entry, sort)
                values (
                  v_subject,
                  'الوحدة ' || v_unit_no,
                  case when v_entry = 'التزكية' then 'القرآن الكريم والعقيدة' end,
                  v_entry,
                  v_unit_no * 10 + v_entry_no
                )
                returning id into v_unit;

                insert into rafiq.curriculum_seed_log (migration, entity, row_id, label)
                values ('0021', 'unit', v_unit, 'الوحدة ' || v_unit_no || ' (' || v_entry || ')');
              end if;
            end loop;
          else
            select u.id
              into v_unit
            from rafiq.units u
            where u.subject_id = v_subject
              and (u.title = 'الوحدة ' || v_unit_no or u.title like 'الوحدة ' || v_unit_no || ' ·%')
            limit 1;

            if v_unit is null then
              insert into rafiq.units (subject_id, title, sort)
              values (v_subject, 'الوحدة ' || v_unit_no, v_unit_no * 10)
              returning id into v_unit;

              insert into rafiq.curriculum_seed_log (migration, entity, row_id, label)
              values ('0021', 'unit', v_unit, 'الوحدة ' || v_unit_no);
            end if;
          end if;
        end loop;
      end loop;
    end loop;

    -- The demo lesson lives in the first primary level of the active year:
    -- التربية الإسلامية · الوحدة 1 (التزكية).
    if not v_seeded_lesson then
      select u.id
        into v_unit
      from rafiq.units u
      join rafiq.subjects s on s.id = u.subject_id
      join rafiq.levels l on l.id = s.level_id
      join rafiq.cycles c on c.id = l.cycle_id
      where l.year_id = v_year
        and c.code = 'primary'
        and l.sort = 1
        and s.name = 'التربية الإسلامية'
        and u.title = 'الوحدة 1'
        and u.entry = 'التزكية'
      limit 1;

      if v_unit is not null then
        select l.id
          into v_lesson
        from rafiq.lessons l
        where l.slug = 'rafiq-fatiha-n1-s1'
        limit 1;

        if v_lesson is null then
          insert into rafiq.lessons
            (unit_id, slug, title, summary, duration, status, content, objectives, skills, sort, published_version, published_at)
          values (
            v_unit,
            'rafiq-fatiha-n1-s1',
            'سورة الفاتحة',
            'حفظ سورة الفاتحة وفهم معناها العام، وتوظيفها في الصلاة.',
            45,
            'published',
            v_lesson_content,
            v_lesson_objectives,
            v_lesson_skills,
            1,
            1,
            now()
          )
          returning id into v_lesson;

          insert into rafiq.curriculum_seed_log (migration, entity, row_id, label)
          values ('0021', 'lesson', v_lesson, 'سورة الفاتحة');

          insert into rafiq.lesson_versions
            (lesson_id, version, title, summary, duration, content, objectives, skills, note)
          values (
            v_lesson,
            1,
            'سورة الفاتحة',
            'حفظ سورة الفاتحة وفهم معناها العام، وتوظيفها في الصلاة.',
            45,
            v_lesson_content,
            v_lesson_objectives,
            v_lesson_skills,
            'الإصدار الأول (تهيئة 0021)'
          )
          returning id into v_version;

          insert into rafiq.curriculum_seed_log (migration, entity, row_id, label)
          values ('0021', 'lesson_version', v_version, 'سورة الفاتحة · v1');

          for v_question_item in select value from jsonb_array_elements(v_questions)
          loop
            insert into rafiq.questions
              (lesson_id, type, prompt, options, answer, explanation, hint, points, difficulty, sort, status)
            values (
              v_lesson,
              v_question_item->>'type',
              v_question_item->>'prompt',
              coalesce(v_question_item->'options', '[]'::jsonb),
              v_question_item->'answer',
              v_question_item->>'explanation',
              v_question_item->>'hint',
              coalesce((v_question_item->>'points')::int, 1),
              coalesce(v_question_item->>'difficulty', 'medium'),
              coalesce((v_question_item->>'sort')::int, 0),
              'approved'
            )
            returning id into v_question;

            insert into rafiq.curriculum_seed_log (migration, entity, row_id, label)
            values ('0021', 'question', v_question, 'سورة الفاتحة');
          end loop;
        end if;

        v_seeded_lesson := true;
      end if;
    end if;
  end loop;
end;
$seed$;
