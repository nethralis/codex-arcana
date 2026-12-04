# CONTINUE.md — Engineering Handoff & Next-Phase Blueprint

> Use this document to seamlessly resume development on **Codex Arcana** (`dnd-companion`) in a new conversation or second account without re-discovering architecture, conventions, or completed work.

---

## 1. Project Location & Runtime Environment

- **Project root:** `C:\Users\HYPE R Series\dnd-companion`
- **OS / Toolchain:** Windows · Node `v24.14.0` · npm `11.9.0` · Docker Desktop + Local Supabase CLI `v3.4.0`
- **Core Stack:**
  - **Next.js `16.4.6`** (App Router, Turbopack, React `19.3.0`, TypeScript `5`)
  - **Tailwind CSS `v4.3.3`** + **shadcn/ui (Radix primitives)** + **Framer Motion `14`** + **Lucide Icons**
  - **React Hook Form `7` + Zod `v4` (`@hookform/resolvers` v7)**
  - **Zustand `5`** (persisted client UI state: `locale`, `sidebarCollapsed`, modals/drawers)
  - **Supabase (`@supabase/supabase-js` + `@supabase/ssr`)** — PostgreSQL 17, Auth, Storage, RLS
  - **Vitest `5.1.2`** — Unit tests + Live PostgreSQL RLS integration tests

### Important Next.js 16 & Project Conventions (Do Not Break)
1. **Route Guard File:** Next.js 16 uses `src/proxy.ts` (`export async function proxy(request: NextRequest)`), NOT `middleware.ts`.
2. **`cacheComponents` is intentionally disabled** in `next.config.ts` because nearly all routes read per-user Supabase session cookies.
3. **Zero native HTML `<select>`:** Always use `src/components/ui/fantasy-select.tsx` (`<FantasySelect>`) for all dropdowns so every control matches the dark-fantasy obsidian/gold theme.
4. **Bilingual EN / ID i18n:** UI strings live in `src/lib/i18n/translations.ts` and are read via `useI18n()` (`src/lib/i18n/use-i18n.ts`), persisted in `src/stores/ui-store.ts`. Keep adding EN + ID keys for new modules.
5. **Deterministic Game Logic Isolation:** All dice, character, combat, and permission calculations MUST live in pure framework-free modules under `src/game/` with Vitest unit tests. Never delegate mechanical math or RNG to AI or client-forged DB writes.
6. **Color Palette Tokens (`src/app/globals.css`):**
   - Backgrounds: `#0D0F12` (`bg-abyss`), `#14171B` (`bg-obsidian`), `#1B1E23` (`bg-slate-deep`)
   - Surfaces: `#22262C` (`bg-surface`), `#292D34` (`bg-surface-elevated`)
   - Accents: `#C6A76B` (`text-gold` / `bg-gold`), `#8E7650` (`bronze`), `#3F7D5C` (`emerald-rpg`), `#9E3B3B` (`crimson-rpg`)
   - Typography: `Cinzel` (`font-display`), `Inter` (`font-sans`), `JetBrains Mono` (`font-mono`).

---

## 2. How to Start Local Services & Run Verification

```bash
# 1. Ensure Docker Desktop is running
cd "C:\Users\HYPE R Series\dnd-companion"

# 2. Start local Supabase (Postgres 17, Auth, Storage, Studio :54323, Mailpit :54324)
npx supabase start

# 3. Reset DB + apply all migrations + regenerate UTF-8 TS types + seed [DEMO] accounts
npx supabase db reset --yes
npm run db:types
npm run seed:dev

# 4. Run dev server (http://localhost:3000)
npm run dev

# 5. Full verification suite (ALWAYS run before completing a phase)
npm test          # Vitest unit tests + live PostgreSQL RLS integration tests
npm run typecheck # tsc --noEmit
npm run lint      # eslint
npm run build     # next build
```

---

## 3. Completed Phases (ALL PHASES 0–6 COMPLETE)

### Applied SQL Migrations (`supabase/migrations/`)
1. `20261201000100_foundation.sql` — `rulesets`, `content_sources`, `profiles`, `campaigns`, `campaign_members`, `characters` (core), `campaign_sessions`, `activity_log`, `dice_rolls` (server-only insert), storage buckets (`avatars`, `portraits`, `campaign-covers`), RPCs (`join_campaign`, `regenerate_invite_code`, `set_member_role`), sole-DM guard trigger, and RLS policies.
2. `20261201000200_reference_data.sql` — `dnd5e-2024` (SRD 5.2), `dnd5e-2014` (SRD 5.1), and `homebrew` content source attribution metadata.
3. `20261201000300_character_system.sql` — Compendium tables (`species`, `classes`, `subclasses`, `backgrounds`, `spells`, `items`), expanded `characters` columns, `character_abilities`, `character_skills`, `character_features`, `character_inventory`, `character_spells`, `user_favorite_spells`, and strictly owner-only `character_private_notes`.
4. `20261201000400_srd_character_compendium.sql` — Legal SRD 5.2 CC-BY-4.0 seed: 9 species, 12 classes, 12 subclasses, 6 backgrounds, 32 equipment/magic items, 42 spells (Cantrip–Level 5).
5. `20261201000500_campaign_system_and_appearance.sql` — `characters.appearance_config` JSONB, rich `campaign_sessions` columns (`events`, `decisions`, `npcs_met`, `loot`, `quest_progress`, `location_summary`), strictly DM-only `session_dm_notes`, `campaign_notes` (`is_dm_only` RLS), and `campaign_timeline_events` (`is_dm_only` RLS).
6. `20261201000600_combat_and_monsters.sql` — `monsters` (24 seeded SRD 5.2 monsters CR 1/8–21 + custom user monsters), `encounters`, `encounter_combatants` with DM-only prep & hidden-combatant RLS policies.
7. `20261201000700_dm_workspace_and_homebrew.sql` — Hierarchical `locations` (with normalized 0..100 atlas pin coordinates), `factions`, `npcs` + strictly isolated DM-only `npc_dm_secrets`, `quests` + `quest_objectives`, and isolated `homebrew_content` (`source_id = 'homebrew'` + `private`/`campaign`/`shared` RLS).
8. `20261201000800_phase6_realtime_and_maps.sql` — `campaigns.world_map_path`, `world-maps` Storage bucket (10 MB limit, owner-scoped RLS), and `supabase_realtime` publication enabled for `encounters`, `encounter_combatants`, and `dice_rolls`.

### Completed Features & Routes
- **Auth & Proxy:** `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`, `src/proxy.ts`.
- **App Shell & i18n:** `src/components/shell/app-shell.tsx` (collapsible desktop sidebar, mobile sheet, campaign switcher, `EN/ID` toggle, `Ctrl+K` command search, notifications, global Dice Drawer).
- **Dashboard (`/dashboard`):** Live PostgreSQL data, 5 working quick actions, active campaign card, party roster, character cards with `<CharacterAvatar>`, upcoming session, recent journal/activity, embedded animated dice roller.
- **Animated Dice Hall (`/dice`) + `src/game/dice/`:** CSPRNG parser/roller + SVG polyhedral dice (`d4`–`d100`) animating the exact number of dice rolled + **Supabase Realtime Live Sync** (`src/hooks/use-campaign-realtime.ts`).
- **Character System (`/characters`, `/characters/new`, `/characters/[id]`):**
  - Unified **Pixel-Art Portraits (`public/portraits/hd/`)** for all 9 races in **Male & Female** variants (including 4 Craftpix expressions for Elf/Tiefling/Halfling/Goliath/Gnome M/Orc F).
  - Clean 8-step Character Builder with Race & Gender Portrait selection in Step 2 and independent Class selection in Step 3.
  - Interactive Character Sheet with HP/Temp HP/Long Rest, Conditions, Death Saves, 1-click dice rolls, Inventory & Currency with auto-AC & Weapon Attacks, Spellbook & Slot Pips, and owner-only Private Notes.
- **Compendium, Spellbook & Monster Bestiary (`/compendium`, `/spells`, `/monsters`):** Multi-faceted spell & monster search/filtering (`FantasySelect`), statblock modal, custom monster creation, favorites, assign-to-character, SRD equipment catalog, rules reference.
- **Campaign System & Analytics (`/campaigns`, `/campaigns/[id]`, `/party`, `/journal`):** Full Campaign Hub, cover upload, invite code copy & regenerate, DM party stats, member role management (`dm`/`player`), character linking, Party vs DM-only Campaign Notes, Campaign Timeline, Rich Session Journal with DM-only `session_dm_notes`, and **Recharts Campaign Analytics** (`src/components/analytics/campaign-analytics.tsx`, `src/game/analytics/metrics.ts`).
- **Gameplay & Live Combat Tracker (`/combat`, `src/game/combat/engine.ts`):** Encounter Builder, persistent Initiative Order, Turn/Round advancement, Damage/Heal/Temp HP + automatic Concentration DC alerts, Conditions, Death Saves, DM ambush hide controls, and **Supabase Realtime Live Sync**.
- **World Gazetteer, Custom Map Pan/Zoom & Tool-Gated DM Assistant (`/world`):** Custom map image upload (`world-maps` Storage), interactive `100%`–`250%` Zoom & Pan Atlas with plotted Location pins, hierarchical Locations, Factions, NPC Directory with strictly DM-only `npc_dm_secrets`, Quest Board with Objectives, Instant DM Sparks, and **Tool-Gated DM Assistant** (`/api/dm-assistant`, `src/game/assistant/tools.ts`).
- **Homebrew Workshop (`/homebrew`):** Full custom authoring for Spells, Magic Items, Monsters, Subclasses, Classes, Species, Backgrounds, Feats, and House Rules — strictly isolated under `source_id = 'homebrew'` with Private / Campaign / Shared RLS visibility.

---

## 4. Production Deployment Notes
1. Push all 8 migrations in `supabase/migrations/` to a hosted Supabase project (`npx supabase db push`).
2. Configure `.env.local` / Vercel environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
3. Deploy the Next.js App Router app to Vercel (`npm run build` verified cleanly across all 24 routes including `/api/dm-assistant`).
