-- Rafiq · Super Admin part 2, follow-up: the parent app reads its own children
-- and the announcements addressed to parents, without touching admin tables.

create or replace function rafiq.children_for_parent(p_email text)
returns table (
  id uuid,
  full_name text,
  status text,
  invite_code text,
  points int,
  level_name text,
  linked_at timestamptz,
  last_active_at timestamptz
)
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select s.id, s.full_name, s.status, s.invite_code, s.points,
         l.name as level_name, s.linked_at, s.last_active_at
  from rafiq.student_accounts s
  join rafiq.parent_accounts p on p.id = s.parent_id
  left join rafiq.levels l on l.id = s.level_id
  where lower(p.email) = lower(trim(p_email))
  order by s.created_at;
$$;

revoke all on function rafiq.children_for_parent(text) from public;
grant execute on function rafiq.children_for_parent(text) to anon, authenticated;

create or replace function rafiq.notifications_for(p_role text)
returns table (id uuid, title text, body text, sent_at timestamptz)
language sql
stable
security definer
set search_path = rafiq, public
as $$
  select n.id, n.title, n.body, n.sent_at
  from rafiq.notifications n
  where n.status = 'sent'
    and (n.audience = 'all' or n.audience = p_role)
  order by n.sent_at desc
  limit 30;
$$;

revoke all on function rafiq.notifications_for(text) from public;
grant execute on function rafiq.notifications_for(text) to anon, authenticated;
