# Pulse — Student Productivity Companion

## Overview

Pulse is an AI-powered student productivity and well-being app. It adapts to a student's emotional state, study habits, and academic goals to generate realistic daily plans and micro-habits.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/pulse)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: PostgreSQL + Drizzle ORM
- **AI**: Anthropic Claude (claude-sonnet-4-6) via Replit AI Integrations
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Charts**: Recharts
- **Animations**: Framer Motion

## App Features

1. **Onboarding**: Multi-step form with back navigation, captures name, level, subjects (with custom "other" subject input), goals, deadlines, study hours
2. **Mood Check-In**: Daily full-screen mood selection (5 options) with instant plan generation; supports forced re-check-in via `/?force=1`
3. **Daily Plan**: AI-generated task cards with Done/Too Hard actions; expandable step-by-step guidance per task; per-task countdown timer with arc progress ring (MM:SS, start/pause/reset); task durations scaled to dailyStudyHours; "New check-in" and "Log end-of-day mood" buttons regenerate the plan
4. **Calendar**: Full monthly calendar view with event creation/deletion; click any day to add study sessions, exams, homework, or reminders; upcoming deadlines panel; subject selector for events; profile deadlines surfaced in sidebar
5. **Subjects Overview**: Per-subject cards with task-completion progress bars, hours studied, and tasks-done stats; "Manage chapters" drawer per subject to mark struggling chapters; struggling chapters stored on profile and fed into AI plan generation
6. **AI Coach**: Conversational chat powered by Claude with student-aware context
7. **Progress Dashboard**: Gradient motivational quotes banner, charts for mood patterns, task consistency, streak, habit rate, plus quote wall
8. **Habit Tracker**: Daily habit checklist with completion tracking
9. **Settings**: Edit education system, academic level, subjects (including custom), daily study hours, and manage deadlines with a calendar picker

## Design System

- **Always dark** — background `#111110` (warm charcoal), no light mode
- **Typography**: Playfair Display serif for h1/h2/h3, Inter for body
- **Accent**: Dusty rose `#e8a598` (primary), sage green `hsl(156 18% 58%)` for completions
- **Cards**: Subtle background shifts, fine 1px dividers — no heavy borders
- **`editorial-label`**: Small-caps uppercase tracking-wide muted utility class for section labels
- **Mood cards**: Muted tinted backgrounds matching the editorial palette (no colorful gradients)

## Data Models

- `users` — profile (name, level, subjects, goals, deadlines, dailyStudyHours, subjectChapters jsonb)
- `mood_logs` — daily mood entries
- `tasks` — AI-generated micro-habit tasks per day
- `calendar_events` — user calendar entries (date, title, subject, type, color, startTime)
- `habits` + `habit_logs` — recurring habits and completion tracking
- `chat_messages` — AI coach conversation history

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned)
- `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` — Anthropic proxy base URL (auto-provisioned)
- `AI_INTEGRATIONS_ANTHROPIC_API_KEY` — Anthropic proxy API key (auto-provisioned)
- `SESSION_SECRET` — Session secret key
