# Yappr

AI-powered speaking practice and live translation. Practice real-life conversations (ordering at a cafe, hotel check-in, small talk, work meetings) with an AI coach that scores your fluency, grammar, clarity, and filler words — or use the live translator to have a real conversation across languages.

## Tech Stack

- **Framework:** Next.js 16 (App Router) + TypeScript
- **API:** tRPC v11 + Tanstack Query
- **Database:** PostgreSQL + Prisma v7
- **Auth:** Clerk (Google OAuth + email/password)
- **Voice:** LiveKit (real-time audio), Groq Whisper (STT), Cartesia (TTS)
- **AI Scoring:** Groq (`llama-3.3-70b-versatile`)
- **Payments:** Stripe
- **Analytics:** PostHog (events + error tracking)
- **Styling:** Tailwind CSS v4

## Getting Started

```bash
# Install dependencies
bun install

# Push database schema
bun run db:push

# Start dev server
bun dev
```

Copy `.env.example` to `.env` and fill in the required values. All env vars are validated in `src/env.js`.

## Scripts

| Command             | Description             |
| ------------------- | ----------------------- |
| `bun dev`           | Start dev server        |
| `bun run build`     | Production build        |
| `bun run db:push`   | Push Prisma schema      |
| `bun run db:studio` | Open Prisma Studio      |
| `bun run typecheck` | Run `tsc --noEmit`      |
