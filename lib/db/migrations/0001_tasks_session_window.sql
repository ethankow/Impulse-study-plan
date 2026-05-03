-- Migration: add session_start / session_end columns to tasks for the
-- per-day study session window picked at check-in.
--
-- Idempotent: safe to re-run. Already applied to the development database
-- via direct SQL on 2026-05-03.

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS session_start text;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS session_end   text;
