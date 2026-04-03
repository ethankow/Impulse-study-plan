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
3. **Daily Plan**: AI-generated task cards with Done/Too Hard actions; expandable step-by-step guidance per task; "New check-in" and "Log end-of-day mood" buttons regenerate the plan
4. **AI Coach**: Conversational chat powered by Claude with student-aware context
5. **Progress Dashboard**: Gradient motivational quotes banner, charts for mood patterns, task consistency, streak, habit rate, plus quote wall
6. **Habit Tracker**: Daily habit checklist with completion tracking
7. **Settings**: Edit education system, academic level, subjects (including custom), daily study hours, and manage deadlines with a calendar picker

## Data Models

- `users` — profile (name, level, subjects, goals, deadlines, dailyStudyHours)
- `mood_logs` — daily mood entries
- `tasks` — AI-generated micro-habit tasks per day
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
