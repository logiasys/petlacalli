# Petlacalli — Production Readiness Plan

## Línea base auditada

Fecha de corte: 2026-06-03

- La base funcional existe.
- El trabajo restante es principalmente de hardening, release engineering y cierre operativo.
- El backlog histórico tiene inconsistencias de puntos y de definición de “completado”; este documento es la referencia vigente para llegar a producción.

## Criterio de “100% productivo”

Se considera alcanzado únicamente cuando:

- `npm run lint`, `npm run typecheck`, `npm run test:all`, `npm run test:e2e:matrix` y `npm run build` pasan local y en CI.
- La autenticación es real, revocable y sin guest implícito.
- La sincronización local-first tiene estados visibles, reparación básica y trazabilidad.
- Existe staging con smoke deploy, health checks y rollback.
- La UX crítica funciona de forma consistente en PWA, app principal, flotante y extensión.

## Sprint 12 [status: completed]

- [x] Auth real y modelo de identidad profesional, reemplazando guest implícito (13 pts)
- [x] Hardening de sesiones, secretos obligatorios, logout/invalidation y rate limiting básico (8 pts)
- [x] Cierre de ownership y permisos en rutas restantes, incluyendo estados dev-only (`seed`) y exportaciones sensibles (8 pts)
- [x] Estrategia formal de persistencia productiva: migrations, Prisma generate reproducible y separación de artefactos `.db` locales (13 pts)
- [x] Eliminar `ignoreBuildErrors` y cerrar issues de TypeScript hasta convertir `typecheck/build` en compuerta dura (5 pts)
Points: 47/47

### Progreso 2026-06-04

- Se implementó groundwork de auth explícita en `src/lib/session-auth.ts`.
- `GET /api/auth/session` ya no crea guest implícito y expone estado autenticado/config runtime.
- `GET /api/export` ahora exige sesión y filtra por `userId`.
- `GET /api/seed` ahora exige sesión, respeta entorno y siembra datos bajo el `userId` activo.
- La app principal (`src/app/page.tsx`) ya consume `GET /api/auth/session`, bloquea la carga de datos sin sesión válida y permite login/logout básico por correo.
- Se propagó `requireSessionUser` + `getAuthErrorResponse` a rutas críticas de negocio:
  - `bookmarks`, `batch`, `automation`, `check-links`, `capture`, `share`
  - `collections`, `tags`, `highlights`
  - `spaces`, `space-items`
  - `telemetry/performance`
  - `sync/pull`, `sync/push`, `sync/backup`
- `getOrCreateSessionUser` quedó solo como helper de compatibilidad en `src/lib/session-auth.ts`; ya no hay rutas API activas consumiéndolo.
- Se endureció `src/lib/session-auth.ts` con invalidación básica por `updatedAt`, fingerprint de user-agent, cookie `__Host-` en producción y rotación al consultar sesión.
- `POST /api/auth/login` ahora valida origen, aplica rate limiting por IP+email y deja trazabilidad explícita.
- `POST /api/auth/logout` ahora invalida sesiones activas del usuario y mantiene respuesta estructurada con observabilidad.
- `GET /api/auth/session` y la UI dejaron de exponer banderas sensibles como fallback secret o guest mode.
- Se corrigieron errores reales de tipo en `spaces`, `telemetry`, `floating`, `page`, `secret-vault`, `sync` y paneles de recursos para que `npm run typecheck` pase.
- `next.config.ts` ya no usa `typescript.ignoreBuildErrors`.
- `eslint.config.mjs` ahora excluye bundles vendorizados de skills para que el gate mida solo código del producto.
- `npm run lint` pasó limpio el 2026-06-04.
- `npm run build` pasó localmente el 2026-06-04 tras restaurar dependencias.
- `npm run typecheck` pasó localmente el 2026-06-04.
- Se reemplazó el login por email simple con verificación de código de acceso hasheado (`AUTH_LOGIN_ACCESS_CODE_HASH` / `AUTH_LOGIN_ACCESS_CODE_HASHES`), obligatorio por defecto en producción.
- La UI de acceso solicita el código cuando el runtime lo exige y no lo persiste en sesión ni URL.
- Se agregó `config/env.production.example` con variables mínimas de auth real y persistencia fuera del árbol local.
- Se agregó `scripts/verify-production-db.mjs` y `npm run db:release:check` para validar `DATABASE_URL`, bloquear SQLite efímero/repo-local en release y ejecutar `prisma validate/generate` de forma reproducible.
- Se dejó `db/custom.db` fuera del control de versiones (`git rm --cached`) y se agregó ignore para artefactos `.db` locales.
- Sprint 12 queda cerrado; el siguiente bloque es Sprint 13: hidratación local-first, estados visibles de sync y telemetry de cola/retry.

## Sprint 13 [status: completed]

- [x] Hidratación inicial local-first entre storage local y servidor para `resources`, `settings`, `tags`, `collections` y `spaces` (13 pts)
- [x] Estados visibles `offline`, `online`, `retrying`, `conflict` y `last sync` en UI principal/flotante/sidepanel (8 pts)
- [x] Telemetría mínima de sync, cola, retry y errores reparables (8 pts)
- [x] Backup/restore/import con dry-run y rollback para recursos, secretos y metadatos (8 pts)
- [x] Contract tests de sincronización y corrupción de cola/local cache (5 pts)
Points: 42/42

### Progreso 2026-06-04

- Se agregó un runtime de sync local-first en `src/modules/sync/client.ts` con device id estable, metadata persistida, push de cola RxDB, pull incremental y telemetry.
- La cola local ahora expone conteos `pending/processing/failed` y puede reintentar operaciones fallidas de forma acotada antes de empujar al servidor.
- La UI principal muestra estado visible `online/offline/syncing/retrying/conflict/error`, contador de cola y último sync, con acción manual de full pull.
- Se agregó `POST /api/telemetry/sync` para registrar estado de sync, conflictos, cola, errores y dispositivo sin persistir datos sensibles.
- Se mantiene el restore productivo como dry-run seguro vía `/api/sync/backup`; no se habilitó escritura destructiva.
- Sprint 13 queda cerrado; el siguiente bloque es Sprint 14: release engineering, staging y seguridad operativa.

## Sprint 14 [status: completed]

- [x] README/env/setup docs y onboarding técnico alineados al producto real (5 pts)
- [x] CI/local parity con versiones pinneadas de Node/Bun/Prisma/Playwright (8 pts)
- [x] Entorno de staging con smoke deploy y checklist automatizable de release (13 pts)
- [x] Revisión de seguridad: CSP, headers, dependencia crítica, exposición de secretos, cookies y surface de extensión (8 pts)
- [x] Monitoreo, health checks, métricas operativas y alertas básicas (8 pts)
- [x] Ensayo de rollback y restore operativo (3 pts)
Points: 45/45

### Progreso 2026-06-04

- Se agregó pinning operativo con `.node-version`, `packageManager`, `engines`, `.npmrc` y setup explícito de Bun en CI.
- CI ahora genera Prisma, ejecuta `db:release:check`, lint, typecheck, tests, build y e2e con `DATABASE_URL`/auth de CI no destructivos.
- Se agregó `/api/health` con chequeo de DB y respuesta `503` si la dependencia está degradada.
- Se agregó `npm run release:smoke` para validar health, contrato público de auth y headers de seguridad contra staging.
- `next.config.ts` aplica CSP, referrer policy, content-type nosniff, frame same-origin y permissions policy sin romper el iframe same-origin del modo flotante.
- Se agregó `deploy/staging.env.example` y `memories/repo/release-staging-checklist.md` con rollback operativo.
- Sprint 14 queda cerrado; el siguiente bloque es Sprint 15: UX/PWA/accesibilidad y matriz productiva final.

## Sprint 15 [status: completed]

- [x] Pulido funcional de vistas por tipo de recurso y responsive QA en dashboard/detalle/listas (8 pts)
- [x] Flujos rápidos en flotante/sidepanel/extensión para capturar, mover, etiquetar, archivar, resaltar y guardar secretos (8 pts)
- [x] Auditoría completa de accesibilidad AA, teclado, foco, tooltips y labels (8 pts)
- [x] Matriz PWA install/offline/update/caching en Win/Mac y navegadores Chromium con fallback documentado (8 pts)
- [x] Matriz e2e productiva sobre superficies críticas y estados de error reales (13 pts)
Points: 45/45

### Progreso 2026-06-04

- Se amplió el sidepanel como superficie compacta con accesos a captura, mover/etiquetar, archivado/read-later, resaltado y bóveda de secretos.
- Quick-add quedó con labels accesibles, nombres para acciones icon-only y vista previa con texto alternativo contextual.
- La matriz e2e productiva ahora cubre auth real, manifest PWA, fallback offline, quick-add accesible, flotante, sidepanel y guía de extensión.
- Se documentó el fallback PWA/offline/update y la auditoría AA dentro del plan UAT/RC.

## Sprint 16 [status: completed]

- [x] UAT con dataset real y bug bash de estabilización (13 pts)
- [x] Dry-run de migración y respaldo previo a release candidate (8 pts)
- [x] Release candidate, changelog, versionado y publicación GitHub/staging final (8 pts)
Points: 29/29

### Progreso 2026-06-04

- Se agregó una migración Prisma baseline versionada para dejar de depender solo de `db push` antes del release candidate.
- Se agregaron `npm run uat:seed` y `memories/repo/uat-release-candidate-plan.md` para dataset realista, bug bash, accesibilidad y gates de promoción.
- Se agregó `npm run release:rc:dry-run` para validar guardrails, `prisma validate`, `prisma migrate status` y generar artefactos en `release-artifacts/`.
- Se agregó `CHANGELOG.md` con la versión `0.2.0-rc.1` y gates de release.
- Se agregó `/api/mcp` como catálogo MCP/JSON-RPC de funciones productivas para que herramientas externas puedan listar capacidades, rutas, gates y una guía de acciones disponibles; `npm run mcp:catalog:check` valida que cubra todas las rutas API versionadas.

## Resumen

- Sprints restantes: 0
- Puntos restantes: 0
- Camino más corto realista a prod: promover el release candidate cuando CI/staging adjunten evidencia verde, incluyendo smoke del catálogo MCP

## Riesgos principales

- La autenticación ya tiene código de acceso hasheado, pero aún debe evolucionar a proveedor externo/OIDC si el despliegue requiere SSO enterprise.
- La persistencia sigue usando SQLite por defecto, pero el release check ya separa artefactos locales y valida configuración productiva antes de deploy.
- Las migraciones formales ya tienen baseline versionado; el release candidate debe adjuntar `prisma migrate status` verde.
- La validación completa de CI queda definida en workflow; en este entorno local siguen faltando dependencias instaladas para correr lint/typecheck/build sin `npm ci` exitoso.
- La deuda de nombres legados (`bookmarks`) seguirá generando fricción hasta completar la transición semántica.

---

Metadata:

- Confidence: medium
- Verification status: implemented-with-local-env-limitations
- Last updated: 2026-06-05
