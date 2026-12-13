# Attendly — AI-Assisted College Attendance Tracker

Attendly is a responsive Progressive Web App (PWA) built with Next.js that helps college students track class attendance with minimal effort. Upload a photo or PDF of your weekly college timetable, review and approve the AI-extracted schedule, and receive automated Web Push notifications around the end of each class so you can log **Present**, **Absent**, or **Cancelled** in one tap.

---

## Key Features

- **AI Timetable Photo & PDF Extraction**: Upload a timetable image (`PNG`, `JPG`, `WEBP`) or `PDF`. Server-side Gemini AI extraction parses subjects, course codes, ISO weekdays, 24-hour times, rooms, faculty, and multi-unit lab blocks into a structured, editable review table with confidence flags.
- **Human-in-the-Loop Review & Manual Timetable Editor**: Review uncertain fields, add or delete classes, detect overlapping time slots, and manage your recurring weekly schedule manually or via AI import.
- **Automated End-of-Class Web Push Reminders**:
  - Uses a Service Worker (`public/sw.js`), Web Push API, and VAPID keys.
  - Supports notification action buttons (**Present**, **Absent**, **Cancelled**) directly from the notification on supported browsers, or deep-links straight to the class occurrence as a fallback.
  - Configurable reminder timing: 5 minutes before class ends, at class end, 1 minute after, or 5 minutes after.
  - Backed by a durable `notification_outbox` table with lease-based claiming (`claim_due_notification_outbox`) and retry handling.
- **Unit-Accurate Attendance Calculations & Audit Trail**:
  - Calculates attendance percentage by attendance units:
    $$\text{Attendance \%} = \frac{\text{Present units}}{\text{Present units} + \text{Absent units}} \times 100$$
  - Excludes `Pending` and `Cancelled` classes from the denominator (displays `—` when counted units are `0`).
  - Records every attendance update and correction in `attendance_audit`.
- **Dashboard, Analytics & CSV Export**:
  - Action-first dashboard showing the current/next class countdown, **Attendance to update** fallback list for pending classes, today's schedule, and notification health status.
  - Subject-wise progress bars with 75% target projections (classes needed or safe skips).
  - One-click CSV export (`/api/attendance?format=csv`).
- **Dual-Mode Persistence (Local Prototype + Supabase Production)**:
  - Runs immediately out-of-the-box in **Local Prototype Mode** with persistent local JSON storage and auto-generated local VAPID keys.
  - Automatically switches to **Supabase** (Auth, PostgreSQL with Row Level Security, private Storage, and Edge Functions) when environment variables are configured.

---

## Technologies Used

| Layer | Technology | Purpose |
|---|---|---|
| **Framework** | Next.js 16 (App Router), React 19, TypeScript | Full-stack pages, SSR, API routes, responsive UI |
| **Styling & Icons** | Tailwind CSS v4, Lucide React | Design system, responsive layout, accessible icons |
| **AI Extraction** | Google Gemini API (`@google/genai`, `gemini-3.8-flash`) | Multimodal image/PDF timetable parsing with structured JSON schema |
| **Validation** | Zod | Strict runtime validation for API payloads and AI extraction output |
| **Backend & Database** | Supabase (PostgreSQL, Auth, Storage, Edge Functions, Cron) | User authentication, RLS-protected tables, private uploads, scheduled reminder dispatch |
| **Notifications** | Web Push API (`web-push`), Service Worker, VAPID, Web App Manifest | Phone/desktop push notifications with Present / Absent / Cancelled actions |
| **Testing & Quality** | Vitest, ESLint, TypeScript (`tsc`) | Unit tests for calculations, timezone/DST occurrence math, and Zod schemas |

---

## Project Structure

```text
attendly/
├── public/
│   ├── icons/icon.svg            # PWA app icon
│   ├── manifest.webmanifest      # Web App Manifest for Android/iOS Home Screen install
│   └── sw.js                     # Service Worker for push display & action buttons
├── src/
│   ├── app/
│   │   ├── (auth)/               # /login and /signup
│   │   ├── (app)/                # /dashboard, /timetable, /timetable/import, /attendance, /analytics, /settings/*
│   │   └── api/                  # Timetable extract/approve, attendance, analytics, push, profile, auth
│   ├── components/               # Reusable UI components (AppShell, ActionGroup, StatusBadge, etc.)
│   ├── features/
│   │   ├── attendance/           # Unit-based calculations & CSV export
│   │   ├── notifications/        # Outbox lease claiming & Web Push processor
│   │   ├── occurrences/          # Semester occurrence generator & overlap detection
│   │   └── timetable/            # Server-side Gemini AI extractor
│   ├── lib/
│   │   ├── auth/                 # Session verification (Supabase & Local Prototype)
│   │   ├── data/                 # Repository abstraction (SupabaseRepository & LocalJsonRepository)
│   │   ├── dates/                # IANA timezone & DST-safe conversion utilities
│   │   ├── push/                 # VAPID key loader & web-push sender
│   │   ├── supabase/             # Browser, SSR, and service-role Supabase clients
│   │   └── validation/           # Zod schemas
│   └── types/                    # Shared TypeScript interfaces
├── supabase/
│   ├── migrations/001_initial_schema.sql
│   └── functions/
│       ├── generate-occurrences/
│       └── send-web-reminders/
├── tests/unit/                   # Vitest unit tests
├── .env.example
└── vitest.config.ts
```

---

## Getting Started

### Option 1: Local Prototype Mode (No External Keys Required)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
   *(On Windows PowerShell if `npm.ps1` execution is restricted, use `npm.cmd run dev`.)*
3. Open `http://localhost:3000` and click **Open Interactive Prototype (Demo Student)**.
4. To test end-of-class notifications:
   - Go to **Notifications** (`/settings/notifications`)
   - Click **Enable notifications** and grant browser permission
   - Click **Send test notification** or **Schedule 5s demo class & notify**
5. To test AI extraction on your own timetable photo/PDF, add `GEMINI_API_KEY` to `.env.local` (or click **Load sample college timetable** in `/timetable/import`).

### Option 2: Production Setup (Supabase + Gemini + Vercel)

1. Copy `.env.example` to `.env.local` and configure:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` *(server-only)*
   - `GEMINI_API_KEY` *(server-only)*
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (generate via `npx web-push generate-vapid-keys`)
   - `CRON_SECRET`
2. Apply `supabase/migrations/001_initial_schema.sql` in your Supabase project to create all tables, Row Level Security policies, private `timetable-uploads` storage bucket, and the `claim_due_notification_outbox` RPC.
3. Deploy the Supabase Edge Functions (`generate-occurrences` and `send-web-reminders`) and configure Supabase Cron to call `send-web-reminders` every minute with `Authorization: Bearer <CRON_SECRET>`.
4. Deploy the Next.js application over HTTPS (e.g., Vercel).

---

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production Next.js bundle |
| `npm run start` | Start the production server |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit tests |

---

## Web Push Notes & Limitations

- Web Push requires **HTTPS** in production (`http://localhost` works for local development).
- On **iOS / iPadOS** (Safari 16.4+), Web Push requires adding Attendly to the Home Screen first and granting permission from the Home Screen app.
- Notification delivery depends on browser, OS, network, and battery/power-management settings. The Dashboard **Attendance to update** list provides an always-available fallback for any missed reminders.
