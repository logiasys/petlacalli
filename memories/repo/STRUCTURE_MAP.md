# STRUCTURE MAP

## Topología principal del repo

- `src/app`
  - App Router, vistas de producto y APIs.
- `src/components`
  - Superficies UI para dashboard, bookmarks/resources, canvas, vault, performance y shortcuts.
- `src/modules`
  - Núcleos modulares del dominio: `resources`, `settings`, `spaces`, `sync`.
- `src/lib`
  - Infraestructura interna: DB, sesión, observabilidad, secrets, shortcuts.
- `browser-extension`
  - Companion extension de Chrome.
- `tests/e2e`
  - Smoke y matriz productiva.
- `memories/repo`
  - Backlog, runbooks, ADRs y auditoría.

## Entry points visibles

- `src/app/page.tsx`
- `src/app/floating/page.tsx`
- `src/app/quick-add/page.tsx`
- `src/app/sidepanel/page.tsx`
- `src/app/extension/page.tsx`

## Zonas ambiguas o de riesgo

- `src/app/api/bookmarks/**`
  - Semántica mixta entre nombre legado y dominio actual.
- `src/lib/session-auth.ts`
  - Implementación funcional pero no enterprise.
- `next.config.ts`
  - Gate de build relajado.
- `README.md` histórico
  - Estaba desacoplado del producto hasta esta auditoría.

## Clasificación operativa

- Dominio núcleo: `resources`, `spaces`, `sync`, `settings`
- Integración/captura: `api/capture`, `api/metadata`, `api/import`, extension, sidepanel, floating
- Seguridad: `session-auth`, secret vault, ownership en APIs
- Release/QA: `.github/workflows/ci.yml`, `tests/e2e`, `runbook-qa`

---

Metadata:
- Confidence: high
- Verification status: static-analysis
- Last updated: 2026-06-03
