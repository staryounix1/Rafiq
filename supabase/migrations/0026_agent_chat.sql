-- ---------------------------------------------------------------------------
-- Rafiq · 0026 — AI curriculum agent conversations (chat log per admin).
-- The agent runs in supabase/functions/curriculum-agent; the admin screen
-- (app/admin/agent) records the exchange here. Super-admin only through RLS.
-- ---------------------------------------------------------------------------

create table if not exists rafiq.agent_conversations (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'محادثة جديدة',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists agent_conversations_admin_idx
  on rafiq.agent_conversations(admin_id, updated_at desc);

create table if not exists rafiq.agent_messages (
  id bigserial primary key,
  conversation_id uuid not null references rafiq.agent_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  actions jsonb not null default '[]'::jsonb,
  model text,
  created_at timestamptz not null default now()
);

create index if not exists agent_messages_conversation_idx
  on rafiq.agent_messages(conversation_id, created_at);

alter table rafiq.agent_conversations enable row level security;
alter table rafiq.agent_messages enable row level security;

drop policy if exists agent_conversations_admin on rafiq.agent_conversations;
create policy agent_conversations_admin on rafiq.agent_conversations
  for all to authenticated
  using (rafiq.is_super_admin() and admin_id = auth.uid())
  with check (rafiq.is_super_admin() and admin_id = auth.uid());

drop policy if exists agent_messages_admin on rafiq.agent_messages;
create policy agent_messages_admin on rafiq.agent_messages
  for all to authenticated
  using (
    rafiq.is_super_admin()
    and exists (
      select 1 from rafiq.agent_conversations c
      where c.id = conversation_id and c.admin_id = auth.uid()
    )
  )
  with check (
    rafiq.is_super_admin()
    and exists (
      select 1 from rafiq.agent_conversations c
      where c.id = conversation_id and c.admin_id = auth.uid()
    )
  );

grant select, insert, update, delete on rafiq.agent_conversations, rafiq.agent_messages to authenticated;
grant usage, select on sequence rafiq.agent_messages_id_seq to authenticated;
