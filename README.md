# MotionIQ — Your AI Fitness Coach

Train with real-time AI form coaching. MotionIQ watches your workout through your
webcam (MediaPipe pose estimation, fully on-device), counts your reps, scores your
form, and coaches you like a pro — plus AI-generated workouts, nutrition targets,
progress analytics, and a dashboard for human coaches.

## Run it locally

```bash
npm install
npm run dev
```

Then open **http://localhost:8080** in Chrome (camera permission required for workouts).

No backend needed — all data persists to `localStorage`, and the AI coach runs
locally in `src/lib/aiCoach.ts`. The data layer (`src/lib/localData.ts`) mirrors
database-ready shapes so Supabase can be wired back in later.

## Stack

React 18 · Vite · TypeScript · Tailwind + shadcn/ui · Framer Motion ·
MediaPipe Tasks Vision (pose_landmarker_heavy) · Recharts

## App map

| Route | What it is |
|---|---|
| `/` | Landing page |
| `/onboarding` | Profile setup (goals, stats, equipment, AI vs human coach) |
| `/home` | Dashboard — readiness, streak, today's AI workout, calories |
| `/exercises` | Camera-tracked exercise library (10 exercises) |
| `/session/:id` | Live workout — pose tracking, rep counting, form coaching |
| `/summary` | Workout summary — score, calories, muscles, AI insight, recovery |
| `/progress` | Charts — form score, calories, body weight, muscle groups |
| `/nutrition` | Macro targets, meal plan, supplements, hydration |
| `/profile` | Fitness profile editor |
| `/coach` | Coach dashboard — clients, plans, notes, invites |

## Where the magic lives

- `src/pages/Session.tsx` — the computer-vision pipeline: MediaPipe pose landmarks,
  per-exercise joint-angle logic, rep state machines, form checks, canvas skeleton overlay
- `src/lib/exercises.ts` — exercise catalog (muscles, METs, camera checks)
- `src/lib/aiCoach.ts` — local AI coach: insights, recommendations, nutrition,
  today's-workout generator (drop-in swappable for LLM edge functions)
- `src/lib/localData.ts` — localStorage persistence layer (DB-shaped)
