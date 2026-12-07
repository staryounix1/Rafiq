-- Rafiq · Super Admin part 3
-- Application settings, languages, releases, monitoring, backups, security.
-- Admin-only by default; the apps read through narrow public policies and
-- security-definer functions.

-- ---------------------------------------------------------------------------
-- 1. Settings, history, feature flags
-- ---------------------------------------------------------------------------
create table if not exists rafiq.app_settings (
  key text primary key,
  category text not null default 'general'
    check (category in ('general', 'texts', 'accounts', 'points', 'privacy', 'policies', 'services', 'notifications', 'backup')),
  label text not null,
  description text,
  value jsonb not null default 'null'::jsonb,
  is_public boolean not null default true,
  is_secret boolean not null default false,
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.app_settings_history (
  id bigserial primary key,
  key text not null,
  value jsonb,
  changed_by text,
  changed_at timestamptz not null default now()
);

create index if not exists app_settings_history_key_idx on rafiq.app_settings_history(key, changed_at desc);

create table if not exists rafiq.feature_flags (
  key text primary key,
  label text not null,
  description text,
  enabled boolean not null default false,
  rollout int not null default 100 check (rollout between 0 and 100),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Languages and translations
-- ---------------------------------------------------------------------------
create table if not exists rafiq.locales (
  code text primary key,
  name text not null,
  native_name text not null,
  direction text not null default 'rtl' check (direction in ('rtl', 'ltr')),
  enabled boolean not null default true,
  is_default boolean not null default false,
  completion int not null default 0 check (completion between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists locales_default_key on rafiq.locales ((true)) where is_default;

create table if not exists rafiq.translations (
  id uuid primary key default gen_random_uuid(),
  locale text not null references rafiq.locales(code) on delete cascade,
  key text not null,
  value text not null,
  updated_at timestamptz not null default now(),
  unique (locale, key)
);

-- ---------------------------------------------------------------------------
-- 3. Releases, changelog, maintenance
-- ---------------------------------------------------------------------------
create table if not exists rafiq.app_versions (
  id uuid primary key default gen_random_uuid(),
  version text not null unique,
  platform text not null default 'android' check (platform in ('android', 'web', 'ios')),
  status text not null default 'draft' check (status in ('draft', 'live', 'rolled_back', 'archived')),
  notes text,
  features jsonb not null default '[]'::jsonb,
  released_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.changelog_entries (
  id uuid primary key default gen_random_uuid(),
  version_id uuid references rafiq.app_versions(id) on delete cascade,
  title text not null,
  body text,
  kind text not null default 'feature' check (kind in ('feature', 'fix', 'security', 'improvement')),
  is_public boolean not null default true,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.maintenance_messages (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  severity text not null default 'info' check (severity in ('info', 'warning', 'critical')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. Plans, rewards, backups, errors, usage
-- ---------------------------------------------------------------------------
create table if not exists rafiq.plans (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  name text not null,
  price numeric(10, 2) not null default 0,
  currency text not null default 'MAD',
  billing text not null default 'monthly' check (billing in ('monthly', 'yearly', 'once')),
  features jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.rewards_catalog (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  description text,
  points int not null default 0 check (points >= 0),
  kind text not null default 'badge' check (kind in ('badge', 'avatar', 'streak', 'coupon')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists rafiq.backups (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  kind text not null default 'settings' check (kind in ('settings', 'flags', 'plans', 'content')),
  payload jsonb not null,
  item_count int not null default 0,
  created_by text,
  created_at timestamptz not null default now()
);

create table if not exists rafiq.app_errors (
  id bigserial primary key,
  source text not null default 'web',
  message text not null,
  details jsonb not null default '{}'::jsonb,
  severity text not null default 'error' check (severity in ('warning', 'error', 'fatal')),
  platform text not null default 'web',
  app_version text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists app_errors_created_idx on rafiq.app_errors(created_at desc);

create table if not exists rafiq.usage_events (
  id bigserial primary key,
  event text not null check (event in ('app_open', 'lesson_start', 'lesson_complete', 'quiz_start', 'quiz_complete', 'screen_view')),
  entity text,
  entity_id uuid,
  user_type text check (user_type in ('parent', 'student', 'teacher', 'guest', 'admin')),
  level_id uuid,
  subject_id uuid,
  created_at timestamptz not null default now()
);

create index if not exists usage_events_created_idx on rafiq.usage_events(created_at desc);

-- ---------------------------------------------------------------------------
-- 5. Triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['app_settings', 'feature_flags', 'locales', 'translations',
                           'app_versions', 'changelog_entries', 'maintenance_messages',
                           'plans', 'rewards_catalog']
  loop
    execute format('drop trigger if exists %I_touch on rafiq.%I', t, t);
    execute format('create trigger %I_touch before update on rafiq.%I for each row execute function rafiq.touch_updated_at()', t, t);
  end loop;

  foreach t in array array['app_versions', 'changelog_entries', 'maintenance_messages',
                           'plans', 'rewards_catalog', 'backups']
  loop
    execute format('drop trigger if exists %I_audit on rafiq.%I', t, t);
    execute format('create trigger %I_audit after insert or update or delete on rafiq.%I for each row execute function rafiq.log_admin_action()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- 6. Settings functions
-- ---------------------------------------------------------------------------
create or replace function rafiq.actor_email()
returns text
language sql
stable
security definer
set search_path = rafiq, public
as $$ select coalesce((select email from rafiq.profiles where id = auth.uid()), 'system'); $$;

create or replace function rafiq.save_app_setting(p_key text, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = rafiq, public
as $$
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  insert into rafiq.app_settings(key, category, label, value, is_public)
  values (p_key, 'general', p_key, p_value, true)
  on conflict (key) do update
    set value = excluded.value, updated_by = rafiq.actor_email(), updated_at = now();

  update rafiq.app_settings set updated_by = rafiq.actor_email() where key = p_key;

  insert into rafiq.app_settings_history(key, value, changed_by)
  values (p_key, p_value, rafiq.actor_email());
end;
$$;

revoke all on function rafiq.save_app_setting(text, jsonb) from public;
grant execute on function rafiq.save_app_setting(text, jsonb) to authenticated;

create or replace function rafiq.restore_app_setting(p_history_id bigint)
returns void
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  h rafiq.app_settings_history;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;
  select * into h from rafiq.app_settings_history where id = p_history_id;
  if not found then
    raise exception 'history_not_found';
  end if;

  update rafiq.app_settings set value = h.value, updated_by = rafiq.actor_email(), updated_at = now() where key = h.key;
  insert into rafiq.app_settings_history(key, value, changed_by)
  values (h.key, h.value, rafiq.actor_email() || ' (restore)');
end;
$$;

revoke all on function rafiq.restore_app_setting(bigint) from public;
grant execute on function rafiq.restore_app_setting(bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Backups and restore
-- ---------------------------------------------------------------------------
create or replace function rafiq.create_backup(p_kind text, p_label text)
returns uuid
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  payload jsonb;
  total int;
  new_id uuid;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  if p_kind = 'settings' then
    select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb), count(*) into payload, total from rafiq.app_settings s;
  elsif p_kind = 'flags' then
    select coalesce(jsonb_agg(to_jsonb(f)), '[]'::jsonb), count(*) into payload, total from rafiq.feature_flags f;
  elsif p_kind = 'plans' then
    select coalesce(jsonb_agg(to_jsonb(p)), '[]'::jsonb), count(*) into payload, total from rafiq.plans p;
  elsif p_kind = 'content' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', l.id, 'title', l.title, 'status', l.status,
      'content', l.content, 'objectives', l.objectives
    )), '[]'::jsonb), count(*) into payload, total from rafiq.lessons l;
  else
    raise exception 'unknown_backup_kind';
  end if;

  insert into rafiq.backups(label, kind, payload, item_count, created_by)
  values (coalesce(p_label, 'نسخة ' || p_kind), p_kind, payload, total, rafiq.actor_email())
  returning id into new_id;

  return new_id;
end;
$$;

revoke all on function rafiq.create_backup(text, text) from public;
grant execute on function rafiq.create_backup(text, text) to authenticated;

create or replace function rafiq.restore_backup(p_id uuid)
returns int
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  b rafiq.backups;
  item jsonb;
  total int := 0;
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select * into b from rafiq.backups where id = p_id;
  if not found then
    raise exception 'backup_not_found';
  end if;

  for item in select * from jsonb_array_elements(b.payload) loop
    if b.kind = 'settings' then
      insert into rafiq.app_settings(key, category, label, description, value, is_public, is_secret, updated_by)
      values (item->>'key', coalesce(item->>'category', 'general'), item->>'label', item->>'description',
              item->'value', coalesce((item->>'is_public')::boolean, true),
              coalesce((item->>'is_secret')::boolean, false), rafiq.actor_email())
      on conflict (key) do update set value = excluded.value, is_public = excluded.is_public,
        is_secret = excluded.is_secret, updated_by = rafiq.actor_email();
    elsif b.kind = 'flags' then
      insert into rafiq.feature_flags(key, label, description, enabled, rollout)
      values (item->>'key', item->>'label', item->>'description',
              coalesce((item->>'enabled')::boolean, false), coalesce((item->>'rollout')::int, 100))
      on conflict (key) do update set enabled = excluded.enabled, rollout = excluded.rollout;
    elsif b.kind = 'plans' then
      insert into rafiq.plans(key, name, price, currency, billing, features, active)
      values (item->>'key', item->>'name', coalesce((item->>'price')::numeric, 0),
              coalesce(item->>'currency', 'MAD'), coalesce(item->>'billing', 'monthly'),
              coalesce(item->'features', '[]'::jsonb), coalesce((item->>'active')::boolean, true))
      on conflict (key) do update set name = excluded.name, price = excluded.price,
        currency = excluded.currency, features = excluded.features, active = excluded.active;
    elsif b.kind = 'content' then
      update rafiq.lessons
      set title = coalesce(item->>'title', title),
          content = coalesce(item->'content', content),
          objectives = coalesce(item->'objectives', objectives)
      where id = (item->>'id')::uuid;
    end if;
    total := total + 1;
  end loop;

  return total;
end;
$$;

revoke all on function rafiq.restore_backup(uuid) from public;
grant execute on function rafiq.restore_backup(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Usage, errors, dashboard
-- ---------------------------------------------------------------------------
create or replace function rafiq.log_usage(
  p_event text,
  p_entity text default null,
  p_entity_id uuid default null,
  p_user_type text default 'guest',
  p_level uuid default null,
  p_subject uuid default null
)
returns void
language plpgsql
security definer
set search_path = rafiq, public
as $$
begin
  if p_event not in ('app_open', 'lesson_start', 'lesson_complete', 'quiz_start', 'quiz_complete', 'screen_view') then
    raise exception 'unknown_event';
  end if;
  insert into rafiq.usage_events(event, entity, entity_id, user_type, level_id, subject_id)
  values (p_event, p_entity, p_entity_id, coalesce(p_user_type, 'guest'), p_level, p_subject);
end;
$$;

revoke all on function rafiq.log_usage(text, text, uuid, text, uuid, uuid) from public;
grant execute on function rafiq.log_usage(text, text, uuid, text, uuid, uuid) to anon, authenticated;

create or replace function rafiq.report_app_error(
  p_source text,
  p_message text,
  p_details jsonb default '{}'::jsonb,
  p_severity text default 'error',
  p_platform text default 'web',
  p_version text default null
)
returns void
language plpgsql
security definer
set search_path = rafiq, public
as $$
begin
  insert into rafiq.app_errors(source, message, details, severity, platform, app_version)
  values (
    left(coalesce(p_source, 'web'), 80),
    left(coalesce(p_message, 'unknown'), 500),
    coalesce(p_details, '{}'::jsonb),
    case when p_severity in ('warning', 'error', 'fatal') then p_severity else 'error' end,
    left(coalesce(p_platform, 'web'), 20),
    p_version
  );
end;
$$;

revoke all on function rafiq.report_app_error(text, text, jsonb, text, text, text) from public;
grant execute on function rafiq.report_app_error(text, text, jsonb, text, text, text) to anon, authenticated;

create or replace function rafiq.admin_dashboard(
  p_from date default (current_date - 30),
  p_to date default current_date,
  p_level uuid default null,
  p_subject uuid default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  result jsonb;
  lessons_filter uuid[];
begin
  if not rafiq.is_super_admin() then
    raise exception 'not_authorized';
  end if;

  select array_agg(l.id) into lessons_filter
  from rafiq.lessons l
  join rafiq.units u on u.id = l.unit_id
  where (p_level is null or u.level_id = p_level)
    and (p_subject is null or u.subject_id = p_subject);

  select jsonb_build_object(
    'users', jsonb_build_object(
      'parents', (select count(*) from rafiq.parent_accounts),
      'students', (select count(*) from rafiq.student_accounts),
      'teachers', (select count(*) from rafiq.teacher_accounts),
      'suspended', (select count(*) from rafiq.parent_accounts where status = 'suspended')
        + (select count(*) from rafiq.student_accounts where status = 'suspended')
        + (select count(*) from rafiq.teacher_accounts where status = 'suspended')
    ),
    'content', jsonb_build_object(
      'years', (select count(*) from rafiq.academic_years),
      'levels', (select count(*) from rafiq.levels),
      'subjects', (select count(*) from rafiq.subjects),
      'lessons', (select count(*) from rafiq.lessons),
      'published', (select count(*) from rafiq.lessons where status = 'published'),
      'drafts', (select count(*) from rafiq.lessons where status <> 'published')
    ),
    'learning', jsonb_build_object(
      'attempts', (select count(*) from rafiq.lesson_progress p
        where p.updated_at::date between p_from and p_to),
      'passed', (select count(*) from rafiq.lesson_progress p
        where p.passed and p.updated_at::date between p_from and p_to),
      'avg_score', (select coalesce(round(avg(case when p.max_score > 0 then p.score::numeric * 100 / p.max_score else 0 end), 1), 0)
        from rafiq.lesson_progress p where p.updated_at::date between p_from and p_to),
      'active_students', (select count(distinct p.student_key) from rafiq.lesson_progress p
        where p.updated_at::date between p_from and p_to)
    ),
    'top_lessons', (
      select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select l.title, count(*) as attempts,
          round(100.0 * count(*) filter (where p.passed) / greatest(count(*), 1)) as pass_rate
        from rafiq.lesson_progress p join rafiq.lessons l on l.id = p.lesson_id
        where p.updated_at::date between p_from and p_to
          and (lessons_filter is null or l.id = any(lessons_filter))
        group by l.title order by attempts desc limit 6
      ) t
    ),
    'top_subjects', (
      select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select s.name, count(p.id) as attempts
        from rafiq.lessons l
        join rafiq.units u on u.id = l.unit_id
        join rafiq.subjects s on s.id = u.subject_id
        left join rafiq.lesson_progress p on p.lesson_id = l.id
          and p.updated_at::date between p_from and p_to
        where (p_level is null or u.level_id = p_level)
          and (p_subject is null or u.subject_id = p_subject)
        group by s.name order by attempts desc limit 6
      ) t
    ),
    'daily', (
      select coalesce(jsonb_agg(t), '[]'::jsonb) from (
        select d::date as day,
          (select count(*) from rafiq.lesson_progress p where p.updated_at::date = d::date) as lessons,
          (select count(*) from rafiq.usage_events e where e.created_at::date = d::date) as events
        from generate_series(p_from, p_to, interval '1 day') d
      ) t
    ),
    'usage', jsonb_build_object(
      'events', (select count(*) from rafiq.usage_events where created_at::date between p_from and p_to),
      'lesson_starts', (select count(*) from rafiq.usage_events where event = 'lesson_start' and created_at::date between p_from and p_to),
      'lesson_completes', (select count(*) from rafiq.usage_events where event = 'lesson_complete' and created_at::date between p_from and p_to)
    ),
    'errors', jsonb_build_object(
      'open', (select count(*) from rafiq.app_errors where not resolved),
      'since', (select count(*) from rafiq.app_errors where created_at::date between p_from and p_to)
    ),
    'notifications', jsonb_build_object(
      'sent', (select count(*) from rafiq.notifications where status = 'sent'),
      'delivered', (select coalesce(sum(delivered), 0) from rafiq.notifications)
    )
  ) into result;

  return result;
end;
$$;

revoke all on function rafiq.admin_dashboard(date, date, uuid, uuid) from public;
grant execute on function rafiq.admin_dashboard(date, date, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Row level security
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['app_settings', 'app_settings_history', 'feature_flags', 'locales',
                           'translations', 'app_versions', 'changelog_entries',
                           'maintenance_messages', 'plans', 'rewards_catalog',
                           'backups', 'app_errors', 'usage_events']
  loop
    execute format('alter table rafiq.%I enable row level security', t);
    execute format('drop policy if exists %I_admin on rafiq.%I', t, t);
    execute format(
      'create policy %I_admin on rafiq.%I for all to authenticated using (rafiq.is_super_admin()) with check (rafiq.is_super_admin())',
      t, t
    );
  end loop;
end $$;

grant select, insert, update, delete on
  rafiq.app_settings, rafiq.app_settings_history, rafiq.feature_flags, rafiq.locales,
  rafiq.translations, rafiq.app_versions, rafiq.changelog_entries,
  rafiq.maintenance_messages, rafiq.plans, rafiq.rewards_catalog, rafiq.backups
to authenticated;

grant select on rafiq.app_errors, rafiq.usage_events to authenticated;
grant usage, select on all sequences in schema rafiq to authenticated;

-- Public, read-only windows for the apps.
drop policy if exists settings_public_read on rafiq.app_settings;
create policy settings_public_read on rafiq.app_settings
  for select to anon, authenticated
  using (is_public and not is_secret);

drop policy if exists flags_public_read on rafiq.feature_flags;
create policy flags_public_read on rafiq.feature_flags
  for select to anon, authenticated using (enabled);

drop policy if exists locales_public_read on rafiq.locales;
create policy locales_public_read on rafiq.locales
  for select to anon, authenticated using (enabled);

drop policy if exists translations_public_read on rafiq.translations;
create policy translations_public_read on rafiq.translations
  for select to anon, authenticated
  using (exists (select 1 from rafiq.locales l where l.code = translations.locale and l.enabled));

drop policy if exists versions_public_read on rafiq.app_versions;
create policy versions_public_read on rafiq.app_versions
  for select to anon, authenticated using (status = 'live');

drop policy if exists changelog_public_read on rafiq.changelog_entries;
create policy changelog_public_read on rafiq.changelog_entries
  for select to anon, authenticated using (is_public);

drop policy if exists maintenance_public_read on rafiq.maintenance_messages;
create policy maintenance_public_read on rafiq.maintenance_messages
  for select to anon, authenticated
  using (active and starts_at <= now() and (ends_at is null or ends_at >= now()));

drop policy if exists plans_public_read on rafiq.plans;
create policy plans_public_read on rafiq.plans
  for select to anon, authenticated using (active);

drop policy if exists rewards_public_read on rafiq.rewards_catalog;
create policy rewards_public_read on rafiq.rewards_catalog
  for select to anon, authenticated using (active);

grant select on rafiq.locales, rafiq.translations, rafiq.feature_flags, rafiq.app_settings,
  rafiq.app_versions, rafiq.changelog_entries, rafiq.maintenance_messages,
  rafiq.plans, rafiq.rewards_catalog
to anon;

-- ---------------------------------------------------------------------------
-- 10. Seed configuration (no fictional user data)
-- ---------------------------------------------------------------------------
insert into rafiq.app_settings(key, category, label, description, value) values
  ('app.name', 'general', 'اسم التطبيق', 'يظهر في الواجهة', '"رفيق"'::jsonb),
  ('app.tagline', 'texts', 'الشعار', 'يظهر في الشاشة الرئيسية', '"رفيق دربك في التعلّم"'::jsonb),
  ('app.support_email', 'services', 'بريد الدعم', 'يظهر لطلب المساعدة', '"support@rafiq.ma"'::jsonb),
  ('app.support_phone', 'services', 'هاتف الدعم', null, '"+212600000000"'::jsonb),
  ('app.default_locale', 'general', 'اللغة الافتراضية', 'رمز لغة من قسم اللغات', '"ar"'::jsonb),
  ('accounts.allow_parent_signup', 'accounts', 'السماح بتسجيل الآباء', null, 'true'::jsonb),
  ('accounts.allow_teacher_signup', 'accounts', 'السماح بطلب حساب أستاذ', null, 'true'::jsonb),
  ('accounts.invite_required', 'accounts', 'اشتراط رمز الدعوة للتلميذ', null, 'true'::jsonb),
  ('accounts.max_children', 'accounts', 'الحد الافتراضي لأبناء الحساب', null, '4'::jsonb),
  ('points.per_lesson', 'points', 'نقاط إنهاء الدرس', 'القيمة الموصى بها عند إنشاء درس جديد', '10'::jsonb),
  ('points.pass_percent', 'points', 'نسبة النجاح الافتراضية', null, '60'::jsonb),
  ('points.streak_bonus', 'points', 'مكافأة سلسلة التعلّم اليومية', null, '2'::jsonb),
  ('privacy.data_retention_days', 'privacy', 'مدة الاحتفاظ بالبيانات (أيام)', null, '365'::jsonb),
  ('privacy.min_age', 'privacy', 'السن الأدنى لاستعمال التطبيق', null, '7'::jsonb),
  ('privacy.cookies_notice', 'privacy', 'تنبيه خصوصية مختصر', null, '"نحتفظ ببيانات التعلّم فقط لتحسين التجربة."'::jsonb),
  ('policies.terms_url', 'policies', 'رابط شروط الاستخدام', null, '"/terms"'::jsonb),
  ('policies.privacy_url', 'policies', 'رابط سياسة الخصوصية', null, '"/privacy"'::jsonb),
  ('notifications.default_channel', 'notifications', 'قناة الإشعار الافتراضية', null, '"in_app"'::jsonb),
  ('notifications.quiet_hours', 'notifications', 'ساعات عدم الإزعاج', null, '"22:00-07:00"'::jsonb),
  ('services.api_status', 'services', 'حالة الاتصال بالخدمات', 'تُحدَّث من المراقبة', '"operational"'::jsonb),
  ('services.sms_provider', 'services', 'مزود الرسائل النصية', null, '"none"'::jsonb),
  ('backup.schedule', 'backup', 'جدول النسخ الاحتياطي', null, '"weekly"'::jsonb),
  ('backup.keep', 'backup', 'عدد النسخ المحفوظة', null, '10'::jsonb)
on conflict (key) do nothing;

insert into rafiq.feature_flags(key, label, description, enabled) values
  ('interactive_lessons', 'الدروس التفاعلية', 'يسمح بفتح تجربة الدرس التفاعلية', true),
  ('quick_quizzes', 'الاختبارات السريعة', null, true),
  ('parent_reports', 'تقارير أولياء الأمور', null, true),
  ('teacher_portal', 'منصة الأستاذ', null, true),
  ('offline_mode', 'العمل دون اتصال', 'استعمال النسخة المحفوظة عند انقطاع الشبكة', true),
  ('announcements', 'إعلانات الإدارة', 'عرض الإعلانات في منصات المستخدمين', true)
on conflict (key) do nothing;

insert into rafiq.locales(code, name, native_name, direction, enabled, is_default, completion) values
  ('ar', 'العربية', 'العربية', 'rtl', true, true, 100),
  ('fr', 'الفرنسية', 'Français', 'ltr', false, false, 0),
  ('en', 'الإنجليزية', 'English', 'ltr', false, false, 0)
on conflict (code) do nothing;

insert into rafiq.plans(key, name, price, currency, billing, features, active) values
  ('free', 'مجاني', 0, 'MAD', 'monthly', '["دروس أساسية","تقارير أسبوعية"]'::jsonb, true),
  ('family', 'عائلة', 49, 'MAD', 'monthly', '["كل الدروس","تقارير يومية","دعم أولوية"]'::jsonb, true)
on conflict (key) do nothing;

insert into rafiq.rewards_catalog(label, description, points, kind) values
  ('نجم الأسبوع', 'إتمام خمسة دروس في أسبوع', 50, 'badge'),
  ('سلسلة سبعة أيام', 'التعلّم سبعة أيام متتالية', 70, 'streak'),
  ('وسام الرياضيات', 'إنهاء وحدة كاملة بنجاح', 40, 'badge')
on conflict do nothing;

insert into rafiq.app_versions(version, platform, status, notes, features, released_at) values
  ('1.0.0', 'android', 'live', 'الإصدار الأول', '["الدروس","التقارير"]'::jsonb, now() - interval '60 days'),
  ('1.1.0', 'android', 'live', 'تجربة الدرس التفاعلية وإدارة المحتوى', '["تجربة تفاعلية","لوحة الإدارة"]'::jsonb, now() - interval '20 days'),
  ('1.2.0', 'android', 'draft', 'الإدارة العامة والمراقبة', '["إعدادات عامة","إحصائيات","أمان"]'::jsonb, null)
on conflict (version) do nothing;

insert into rafiq.changelog_entries(version_id, title, body, kind, is_public, published_at)
select v.id, 'تجربة تعلّم تفاعلية', 'الدروس أصبحت رحلة من الشرح إلى التقييم النهائي.', 'feature', true, v.released_at
from rafiq.app_versions v
where v.version = '1.1.0'
  and not exists (select 1 from rafiq.changelog_entries c where c.version_id = v.id);
