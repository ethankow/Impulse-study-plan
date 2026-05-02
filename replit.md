# Impulse — Student Productivity Companion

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
6. **AI Coach**: Conversational chat powered by Claude with student-aware context; capability chips for Summarize, Mind Map, Diagram, Grade, Notes Summary, and Flashcard Generator
11. **Flashcard Generator** (in AI Coach): AI-generated Anki-style flashcards (basic, cloze, reversed types) from any topic or pasted notes; SM-2 spaced repetition algorithm with Fisher-Yates shuffle, daily new-card limit (20), streak tracking, leech detection (4+ lapses); quiz mode (multiple choice, short answer, true/false) with explanation feedback and weak-topic summary; all data persisted in localStorage
7. **Progress Dashboard**: Gradient motivational quotes banner, charts for mood patterns, task consistency, streak, habit rate, plus quote wall
8. **Habit Tracker**: Daily habit checklist with completion tracking
9. **Settings**: Edit education system, academic level, subjects (including custom), daily study hours, and manage deadlines with a calendar picker
10. **Study Plan Tweaking**: Drag-to-reorder tasks (dnd-kit), inline title/duration/subject edit, delete task, add manual task, "Tweaked" badge on header when manually edited; AI plan generation skips days with manual edits; 4 API endpoints (`PATCH /tasks/reorder`, `POST /tasks/manual`, `PATCH /tasks/:id`, `DELETE /tasks/:id`)

## Design System

- **Light/Dark toggle** — in sidebar; dark is default. 300ms ease on all color transitions.
- **Dark mode** (default): near-black `#0a0a0f` bg, dark cards `#111118`, `#1f1f2e` borders
- **Light mode**: cool white `#f8f8fc` bg, white cards, `#e2e2ee` borders
- **Primary accent**: electric teal `#00c9a7` — glows, active states, XP bar, teal chart fills; box-shadow `0 0 20px rgba(0,201,167,0.35)`
- **Secondary accent**: warm amber `#f5a623` — streak, achievements, XP fill
- **Typography**: Fraunces serif (h1/h2/h3, display numbers), Inter sans (body, labels)
- **Aurora blob**: animated radial gradient blob fixed behind every page — slowly drifts with blur 72px
- **XP bar shimmer**: continuous CSS shimmer sweep on the teal XP fill
- **Stat cards**: pulsing amber glow on streak card, teal glow on others
- **Achievement badges**: hexagonal SVG badges with teal/amber gradient fill, glow tooltips on hover
- **Active nav**: teal left border `2px`, subtle teal inset glow
- **`hover-lift`**: `translateY -2px` + deepened teal shadow on hover

## Data Models

- `users` — profile (name, level, subjects, goals, deadlines, dailyStudyHours, subjectChapters jsonb)
- `mood_logs` — daily mood entries
- `tasks` — AI-generated micro-habit tasks per day; `sortOrder` (int) + `manuallyEdited` (bool) columns support Feature 5 tweaking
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
