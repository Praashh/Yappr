# Yappr

AI speaking coach that helps people practice speaking confidently in real-life scenarios. Users pick a situation (café abroad, job interview, hotel check-in, small talk, work meeting), record or converse out loud, and get fluency, grammar, clarity, and filler-word feedback with an improved phrasing suggestion.

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack) + TypeScript
- **API Layer:** tRPC v11 + TanStack Query
- **Database:** PostgreSQL + Prisma v7 (`@prisma/adapter-pg`, config in `prisma.config.ts`)
- **Styling:** Tailwind CSS v4 (`@import "tailwindcss"` + `@theme` in `src/styles/globals.css`)
- **Fonts:** `Figtree` (body) and `Anybody` (variable `wdth` axis 50–150, keep `>= 72%`) via `next/font/google`
- **Auth:** Clerk v7 (`@clerk/nextjs` v7.15+) — Google OAuth + email/password
- **Payments:** DodoPayments (`src/lib/payments/dodo.ts`, `/api/checkout`, `/api/webhooks/dodo`)
- **Package Manager:** `bun`

## Project Structure

```text
prisma/
├── schema.prisma              # User model (mapped to users)
└── migrations/                # Prisma migrations
src/
├── app/
│   ├── (auth)/                # Sign-in, sign-up, and SSO callback pages
│   ├── (protected)/practice/  # Practice page (requires auth)
│   ├── (public)/checkout/     # Checkout success page
│   ├── api/
│   │   ├── auth/sync/         # POST: syncs Clerk user to DB
│   │   ├── checkout/          # DodoPayments checkout
│   │   ├── trpc/[trpc]/       # tRPC fetch handler
│   │   └── webhooks/          # Clerk + Dodo webhook handlers
│   ├── layout.tsx             # Root layout (ClerkProvider + TRPCReactProvider + fonts)
│   └── page.tsx               # Landing page
├── components/
│   ├── landing/               # LandingPage (parallax, demo conversations, score stretch)
│   ├── practice/              # PracticeClient, MouthButton
│   └── ui/                    # GoogleOAuthButton
├── hooks/                     # use-live-timer, use-mic-recorder
├── lib/payments/              # DodoPayments client/helpers
├── server/
│   ├── api/
│   │   ├── context.ts         # tRPC context (db + clerkId)
│   │   ├── ensure-user.ts     # Auto-creates/upserts DB User from Clerk
│   │   ├── trpc.ts            # publicProcedure + protectedProcedure
│   │   └── root.ts            # App router
│   └── db.ts                  # Prisma client singleton
├── trpc/                      # Client & RSC tRPC setup
├── styles/globals.css         # Theme tokens, animations, reduced-motion rules
├── env.js                     # Env validation (@t3-oss/env-nextjs)
└── middleware.ts              # Clerk middleware (protects /practice, /results)
```

## Key Conventions

### Auth (Clerk v7)
- Uses the **signal-based API**: `useSignIn()` / `useSignUp()` return `{ signIn/signUp, errors, fetchStatus }` (not legacy `isLoaded`/`setActive`). Check `useClerk().loaded` and `clerk.status` before calling `.sso()`.
- OAuth: `signIn.sso` / `signUp.sso` with `redirectUrl: "/practice"` and `redirectCallbackUrl: "/sign-in/sso-callback"` or `"/sign-up/sso-callback"`.
- SSO callbacks use `<HandleSSOCallback />` and call `POST /api/auth/sync` before redirecting.
- `/api/webhooks/clerk` verifies Svix signatures and upserts/deletes `db.user`; `ensureUser()` in `src/server/api/ensure-user.ts` acts as a local/fallback sync.

### tRPC + Turbopack
- In `"use client"` files (such as `src/trpc/react.tsx`), always use top-level `import type { AppRouter } from "~/server/api/root"` — never inline `import { type AppRouter }` — so Turbopack does not bundle server modules into the client chunk.
- `publicProcedure` — open access.
- `protectedProcedure` — requires `ctx.clerkId` and loads/ensures `ctx.user` from PostgreSQL.
- Path alias: `~/` maps to `src/`.

### Design Tokens
- **Ink:** `#3B0A1E` | **Lip red:** `#D4220E` | **Pink:** `#FFB0CE` | **Blush:** `#FFEDF3` | **Butter:** `#FFD64A` | **Sky:** `#A5DAF2`
- Respect `prefers-reduced-motion: reduce` for all animations and parallax.

## Commands

```bash
./start-database.sh   # Start local Docker PostgreSQL container
bun dev               # Start dev server (Turbo)
bun run build         # Production build
bun run db:push       # Push Prisma schema to DB
bun run db:generate   # Create Prisma migrations
bun run db:studio     # Open Prisma Studio
bun run typecheck     # Run tsc --noEmit
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
