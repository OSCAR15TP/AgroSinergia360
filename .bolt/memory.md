# Project memory

## Product intent & audience

- Open-source progressive web application (PWA) for precision agriculture and circular economy tooling.
- Target users: coffee, rice, and livestock farmers.
- Offline-first architecture; designed to function without persistent connectivity.
- Includes "AgroIA": AI-powered photo analysis feature for coffee plant disease/pest detection; identifies roya, minador, antracnosis, ojo de gallo, broca, or indicates plant is healthy.

## Brand personality & voice

- Practical, field-oriented, instructional tone.
- Spanish used in user-facing interactions, including AI responses.
- Accessibility and clarity prioritized for non-technical farming audience.

## Visual design & UX direction

- Built with Vite + React.
- Includes a login/authentication screen gating app functionality.
- PWA-capable: installable, offline support expected.
- Vercel deployment; client-side environment variables use `VITE_` prefix.
- AgroIA results displayed as plain AI text in a guidance card ("tarjeta de orientación"); no confidence percentages or app-generated labels.
- Known non-blocking production bundle warning (~568 kB); acceptable for now but should be monitored.

## Decisions, constraints & rationale

- Backend/auth provider: Supabase (URL + anon key via `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
- Environment variables must be configured in Vercel Project Settings → Environment Variables, scoped to Production, followed by a redeploy.
- Local `.env` file exists as reference for required variables; do not commit secrets.
- AgroIA prompt instruction made specific: response starts with **"Posible causa:"** naming the pest/disease (or noting healthy plant), followed by observations and recommended actions.
- AI validates whether the uploaded photo is actually a coffee plant; if not, it says so rather than fabricating a diagnosis.
- Bundle size warning treated as non-critical; not blocking current deployment or login flow.

## Open questions & assumptions

- Assumed Supabase project is provisioned and schema/migrations are applied; status not yet confirmed.
- Offline persistence strategy (IndexedDB / local storage / service worker caching) not yet identified.
- Unknown whether multi-tenant or single-org Supabase setup is intended.
- Unknown which additional environment variables may be needed beyond Supabase pair.
- AI model/provider used by AgroIA not yet identified (e.g., API endpoint, model name).
- Whether AgroIA should eventually support rice and livestock photo analysis (currently coffee-focused).
- Bundle optimization (code-splitting, lazy loading) deferred but may be needed later.