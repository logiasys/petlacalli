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

## Sprint 12 [status: pending]

- [ ] Auth real y modelo de identidad profesional, reemplazando guest implícito (13 pts)
- [ ] Hardening de sesiones, secretos obligatorios, logout/invalidation y rate limiting básico (8 pts)
- [ ] Cierre de ownership y permisos en rutas restantes, incluyendo estados dev-only (`seed`) y exportaciones sensibles (8 pts)
- [ ] Estrategia formal de persistencia productiva: migrations, Prisma generate reproducible y separación de artefactos `.db` locales (13 pts)
- [ ] Eliminar `ignoreBuildErrors` y cerrar issues de TypeScript hasta convertir `typecheck/build` en compuerta dura (5 pts)
Points: 0/47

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
- Puntos restantes: 208
- Camino más corto realista a prod: 4 sprints completos + 1 sprint corto de release candidate

## Riesgos principales

- La autenticación improvisada hoy es incompatible con una salida enterprise.
- Sin toolchain instalada localmente no existe evidencia fuerte de que el árbol actual compile.
- La deuda de nombres legados (`bookmarks`) seguirá generando fricción hasta completar la transición semántica.

---

Metadata:
- Confidence: medium
- Verification status: static-analysis
- Last updated: 2026-06-03
