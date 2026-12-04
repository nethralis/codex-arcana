# Codex Arcana — D&D Companion Platform

A full-stack Dungeons & Dragons 5e tabletop companion built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui**, and **Supabase (PostgreSQL 17, Auth, Storage, Row Level Security)**.

Designed for live tabletop sessions with a dark-fantasy stone-and-manuscript interface, deterministic game mechanics isolated from UI/AI layers, and multi-edition SRD support (`dnd5e-2024` / SRD 5.2 and `dnd5e-2014` / SRD 5.1).

---

## Architecture Overview

```text
dnd-companion/
├── src/
│   ├── app/
│   │   ├── (auth)/          # Login, Register, Forgot Password, Reset Password + Server Actions
│   │   ├── (app)/           # Authenticated workspace (Dashboard, Campaigns, Characters, Party,
│   │   │                    # World, Combat, Compendium, Journal, Homebrew, Settings)
│   │   ├── auth/callback/   # PKCE & OTP verification callback handler
│   │   ├── globals.css      # Dark-fantasy design tokens (#0D0F12..#C6A76B) & typography
│   │   └── layout.tsx       # Root fonts (Cinzel, Inter, JetBrains Mono), providers, toaster
│   ├── components/
│   │   ├── campaigns/       # Global Create & Join Campaign modals
│   │   ├── dice/            # Interactive polyhedral Dice Roller + history
│   │   ├── shell/           # Collapsible Sidebar, Mobile Drawer, Topbar, Command Search
│   │   └── ui/              # shadcn/ui primitives
│   ├── game/                # Pure, framework-free game & mechanical engines
│   │   ├── dice/            # Tokenizer/parser, keep/drop, adv/dis, CSPRNG + seeded PRNG
│   │   ├── permissions/     # Deterministic DM / Player / Party authorization rules
│   │   ├── rules/           # Modifiers, proficiency scaling, XP progression
│   │   └── rulesets/        # Edition abstraction (D&D 5e 2024 SRD 5.2 & 2014 SRD 5.1)
│   ├── lib/
│   │   ├── data/            # Server-only Data Access Layer
│   │   ├── supabase/        # Browser, Server, and Server-Admin Supabase clients + RLS tests
│   │   └── validation/      # Zod v4 input validation schemas
│   ├── stores/              # Zustand client UI store (sidebar, dice drawer, command palette)
│   ├── types/               # Generated PostgreSQL types + convenience aliases
│   └── proxy.ts             # Next.js 16 Proxy for session refresh & protected route guards
├── supabase/
│   ├── config.jsonc         # Local Supabase stack configuration
│   ├── migrations/          # Normalized SQL schema, triggers, RPCs, storage buckets, RLS
│   └── seed.sql             # Local database reset hook
└── scripts/
    └── seed-dev.mjs         # Optional [DEMO]-labelled local development seed script
```

---

## Prerequisites

- **Node.js** 20.19+ or 22+ / 24+
- **npm** 10+
- **Docker Desktop** (for running the local Supabase PostgreSQL/Auth/Storage stack)

---

## Setup & Installation

1. **Install dependencies**

   ```bash
   cd dnd-companion
   npm install
   ```

2. **Start local Supabase (PostgreSQL 17, Auth, Storage, Studio, Mailpit)**

   Make sure Docker Desktop is running, then execute:

   ```bash
   npx supabase start
   ```

   This automatically applies all SQL migrations in `supabase/migrations/` and prints your local API URL, publishable (`anon`) key, and secret (`service_role`) key.

3. **Configure environment variables**

   Copy `.env.example` to `.env.local` and paste the keys output by `npx supabase status -o env`:

   ```bash
   cp .env.example .env.local
   ```

   | Variable | Scope | Purpose |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase API base URL (`http://127.0.0.1:54321` locally) |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Publishable/anon key — all queries enforce PostgreSQL RLS |
   | `SUPABASE_SERVICE_ROLE_KEY` | Server-only | Used strictly on the server after session checks to insert authoritative rows such as `dice_rolls` |
   | `NEXT_PUBLIC_SITE_URL` | Public | Canonical app URL for auth email callbacks (`http://localhost:3000`) |

---

## Database Migrations & Seed Data

- **Reset local database & re-run all migrations:**

  ```bash
  npx supabase db reset
  ```

- **Regenerate TypeScript database types after schema changes:**

  ```bash
  npm run db:types
  ```

- **Optional `[DEMO]` development accounts & sample campaign:**

  ```bash
  npm run seed:dev
  ```

  All seeded development entities are explicitly prefixed with `[DEMO]` to distinguish them from user-created records:
  - DM account: `demo.dm@codex-arcana.local` / `DemoPass123!`
  - Player account: `demo.player@codex-arcana.local` / `DemoPass123!`
  - Local email inbox (for testing password resets): `http://127.0.0.1:54324` (Mailpit)
  - Local Supabase Studio: `http://127.0.0.1:54323`

---

## Running Locally

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Testing & Verification

Run the full unit and live PostgreSQL Row Level Security test suite:

```bash
npm test
```

Run TypeScript and ESLint checks:

```bash
npm run typecheck
npm run lint
```

Verify a clean production build:

```bash
npm run build
```

---

## Deployment

1. Create a hosted **Supabase** project and push migrations:

   ```bash
   npx supabase link --project-ref <your-project-ref>
   npx supabase db push
   ```

2. Configure Authentication URLs in your Supabase Dashboard:
   - **Site URL**: `https://your-domain.example`
   - **Redirect URLs**: `https://your-domain.example/auth/callback`

3. Deploy the Next.js application (e.g., Vercel or Docker/Node server) with `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `NEXT_PUBLIC_SITE_URL` configured in environment secrets.

---

## Content Licensing

Official game mechanics and reference data target the **System Reference Document 5.2** and **System Reference Document 5.1** by Wizards of the Coast LLC under the **Creative Commons Attribution 4.0 International License (CC-BY-4.0)**. Full attribution notices are stored in `public.content_sources` and displayed in-app under **Settings** and **Compendium**. User-created homebrew content is isolated under the `homebrew` source identifier.
