# Yappr

AI speaking coach that helps people practice speaking confidently in real-life scenarios. Users pick a scenario (job interview, ordering at a café, hotel check-in, small talk, work meeting), the AI talks to them out loud, and they reply by voice. After each conversation, Yappr scores fluency, grammar, clarity, and filler words, then shows an improved version of what they said.

**Target users:** travellers, language learners, job seekers, professionals who want low-pressure speaking practice without a human tutor.

## Tech Stack

- **Framework:** Next.js 16 (App Router) + TypeScript
- **API Layer:** tRPC v11 + Tanstack Query
- **Database:** PostgreSQL + Prisma v7 (with `@prisma/adapter-pg`)
- **Styling:** Tailwind CSS v4 (PostCSS plugin, `@import "tailwindcss"` syntax)
- **Auth:** Clerk v7 (`@clerk/nextjs` v7.15+) — Google OAuth + email/password
- **AI Scoring:** Groq SDK (`llama-3.3-70b-versatile`)
- **Speech-to-Text:** Sarvam AI (`en-IN`)
- **Text-to-Speech:** Browser SpeechSynthesis API
- **Payments:** Stripe (test mode)
- **Share Cards:** html-to-image
- **Package Manager:** bun

## Project Structure

```
src/
├── app/
│   ├── (auth)/          # Sign-in, sign-up, SSO callbacks
│   ├── (protected)/     # Practice, results (require auth)
│   ├── (public)/        # Landing, pricing
│   ├── api/
│   │   ├── trpc/        # tRPC handler
│   │   ├── webhooks/    # Clerk + Stripe webhook handlers
│   │   ├── stt/         # Sarvam STT proxy
│   │   └── score/       # Groq scoring endpoint
│   └── layout.tsx       # Root layout (ClerkProvider + TRPCReactProvider)
├── components/
│   ├── practice/        # Interview flow components
│   ├── results/         # Score card, share button
│   ├── landing/         # Hero, how-it-works, etc.
│   └── ui/              # Reusable primitives (button, card, badge, progress)
├── hooks/               # use-audio-recorder, use-speech-synthesis, use-interview-flow
├── lib/                 # questions, scoring, access, payments
├── server/
│   ├── api/
│   │   ├── routers/     # tRPC routers (user, session, response)
│   │   ├── context.ts   # tRPC context (db + clerkId)
│   │   ├── trpc.ts      # Router + procedure definitions
│   │   └── root.ts      # App router
│   └── db.ts            # Prisma client singleton
├── trpc/                # Client-side tRPC setup
├── styles/globals.css
├── env.js               # Environment variable validation (t3-env)
└── middleware.ts         # Clerk middleware (protects /practice, /results)
```

## Key Patterns

### Auth (Clerk v7)
- Uses **new signal-based API**: `useSignIn()` returns `{ signIn, errors, fetchStatus }` (NOT the legacy `isLoaded`/`setActive`)
- OAuth: `signIn.sso({ strategy, redirectUrl, redirectCallbackUrl })` — `redirectUrl` = final destination, `redirectCallbackUrl` = SSO callback page
- Password: `signIn.password({ identifier, password })` then `signIn.finalize()`
- SSO callbacks use `<HandleSSOCallback>` (NOT legacy `AuthenticateWithRedirectCallback`)
- Webhook at `/api/webhooks/clerk` syncs users to DB via Svix signature verification

### tRPC
- `publicProcedure` — anyone
- `protectedProcedure` — requires auth, loads full DB user into `ctx.user`
- Path alias: `~/` maps to `src/`

### Prisma
- Run `bun run db:push` to sync schema to DB
- Run `bun run db:generate` to create migrations
- Prisma config is in `prisma.config.ts` (not default location)

### Styling
- Dark theme: `bg-stone-950` body, `text-stone-100`, orange primary (`#F97316`)
- Tailwind 4 syntax: `@import "tailwindcss"` + `@theme {}` block in globals.css
- Mobile-first (375px+)

## Commands

```bash
bun dev          # Start dev server (Turbo)
bun run build    # Production build
bun run db:push  # Push Prisma schema to DB
bun run db:studio # Open Prisma Studio
bun run typecheck # Run tsc --noEmit
```

## Environment Variables

All validated in `src/env.js`. See `.env.example` for the full list. Key ones:
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET`
- `GROQ_API_KEY`, `SARVAM_API_KEY`
- `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_WEEK_PASS_PRICE_ID`, `STRIPE_TOP_UP_PRICE_ID`
- `NEXT_PUBLIC_APP_URL`
- `DATABASE_URL`
