# Petlacalli

Petlacalli es un resource hub local-first para capturar, organizar y recuperar recursos de trabajo sin depender de tener el navegador abierto todo el tiempo. El dominio real del producto ya no es "bookmarks" planos: la entidad principal es `Resource`, con soporte para enlaces, videos, repositorios, notas, documentos, highlights, secretos y espacios de trabajo.

## Estado actual

Auditoría estática realizada el 3 de junio de 2026.

- Base funcional amplia ya implementada: dashboard, espacios, canvas, command palette, PWA, captura rápida, sidepanel/extensión, almacenamiento local-first y sincronización inicial.
- Hay deuda real de salida a producción: autenticación profesional, endurecimiento de sesiones, validación reproducible de `typecheck/build`, cierre de sync visible y documentación operativa.
- El puerto de desarrollo actual es `3001`.

## Capacidades visibles en el repo

- Captura y gestión de recursos con tipos enriquecidos.
- Colecciones, espacios, etiquetas e highlights.
- Command palette y shortcuts configurables.
- Vista principal, vista flotante, quick-add, sidepanel y popup de extensión.
- PWA instalable con `manifest`, `service worker` y fallback offline.
- Sincronización local-first con RxDB y endpoints de sync.
- Vault de secretos con flujos de restore/validación.
- Suites de pruebas unitarias, sync y e2e Playwright.

## Stack

- `Next.js 16` + App Router
- `React 19`
- `TypeScript`
- `Tailwind CSS 4`
- `Prisma`
- `RxDB` + `Dexie`
- `Vitest` + `Playwright`

## Estructura principal

```txt
src/app/                 App Router, vistas principales y APIs
src/components/          UI de producto
src/modules/             módulos de dominio (`resources`, `settings`, `spaces`, `sync`)
src/lib/                 utilidades, auth de sesión, observabilidad y vault
browser-extension/       companion extension
memories/repo/           backlog, ADRs, runbooks y auditoría
prisma/                  schema y base local de desarrollo
tests/e2e/               matriz e2e productiva
```

## Desarrollo local

```bash
npm install
npm run db:generate
npm run dev
```

Abrir [http://localhost:3001](http://localhost:3001).

## Scripts útiles

```bash
npm run dev
npm run lint
npm run typecheck
npm run test:all
npm run test:e2e
npm run test:e2e:matrix
npm run build
```

## Bloqueadores actuales de producción

- `src/lib/session-auth.ts` todavía usa sesión firmada casera con fallback secret de desarrollo y auto-creación de guest.
- `next.config.ts` mantiene `typescript.ignoreBuildErrors = true`.
- El entorno local actual no trae `node_modules`, por lo que la validación real de `lint`, `typecheck`, `prisma generate` y `build` no es reproducible desde este estado del workspace.
- La documentación histórica del repo estaba desalineada con el producto real; el plan auditado de salida a prod vive en [memories/repo/production-readiness-plan.md](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/production-readiness-plan.md).

## Documentación clave

- [Sprint backlog](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/sprint-backlog.md)
- [Production readiness plan](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/production-readiness-plan.md)
- [Project audit report](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/PROJECT_AUDIT_REPORT.md)
- [Runbook QA](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/runbook-qa.md)
- [ADR resource domain](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/ADR-001-resource-domain.md)

## Criterio de repo listo para release

El repo debe considerarse listo para release solo cuando:

- `npm run lint`, `npm run typecheck`, `npm run test:all`, `npm run test:e2e:matrix` y `npm run build` pasen en CI y local.
- La autenticación deje de depender de guests implícitos.
- La sincronización local-first tenga estados visibles, reparación básica y telemetría operativa.
- Exista un entorno de staging con smoke test y rollback.

---

Metadata:
- Confidence: medium
- Verification status: static-analysis
- Last updated: 2026-06-03
