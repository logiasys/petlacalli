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

## Sprint 12 [status: in-progress]

- [ ] Auth real y modelo de identidad profesional, reemplazando guest implícito (13 pts)
- [x] Hardening de sesiones, secretos obligatorios, logout/invalidation y rate limiting básico (8 pts)
- [x] Cierre de ownership y permisos en rutas restantes, incluyendo estados dev-only (`seed`) y exportaciones sensibles (8 pts)
- [ ] Estrategia formal de persistencia productiva: migrations, Prisma generate reproducible y separación de artefactos `.db` locales (13 pts)
- [x] Eliminar `ignoreBuildErrors` y cerrar issues de TypeScript hasta convertir `typecheck/build` en compuerta dura (5 pts)
Points: 21/47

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
- Sigue pendiente cerrar autenticación profesional de verdad: verificación real de identidad y persistencia productiva.

## Sprint 13 [status: pending]

- [ ] Hidratación inicial local-first entre storage local y servidor para `resources`, `settings`, `tags`, `collections` y `spaces` (13 pts)
- [ ] Estados visibles `offline`, `online`, `retrying`, `conflict` y `last sync` en UI principal/flotante/sidepanel (8 pts)
- [ ] Telemetría mínima de sync, cola, retry y errores reparables (8 pts)
- [ ] Backup/restore/import con dry-run y rollback para recursos, secretos y metadatos (8 pts)
- [ ] Contract tests de sincronización y corrupción de cola/local cache (5 pts)
Points: 0/42

## Sprint 14 [status: pending]

- [ ] README/env/setup docs y onboarding técnico alineados al producto real (5 pts)
- [ ] CI/local parity con versiones pinneadas de Node/Bun/Prisma/Playwright (8 pts)
- [ ] Entorno de staging con smoke deploy y checklist automatizable de release (13 pts)
- [ ] Revisión de seguridad: CSP, headers, dependencia crítica, exposición de secretos, cookies y surface de extensión (8 pts)
- [ ] Monitoreo, health checks, métricas operativas y alertas básicas (8 pts)
- [ ] Ensayo de rollback y restore operativo (3 pts)
Points: 0/45

## Sprint 15 [status: pending]

- [ ] Pulido funcional de vistas por tipo de recurso y responsive QA en dashboard/detalle/listas (8 pts)
- [ ] Flujos rápidos en flotante/sidepanel/extensión para capturar, mover, etiquetar, archivar, resaltar y guardar secretos (8 pts)
- [ ] Auditoría completa de accesibilidad AA, teclado, foco, tooltips y labels (8 pts)
- [ ] Matriz PWA install/offline/update/caching en Win/Mac y navegadores Chromium con fallback documentado (8 pts)
- [ ] Matriz e2e productiva sobre superficies críticas y estados de error reales (13 pts)
Points: 0/45

## Sprint 16 [status: pending]

- [ ] UAT con dataset real y bug bash de estabilización (13 pts)
- [ ] Dry-run de migración y respaldo previo a release candidate (8 pts)
- [ ] Release candidate, changelog, versionado y publicación GitHub/staging final (8 pts)
Points: 0/29

## Resumen

- Sprints restantes: 5
- Puntos restantes: 187
- Camino más corto realista a prod: 4 sprints completos + 1 sprint corto de release candidate

## Riesgos principales

- La autenticación improvisada hoy es incompatible con una salida enterprise.
- El login sigue siendo por email conocido y todavía no verifica posesión de identidad.
- La persistencia sigue anclada a SQLite local y falta estrategia de migraciones/release de datos.
- La deuda de nombres legados (`bookmarks`) seguirá generando fricción hasta completar la transición semántica.

---

Metadata:
- Confidence: medium
- Verification status: static-analysis
- Last updated: 2026-06-04
