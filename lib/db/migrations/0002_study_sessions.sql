-- Migration: create study_sessions table to store the per-day session window
-- once per (user, date) instead of duplicating it on every task row.
--
-- Idempotent: safe to re-run.

CREATE TABLE IF NOT EXISTS study_sessions (
  id            serial PRIMARY KEY,
  clerk_user_id text        NOT NULL,
  date          text        NOT NULL,
  session_start text,
  session_end   text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT study_sessions_user_date_unique UNIQUE (clerk_user_id, date)
);
