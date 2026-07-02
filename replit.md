# Tutor Assistant

An AI-powered tutoring chat app that connects to "(Troy) Adaptive Tutor" — a personalized study assistant backed by a curated knowledge corpus on tutoring best practices. The tutor guides through Socratic questioning, hints, and corpus-sourced citations rather than giving away answers.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/tutor-assistant run dev` — run the frontend (port 20024)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required env/secret: `OPENAI_API_KEY` — user's own OpenAI API key (vector store lives in user's account)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite, TanStack Query, Wouter routing, Framer Motion, Tailwind CSS
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- AI: OpenAI Responses API (`client.responses.create()`), `gpt-4o-mini`, file_search tool
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/api-server/config.json` — assistant name, instructions, model, vector_store_id
- `artifacts/api-server/src/lib/openai.ts` — OpenAI client + config loader
- `artifacts/api-server/src/routes/chat/index.ts` — all chat routes (config, sessions, SSE messages, progress, file upload)
- `lib/db/src/schema/sessions.ts` — sessions table (question goals + progress tracking)
- `lib/db/src/schema/messages.ts` — messages table (role, content, citations jsonb)
- `lib/api-spec/openapi.yaml` — OpenAPI contract
- `artifacts/tutor-assistant/src/` — React frontend

## Architecture decisions

- Uses OpenAI **Responses API** (`client.responses.create()`), NOT the deprecated Assistants/Threads API
- `previous_response_id` chained per session for multi-turn memory — stored in `sessions.previous_response_id`
- SSE streaming for chat responses — frontend uses raw `fetch` + `ReadableStream`, not generated React Query hooks
- Vector store `vs_6a46997c8bd48191b0da1f696b14df83` is pre-existing and never rebuilt/re-uploaded
- File uploads go to OpenAI with `purpose="assistants"`, then attached via `attachments` in message input
- Achievement triggers only once (crossing the threshold), not on every subsequent response
- `config.json` loaded at runtime from `process.cwd()` so it works in both source and bundle contexts

## Product

- Chat with "(Troy) Adaptive Tutor" backed by a best-practices tutoring corpus
- Session question goal bar at top (set a target number of Q&A exchanges)
- Live progress counter that updates after each exchange
- Achievement animation + Web Audio API sound when goal is reached
- Clickable starter question chips on welcome screen
- File upload (PDF, txt, docx, md) — uploaded to OpenAI, searched alongside corpus
- Expandable citation references after each assistant response

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `config.json` path uses `process.cwd()` (not `__dirname`) because esbuild bundles `__dirname` as the `dist/` folder
- File upload multipart/form-data is handled with multer directly — not in the OpenAPI spec (removing `format: binary` avoids Node.js `File`/`Blob` type errors in generated Zod)
- SSE streaming endpoints can't use generated React Query hooks for the actual streaming call — use raw fetch
- `pnpm --filter @workspace/api-server run typecheck` must pass before restarting (catches TS errors that esbuild ignores)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
