# Impulse — Student Productivity Companion

## Overview

Impulse is an AI-powered student productivity and well-being app with full multi-user authentication. It adapts to a student's emotional state, study habits, and academic goals to generate realistic daily plans and micro-habits. Each user's data is fully isolated — no data crosses between accounts.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **Frontend**: React + Vite (artifacts/pulse)
- **API framework**: Express 5 (artifacts/api-server)
- **Database**: PostgreSQL + Drizzle ORM
- **Auth**: Clerk (Replit-managed, `@clerk/react` + `@clerk/express`)
- **AI**: Anthropic Claude (claude-sonnet-4-6) via Replit AI Integrations
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Charts**: Recharts
- **Animations**: Framer Motion

## Authentication Architecture

- **Provider**: Replit-managed Clerk (test keys in dev, live keys in production)
- **Frontend**: `ClerkProvider` wraps the full app; sign-in/sign-up at `/sign-in` and `/sign-up` with branded appearance
- **Routing**: Unauthenticated users see a landing page at `/`; authenticated users are redirected to `/home`
- **Server middleware**: `clerkMiddleware` + `requireAuth` middleware on every API route; `clerkProxyMiddleware` proxies Clerk's auth endpoints through the API server
- **Data isolation**: Every DB table has a `clerk_user_id text` column; all queries filter by the authenticated user's ID
- **Session**: Clerk session cookies are automatically sent with same-origin requests; no explicit token wiring needed for web

## App Features

1. **Landing Page**: Marketing page with feature grid; sign in / get started CTAs
2. **Onboarding**: Multi-step form with back navigation, captures name, level, subjects (with custom "other" subject input), goals, deadlines, study hours
3. **Mood Check-In** (`/home`): Daily full-screen mood selection (5 options) with instant plan generation; supports forced re-check-in via `/home?force=1`
4. **Daily Plan**: AI-generated task cards with Done/Too Hard actions; expandable step-by-step guidance per task; per-task countdown timer with arc progress ring (MM:SS, start/pause/reset); task durations scaled to dailyStudyHours; "New check-in" and "Log end-of-day mood" buttons regenerate the plan
5. **Calendar**: Full monthly calendar view with event creation/deletion; click any day to add study sessions, exams, homework, or reminders; upcoming deadlines panel; subject selector for events; profile deadlines surfaced in sidebar
6. **Subjects Overview**: Per-subject cards with task-completion progress bars, hours studied, and tasks-done stats; "Manage chapters" drawer per subject to mark struggling chapters; struggling chapters stored on profile and fed into AI plan generation
7. **AI Coach**: Conversational chat powered by Claude with student-aware context; capability chips for Summarize, Mind Map, Diagram, Grade, Notes Summary, and Flashcard Generator
8. **Flashcard Generator** (in AI Coach): AI-generated Anki-style flashcards with SM-2 spaced repetition; quiz mode with explanation feedback; all data in localStorage
9. **Progress Dashboard**: Gradient motivational quotes banner, charts for mood patterns, task consistency, streak, habit rate, plus quote wall
10. **Habit Tracker**: Daily habit checklist with completion tracking
11. **Settings**: Edit education system, academic level, subjects (including custom), daily study hours, and manage deadlines with a calendar picker
12. **Study Plan Tweaking**: Drag-to-reorder tasks (dnd-kit), inline title/duration/subject edit, delete task, add manual task, "Tweaked" badge on header when manually edited
13. **Sidebar**: User avatar pill, light/dark toggle, check-in shortcut, settings, sign-out button

## Design System

- **Light/Dark toggle** — in sidebar; dark is default. 300ms ease on all color transitions.
- **Dark mode** (default): near-black `#0a0a0f` bg, dark cards `#111118`, `#1f1f2e` borders
- **Light mode**: cool white `#f8f8fc` bg, white cards, `#e2e2ee` borders
- **Primary accent**: electric teal `#00c9a7` — glows, active states, XP bar, teal chart fills; box-shadow `0 0 20px rgba(0,201,167,0.35)`
- **Secondary accent**: warm amber `#f5a623` — streak, achievements, XP fill
- **Typography**: Fraunces serif (h1/h2/h3, display numbers), Inter sans (body, labels)
- **Aurora blob**: animated radial gradient blob fixed behind every page — slowly drifts with blur 72px
- **Active nav**: teal left border `2px`, subtle teal inset glow

## Data Models

All tables include `clerk_user_id text` for per-user isolation.

- `users` — profile (name, level, subjects, goals, deadlines, dailyStudyHours, subjectChapters jsonb, subjectMarks jsonb, subjectGoals jsonb, preferredModel)
- `mood_logs` — daily mood entries
- `tasks` — AI-generated micro-habit tasks per day; `sortOrder` (int) + `manuallyEdited` (bool) columns support tweaking
- `calendar_events` — user calendar entries (date, title, subject, type, color, startTime)
- `habits` + `habit_logs` — recurring habits and completion tracking
- `chat_messages` — AI coach conversation history

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only; use `push-force` for constraint changes)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## Environment Variables

- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned)
- `AI_INTEGRATIONS_ANTHROPIC_BASE_URL` — Anthropic proxy base URL (auto-provisioned)
- `AI_INTEGRATIONS_ANTHROPIC_API_KEY` — Anthropic proxy API key (auto-provisioned)
- `CLERK_SECRET_KEY` — Clerk server-side secret key (auto-provisioned by Replit)
- `CLERK_PUBLISHABLE_KEY` — Clerk publishable key (server-side env, auto-provisioned)
- `VITE_CLERK_PUBLISHABLE_KEY` — Clerk publishable key (client-side, auto-provisioned)
- `VITE_CLERK_PROXY_URL` — Clerk proxy path for production (auto-set on publish; empty in dev)
