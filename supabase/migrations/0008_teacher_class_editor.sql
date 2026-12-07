-- Teacher-owned class management: list, create, edit and archive.
-- Every function resolves the teacher from the signed-in handle (email) and
-- only ever touches that teacher's own rows.

alter table rafiq.teacher_classes add column if not exists stage text;
alter table rafiq.teacher_classes add column if not exists subject text;
alter table rafiq.teacher_classes add column if not exists next_session text;
alter table rafiq.teacher_classes add column if not exists notes text;

create or replace function rafiq.teacher_id_for(p_handle text)
returns uuid
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select t.id
  from rafiq.teacher_accounts t
  where lower(t.email) = lower(trim(coalesce(p_handle, '')))
  limit 1;
$$;

revoke all on function rafiq.teacher_id_for(text) from public;

create or replace function rafiq.teacher_classes_for(p_handle text)
returns table (
  id uuid,
  name text,
  stage text,
  subject text,
  room text,
  students_count int,
  next_session text,
  notes text,
  status text,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = rafiq, public
as $$
declare
  tid uuid := rafiq.teacher_id_for(p_handle);
begin
  if tid is null then
    return;
  end if;
  return query
    select c.id, c.name, c.stage, c.subject, c.room, c.students_count,
           c.next_session, c.notes, c.status, c.updated_at
    from rafiq.teacher_classes c
    where c.teacher_id = tid
    order by (c.status = 'active') desc, c.created_at;
end;
$$;

revoke all on function rafiq.teacher_classes_for(text) from public;
grant execute on function rafiq.teacher_classes_for(text) to anon, authenticated;

create or replace function rafiq.save_teacher_class(
  p_handle text,
  p_id uuid,
  p_name text,
  p_stage text,
  p_subject text,
  p_room text,
  p_students_count int,
  p_next_session text,
  p_notes text,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  tid uuid := rafiq.teacher_id_for(p_handle);
  target uuid := p_id;
  row_out rafiq.teacher_classes;
begin
  if tid is null then
    raise exception 'teacher_not_found';
  end if;
  if length(trim(coalesce(p_name, ''))) < 2 then
    raise exception 'invalid_name';
  end if;
  if p_students_count is null or p_students_count < 0 or p_students_count > 500 then
    raise exception 'invalid_students_count';
  end if;
  if coalesce(p_status, 'active') not in ('active', 'archived') then
    raise exception 'invalid_status';
  end if;

  if target is null then
    insert into rafiq.teacher_classes
      (teacher_id, name, stage, subject, room, students_count, next_session, notes, status)
    values
      (tid, trim(p_name), nullif(trim(p_stage), ''), nullif(trim(p_subject), ''),
       nullif(trim(p_room), ''), p_students_count, nullif(trim(p_next_session), ''),
       nullif(trim(p_notes), ''), coalesce(p_status, 'active'))
    returning * into row_out;
  else
    update rafiq.teacher_classes as c
    set name = trim(p_name),
        stage = nullif(trim(p_stage), ''),
        subject = nullif(trim(p_subject), ''),
        room = nullif(trim(p_room), ''),
        students_count = p_students_count,
        next_session = nullif(trim(p_next_session), ''),
        notes = nullif(trim(p_notes), ''),
        status = coalesce(p_status, c.status),
        updated_at = now()
    where c.id = target and c.teacher_id = tid
    returning * into row_out;

    if row_out.id is null then
      raise exception 'class_not_found';
    end if;
  end if;

  return jsonb_build_object(
    'id', row_out.id, 'name', row_out.name, 'stage', row_out.stage,
    'subject', row_out.subject, 'room', row_out.room,
    'students_count', row_out.students_count,
    'next_session', row_out.next_session, 'notes', row_out.notes,
    'status', row_out.status, 'updated_at', row_out.updated_at
  );
end;
$$;

revoke all on function rafiq.save_teacher_class(text, uuid, text, text, text, text, int, text, text, text) from public;
grant execute on function rafiq.save_teacher_class(text, uuid, text, text, text, text, int, text, text, text) to anon, authenticated;

-- Removes a section with no history; keeps the history by archiving otherwise.
create or replace function rafiq.delete_teacher_class(p_handle text, p_id uuid)
returns text
language plpgsql
security definer
set search_path = rafiq, public
as $$
declare
  tid uuid := rafiq.teacher_id_for(p_handle);
  has_history boolean;
begin
  if tid is null then
    raise exception 'teacher_not_found';
  end if;
  if not exists (select 1 from rafiq.teacher_classes c where c.id = p_id and c.teacher_id = tid) then
    raise exception 'class_not_found';
  end if;

  select exists (select 1 from rafiq.class_attendance where class_id = p_id)
      or exists (select 1 from rafiq.teacher_assessments where class_id = p_id)
      or exists (select 1 from rafiq.teacher_reports where class_id = p_id)
    into has_history;

  if has_history then
    update rafiq.teacher_classes
    set status = 'archived', updated_at = now()
    where id = p_id;
    return 'archived';
  end if;

  delete from rafiq.teacher_classes where id = p_id;
  return 'deleted';
end;
$$;

revoke all on function rafiq.delete_teacher_class(text, uuid) from public;
grant execute on function rafiq.delete_teacher_class(text, uuid) to anon, authenticated;

-- Demo sections for the seeded teacher, matching the platform design.
do $$
declare
  t uuid;
  lvl uuid;
begin
  select id into t from rafiq.teacher_accounts where lower(email) = 'karim@rafiq.ma';
  if t is null then
    return;
  end if;

  update rafiq.teacher_classes
  set name = 'الثالث ابتدائي أ', stage = 'ابتدائي', subject = 'الرياضيات',
      room = 'قاعة 12', students_count = 24, next_session = 'اليوم 10:30',
      updated_at = now()
  where teacher_id = t and name = 'القسم 5 أ';

  if not exists (select 1 from rafiq.teacher_classes where teacher_id = t and name = 'الرابع ابتدائي ب') then
    insert into rafiq.teacher_classes
      (teacher_id, name, stage, subject, room, students_count, next_session, status)
    values (t, 'الرابع ابتدائي ب', 'ابتدائي', 'الرياضيات', 'قاعة 8', 22, 'غداً 08:30', 'active');
  end if;

  if not exists (select 1 from rafiq.teacher_classes where teacher_id = t and name = 'الأول إعدادي ج') then
    select id into lvl from rafiq.levels order by sort desc limit 1;
    insert into rafiq.teacher_classes
      (teacher_id, name, stage, subject, room, students_count, next_session, status, level_id)
    values (t, 'الأول إعدادي ج', 'إعدادي', 'الرياضيات', 'قاعة 3', 28, 'اليوم 14:00', 'active', lvl);
  end if;
end $$;
