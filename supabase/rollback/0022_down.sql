-- Rafiq · rollback for 0022 (student sign-in by the parent's code alone).
--
-- Drops the five functions 0022 created. Nothing is deleted and no row changes:
-- every linked auth user, every standing code and every child row stays exactly
-- as it is, so the password and invite path (student_invite_*, student_reset_*)
-- keeps working after the rollback. Children provisioned by a code login keep
-- their auth user, which can still be reached through the parent reset flow.

drop function if exists rafiq.rotate_child_access_code(uuid);
drop function if exists rafiq.child_access_code(uuid);
drop function if exists rafiq.student_code_commit(uuid, uuid);
drop function if exists rafiq.student_code_claim(text);
drop function if exists rafiq.student_code_email(uuid);
