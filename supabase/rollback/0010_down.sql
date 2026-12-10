-- Rafiq · rollback for 0010_accounts_identity.sql — two paths, one file.
--
-- Part A is fail-closed recovery and safe on any project, production included: the new API is
-- taken away, the data stays, and no anonymous grant is ever restored. Use it on production.
-- Part B is the destructive staging revert. It refuses to run unless the operator opts in with
-- a session setting, so nobody reaches it by running "the rollback" out of habit.

-- ---------------------------------------------------------------------------
-- Part A · fail-closed recovery (safe on production, safe to run twice)
-- ---------------------------------------------------------------------------
-- Order matters: the gateway first, then the reader/action functions the new build calls.
-- Each name is checked before it is revoked, so a second run on an already-recovered project
-- is a no-op instead of an error.
do $$
declare
  v_fn text;
begin
  foreach v_fn in array array[
    'rafiq.student_invite_claim(text,text)',
    'rafiq.student_invite_commit(uuid,uuid)',
    'rafiq.student_invite_release(uuid)',
    'rafiq.student_reset_claim(text)',
    'rafiq.student_reset_commit(uuid)',
    'rafiq.student_reset_release(uuid)',
    'rafiq.rate_limit_hit(text,int,interval)'
  ] loop
    if to_regprocedure(v_fn) is not null then
      execute format('revoke all on function %s from service_role, authenticated, anon', v_fn);
      execute format('drop function %s', v_fn);
    end if;
  end loop;

  foreach v_fn in array array[
    'rafiq.my_account()',
    'rafiq.my_children()',
    'rafiq.my_notifications()',
    'rafiq.add_child(text,uuid)',
    'rafiq.issue_student_invite(uuid)',
    'rafiq.issue_student_reset(uuid)'
  ] loop
    if to_regprocedure(v_fn) is not null then
      execute format('revoke all on function %s from authenticated', v_fn);
      execute format('drop function %s', v_fn);
    end if;
  end loop;
end;
$$;

-- The trigger stays: on its own it is fail-closed (it refuses an e-mail that already has a
-- platform row instead of stranding the account), and dropping it would make new sign-ups
-- create auth users with no platform row at all.

-- Deliberately absent from both parts: any grant to anon on check_platform_account,
-- children_for_parent or notifications_for. Restoring those would reopen the audited hole.
-- Deliberately absent from Part A: dropping auth users, platform rows, columns or tables.

-- ---------------------------------------------------------------------------
-- Part B · destructive staging revert — opt in explicitly
--
-- Everything below runs inside one DO block on purpose: without the opt-in the block raises
-- and NOTHING is dropped, even when psql is left on its default "keep going after an error"
-- setting. DDL inside plpgsql needs EXECUTE, which is why every line is a string.
-- ---------------------------------------------------------------------------
do $$
begin
  if coalesce(current_setting('rafiq.allow_destructive_rollback', true), '') <> 'yes' then
    raise exception 'refusing part B: this drops tables and columns. Run "set rafiq.allow_destructive_rollback = ''yes'';" on the staging database first.';
  end if;

  execute 'drop trigger if exists on_auth_user_created on auth.users';

  execute 'drop function if exists rafiq.backfill_report()';
  execute 'drop function if exists rafiq.handle_new_user()';
  execute 'drop function if exists rafiq.require_parent()';
  execute 'drop function if exists rafiq.reserved_alias(text)';
  execute 'drop function if exists rafiq.valid_alias(text)';
  execute 'drop function if exists rafiq.normalize_alias(text)';
  execute 'drop function if exists rafiq.normalize_code(text)';
  execute 'drop function if exists rafiq.student_email(text)';
  execute 'drop function if exists rafiq.rate_limit_hit(text, int, interval)';
  execute 'drop function if exists rafiq.random_code(int)';
  execute 'drop function if exists rafiq.redeem_student_invite(text, text, text)';
  execute 'drop function if exists rafiq.redeem_student_reset(text, text)';
  execute 'drop function if exists rafiq.create_confirmed_email_user(text, text, jsonb)';
  execute 'drop function if exists rafiq.crypt_password(text)';
  execute 'drop function if exists rafiq.crypto_bytes(int)';
  execute 'drop function if exists rafiq.pgcrypto_schema()';

  execute 'drop table if exists rafiq.student_resets';
  execute 'drop table if exists rafiq.student_invites';
  execute 'drop table if exists rafiq.auth_rate_limits';
  execute 'drop table if exists rafiq.backfill_reports';

  execute 'alter table rafiq.student_accounts drop column if exists login_alias';
  execute 'alter table rafiq.student_accounts drop column if exists auth_user_id';
  execute 'alter table rafiq.parent_accounts drop column if exists auth_user_id';
  execute 'alter table rafiq.teacher_accounts drop column if exists auth_user_id';
end;
$$;
