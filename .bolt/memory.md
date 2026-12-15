# Project memory

## Product intent & audience

- Open-source PWA for precision agriculture and circular economy tooling; offline-first.
- Target users: coffee, rice, cacao, and livestock farmers; Spanish-speaking, non-technical audience.
- "AgroIA": AI photo analysis for coffee plant disease/pest detection (roya, broca, minador, mancha de hierro, ojo de gallo, antracnosis, moho de hilachas, problemas de raíz, no determinado). Cacao and rice have their own diagnosis flows.
- Modules include: harvests, lots, economy, carbon footprint ("huella de carbono"), events.

## Brand personality & voice

- Practical, field-oriented, instructional tone; Spanish in all user-facing interactions including AI responses.
- Avoid showing unfounded certainty (e.g., no fixed 100% confidence values).

## Visual design & UX direction

- Vite + React; PWA-capable; login screen gates app functionality.
- Vercel deployment; client-side env vars use `VITE_` prefix.
- AgroIA results shown as AI text in a guidance card ("tarjeta de orientación"); no confidence percentages or app-generated labels; full guidance text preserved in history.

## Decisions, constraints & rationale

- Backend/auth: Supabase (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`); env vars configured in Vercel Project Settings, followed by redeploy. Keep references to secure storage; never commit secrets.
- Data integrity priorities (current phase):
  - Cloud load must not overwrite local data when a collection is missing or not yet synced; cloud load/save failures must be surfaced, not hidden.
  - Deletes (coffee, rice, cacao, economy, carbon footprint, events) must propagate to the cloud; support pending offline deletions that sync later; warn if a deletion can't reach the cloud; deleting a cacao lot must handle dependent harvests/records.
- Coffee diagnosis unified with cacao/rice flow: multi-possibility AI responses must not collapse to the first matched word; store "no determinado" when uncertain (never default to "Planta sana"); remove fixed 100% confidence.
- Explicit non-goals for this phase: source guides, source tracking, auth on `agro-ai` edge function, Groq vision model configuration.
- Known non-blocking production bundle warning (~568 kB); monitored, code-splitting deferred.

## Open questions & assumptions

- Second-phase issues identified: `fuente_pendiente` sections still sent to AI as valid; local mode doesn't track per-section sources; chat reference links render as plain text; `agro-ai` function has no user session check or per-user consumption limit; Groq vision model availability depends on active account.
- Supabase shows independent warnings (store functions, leaked-password protection); not part of priority fixes.
- Supabase schema/migration status unconfirmed; tenant model (multi-tenant vs single-org) unknown.
- Offline persistence strategy not yet identified.
- Whether AgroIA will support rice/livestock photo analysis beyond coffee is undecided.
- Bundle optimization may be needed later.