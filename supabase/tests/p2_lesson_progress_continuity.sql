-- Rafiq · P2 regression: lesson-progress continuity across the identity change.
--
-- Runs after 0013 in run_local.sh, on top of the rows p2_continuity_seed.sql
-- wrote before the migration: raw device keys as the old build left them.
-- Covers the cases F1/F2 alone did not: the one-time quarantine, claiming a
-- device key at sign-in, keeping the claimed history, refusing a second
-- claimant, and merging two different results without contradicting itself.

\set ON_ERROR_STOP on

create or replace function p2_as(uid uuid) returns void
language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, false);
$$;

create or replace function p2_as_anon() returns void
language sql as $$
  select set_config('request.jwt.claims', '{"role":"anon"}', false);
$$;

create temp table p2_ids as
select
  (select id from rafiq.student_accounts where invite_code = 'p2codeAA') as student_a_id,
  (select auth_user_id from rafiq.student_accounts where invite_code = 'p2codeAA') as student_a_uid,
  (select id from rafiq.student_accounts where invite_code = 'p2codeBB') as student_b_id,
  (select auth_user_id from rafiq.student_accounts where invite_code = 'p2codeBB') as student_b_uid,
  (select id from rafiq.lessons where slug = 'p2-lesson-1') as lesson_1_id,
  (select id from rafiq.lessons where slug = 'p2-lesson-2') as lesson_2_id,
  (select id from rafiq.lessons where slug = 'p2-lesson-3') as lesson_3_id,
  (select id from rafiq.lessons where slug = 'p2-lesson-4') as lesson_4_id;

-- ---------------------------------------------------------------------------
-- 1. The data step: legacy raw keys are quarantined, student-keyed rows are
--    not touched, and nothing guessable is left at the top level.
-- ---------------------------------------------------------------------------
do $$
declare v_a text; v_lesson4 uuid; v_raw int;
begin
  select student_a_id::text, lesson_4_id into v_a, v_lesson4 from p2_ids;

  if exists (select 1 from rafiq.lesson_progress
             where student_key in ('legacy-dev-0001', 'legacy-dev-0002', 'legacy-dev-0003')) then
    raise exception 'quarantine: a raw legacy key survived the migration';
  end if;

  if (select count(*) from rafiq.lesson_progress
      where student_key like 'guest:legacy-dev-%') <> 3 then
    raise exception 'quarantine: expected 3 quarantined legacy rows';
  end if;

  if not exists (
    select 1 from rafiq.lesson_progress
    where student_key = v_a and lesson_id = v_lesson4 and score = 2
  ) then
    raise exception 'quarantine: a row already under a student account id was moved';
  end if;

  select count(*) into v_raw from rafiq.lesson_progress
  where student_key not like 'guest:%' and student_key not like 'user:%'
    and not exists (select 1 from rafiq.student_accounts s where s.id::text = student_key);
  if v_raw <> 0 then
    raise exception 'quarantine: % rows are still on a caller-chosen key', v_raw;
  end if;

  raise notice 'ok: legacy keys quarantined, student rows untouched';
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Claim at sign-in: the device key moves into the account, and the learner
--    reads the pre-link result through the key the device still holds.
-- ---------------------------------------------------------------------------
do $$
declare v_a text; v_lesson uuid; r record; v_claimed int;
begin
  select student_a_id::text, lesson_1_id into v_a, v_lesson from p2_ids;

  perform p2_as((select student_a_uid from p2_ids));
  v_claimed := rafiq.claim_progress('legacy-dev-0001');
  if v_claimed <> 1 then
    raise exception 'claim: expected 1 claimed row, got %', v_claimed;
  end if;

  -- the read maps any key to the account once a learner is signed in
  select * into r from rafiq.lesson_progress_for('legacy-dev-0001') where lesson_id = v_lesson;
  if not found or r.score <> 4 or r.max_score <> 10 or r.attempts <> 2 or r.stage <> 'questions' then
    raise exception 'claim: pre-link progress lost (score %, attempts %, stage %)',
      r.score, r.attempts, r.stage;
  end if;

  if not exists (
    select 1 from rafiq.progress_claims c
    where c.student_key = 'guest:legacy-dev-0001' and c.claimed_by::text = v_a
  ) then
    raise exception 'claim: the ledger did not record the claim';
  end if;

  raise notice 'ok: device progress claimed into the account';
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. First save after sign-in adds exactly one attempt, and adopts the new
--    result without losing the claimed history.
-- ---------------------------------------------------------------------------
do $$
declare v_a text; v_lesson uuid; r record; v_account bigint; v_guest bigint;
begin
  select student_a_id::text, lesson_1_id into v_a, v_lesson from p2_ids;
  perform p2_as((select student_a_uid from p2_ids));

  perform rafiq.save_lesson_progress(v_lesson, v_a, 6, 10, true);

  select * into r from rafiq.lesson_progress_for(v_a) where lesson_id = v_lesson;
  if not found or r.score <> 6 or r.max_score <> 10 or r.attempts <> 3 then
    raise exception 'save: expected 6/10 with attempts 3, got %/% attempts %',
      r.score, r.max_score, r.attempts;
  end if;

  select count(*) into v_account from rafiq.lesson_progress where student_key = v_a and lesson_id = v_lesson;
  select count(*) into v_guest from rafiq.lesson_progress where student_key = 'guest:legacy-dev-0001';
  if v_account <> 1 or v_guest <> 0 then
    raise exception 'save: rows split (account %, guest %)', v_account, v_guest;
  end if;

  raise notice 'ok: first save after sign-in keeps the claimed history';
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. Signing out and back in does not claim twice and does not move rows back.
-- ---------------------------------------------------------------------------
do $$
declare v_a text; v_lesson uuid; r record;
begin
  select student_a_id::text, lesson_1_id into v_a, v_lesson from p2_ids;
  perform p2_as_anon();
  if (select count(*) from rafiq.lesson_progress_for('legacy-dev-0001')) <> 0 then
    raise exception 'return: an anonymous device read the account rows';
  end if;

  perform p2_as((select student_a_uid from p2_ids));
  if rafiq.claim_progress('legacy-dev-0001') <> 0 then
    raise exception 'return: a second claim reported rows';
  end if;

  select * into r from rafiq.lesson_progress_for(v_a) where lesson_id = v_lesson;
  if r.attempts <> 3 or r.score <> 6 then
    raise exception 'return: history changed after a second sign-in (attempts %, score %)',
      r.attempts, r.score;
  end if;

  raise notice 'ok: returning to the account changes nothing';
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. A second learner cannot claim the same device key.
-- ---------------------------------------------------------------------------
do $$
declare v_b text; v_before int; v_after int;
begin
  select student_b_id::text into v_b from p2_ids;
  perform p2_as((select student_b_uid from p2_ids));

  if rafiq.claim_progress('legacy-dev-0001') <> 0 then
    raise exception 'second learner: the claim RPC reported rows';
  end if;

  select count(*) into v_before from rafiq.lesson_progress;
  begin
    perform rafiq.claim_progress_rows('legacy-dev-0001', v_b);
  exception when others then
    if sqlerrm not in ('progress_already_claimed', 'not_your_progress') then
      raise exception 'second learner: unexpected error %', sqlerrm;
    end if;
  end;
  select count(*) into v_after from rafiq.lesson_progress;

  if v_after <> v_before then
    raise exception 'second learner: rows moved (% -> %)', v_before, v_after;
  end if;
  if exists (select 1 from rafiq.lesson_progress where student_key = v_b) then
    raise exception 'second learner: he owns rows he never wrote';
  end if;

  raise notice 'ok: second learner cannot claim the key';
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Merge: account 9/10 vs device 5/5. One coherent record, summed attempts,
--    and score never above max_score (the old greatest(score) + new max_score
--    produced 9/5).
-- ---------------------------------------------------------------------------
do $$
declare v_a text; v_lesson uuid; r record;
begin
  select student_a_id::text, lesson_2_id into v_a, v_lesson from p2_ids;
  perform p2_as((select student_a_uid from p2_ids));

  perform rafiq.save_lesson_progress(v_lesson, v_a, 9, 10, true);
  if rafiq.claim_progress('legacy-dev-0002') <> 1 then
    raise exception 'merge: the device row was not claimed';
  end if;

  select * into r from rafiq.lesson_progress_for(v_a) where lesson_id = v_lesson;
  if r.score > r.max_score then
    raise exception 'merge: score % is above max_score %', r.score, r.max_score;
  end if;
  if r.score <> 5 or r.max_score <> 5 then
    raise exception 'merge: expected the better ratio 5/5, got %/%', r.score, r.max_score;
  end if;
  if r.attempts <> 2 then
    raise exception 'merge: attempts should be 1 + 1, got %', r.attempts;
  end if;
  raise notice 'ok: 9/10 + 5/5 stays coherent as 5/5 with attempts 2';
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Merge the other way round: account 4/10 vs device 9/10.
-- ---------------------------------------------------------------------------
do $$
declare v_a text; v_lesson uuid; r record;
begin
  select student_a_id::text, lesson_3_id into v_a, v_lesson from p2_ids;
  perform p2_as((select student_a_uid from p2_ids));

  perform rafiq.save_lesson_progress(v_lesson, v_a, 4, 10, true);
  if rafiq.claim_progress('legacy-dev-0003') <> 1 then
    raise exception 'merge 2: the device row was not claimed';
  end if;

  select * into r from rafiq.lesson_progress_for(v_a) where lesson_id = v_lesson;
  if r.score <> 9 or r.max_score <> 10 or r.attempts <> 3 then
    raise exception 'merge 2: expected 9/10 attempts 3, got %/% attempts %',
      r.score, r.max_score, r.attempts;
  end if;
  raise notice 'ok: 4/10 + 9/10 becomes 9/10 with attempts 3';
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. The server clamps a result: a client cannot report more than a full score.
-- ---------------------------------------------------------------------------
do $$
declare v_a text; v_lesson uuid; r record;
begin
  select student_a_id::text, lesson_4_id into v_a, v_lesson from p2_ids;
  perform p2_as((select student_a_uid from p2_ids));

  perform rafiq.save_lesson_progress(v_lesson, v_a, 15, 10, true);
  select * into r from rafiq.lesson_progress_for(v_a) where lesson_id = v_lesson;
  if r.score <> 10 or r.max_score <> 10 then
    raise exception 'clamp: stored %/% for an impossible 15/10', r.score, r.max_score;
  end if;
  raise notice 'ok: out-of-range score clamped to max_score';
end;
$$;

-- ---------------------------------------------------------------------------
-- 9. Guest isolation still holds after the claim work.
-- ---------------------------------------------------------------------------
do $$
declare v_a text;
begin
  select student_a_id::text into v_a from p2_ids;
  perform p2_as_anon();

  perform rafiq.save_lesson_progress((select lesson_1_id from p2_ids), 'p2-guest-key-1', 3, 10, false);
  if (select count(*) from rafiq.lesson_progress_for('p2-guest-key-1')) <> 1 then
    raise exception 'guest: the guest cannot read its own row';
  end if;
  if (select count(*) from rafiq.lesson_progress_for(v_a)) <> 0 then
    raise exception 'guest: an anonymous caller read a student account key';
  end if;

  raise notice 'ok: guest namespace isolated';
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. Permissions: the claim RPC is for learners, the internals for nobody.
-- ---------------------------------------------------------------------------
do $$
declare v_leak text;
begin
  if not has_function_privilege('authenticated', 'rafiq.claim_progress(text)', 'execute') then
    raise exception 'grants: a signed-in learner cannot call claim_progress';
  end if;
  if has_function_privilege('anon', 'rafiq.claim_progress(text)', 'execute') then
    raise exception 'grants: anon can call claim_progress';
  end if;

  select string_agg(p.oid::regprocedure::text, ', ') into v_leak
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'rafiq'
    and p.proname in ('claim_progress_rows', 'progress_key_for', 'progress_source_key',
                      'progress_ratio', 'progress_key_is_safe')
    and (has_function_privilege('anon', p.oid, 'execute')
      or has_function_privilege('authenticated', p.oid, 'execute'));
  if v_leak is not null then
    raise exception 'grants: internal helper(s) executable by clients: %', v_leak;
  end if;

  if has_table_privilege('anon', 'rafiq.progress_claims', 'select')
     or has_table_privilege('authenticated', 'rafiq.progress_claims', 'select') then
    raise exception 'grants: the claim ledger is readable by clients';
  end if;

  raise notice 'ok: claim permissions';
end;
$$;

-- ---------------------------------------------------------------------------
-- 11. Whole-table invariants.
-- ---------------------------------------------------------------------------
do $$
declare v_bad int; v_raw int;
begin
  select count(*) into v_bad from rafiq.lesson_progress
  where score > max_score or score < 0 or max_score < 0;
  if v_bad <> 0 then
    raise exception 'invariant: % rows have an impossible score', v_bad;
  end if;

  select count(*) into v_raw from rafiq.lesson_progress
  where student_key not like 'guest:%' and student_key not like 'user:%'
    and not exists (select 1 from rafiq.student_accounts s where s.id::text = student_key);
  if v_raw <> 0 then
    raise exception 'invariant: % rows on a caller-chosen key', v_raw;
  end if;

  raise notice 'ok: table invariants';
end;
$$;
