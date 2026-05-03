-- Migration: backfill study_sessions from existing tasks.session_start / session_end
-- data so plans generated before the study_sessions table was introduced still show
-- the correct session window on the plan page.
--
-- Logic: for each (clerk_user_id, date) pair in tasks that has a non-null
-- session_start, insert one row into study_sessions. ON CONFLICT DO NOTHING
-- preserves any row that was already written by the new generate handler.
--
-- Idempotent: safe to re-run.

INSERT INTO study_sessions (clerk_user_id, date, session_start, session_end)
SELECT DISTINCT ON (clerk_user_id, date)
  clerk_user_id,
  date,
  session_start,
  session_end
FROM tasks
WHERE session_start IS NOT NULL
  AND clerk_user_id IS NOT NULL
ORDER BY clerk_user_id, date, created_at
ON CONFLICT (clerk_user_id, date) DO NOTHING;
