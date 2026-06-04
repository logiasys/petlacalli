# Petlacalli

Petlacalli es un resource hub local-first para capturar, organizar y recuperar recursos de trabajo sin depender de tener el navegador abierto todo el tiempo. El dominio real del producto ya no es "bookmarks" planos: la entidad principal es `Resource`, con soporte para enlaces, videos, repositorios, notas, documentos, highlights, secretos y espacios de trabajo.

## Estado actual

Auditoría estática realizada el 3 de junio de 2026.

- Base funcional amplia ya implementada: dashboard, espacios, canvas, command palette, PWA, captura rápida, sidepanel/extensión, almacenamiento local-first y sincronización inicial.
- Hay deuda real de salida a producción: pulido UX/accessibility, matriz PWA final, UAT y release candidate.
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
npm run verify:core
npm run db:release:check
npm run release:smoke
npm run test:all
npm run test:e2e
npm run test:e2e:matrix
npm run build
```

## Bloqueadores actuales de producción

- La autenticación ya exige sesión explícita y puede verificar identidad con código de acceso hasheado (`AUTH_LOGIN_ACCESS_CODE_HASH`) además de allowlist por correo.
- La persistencia productiva ya tiene guardrail de release (`npm run db:release:check`) y ejemplo de entorno para separar artefactos `.db` locales; sigue pendiente crear migraciones formales antes del release candidate.
- La sincronización local-first ya muestra estado visible, reintenta cola local y emite telemetría operativa; Sprint 14 agrega health checks y smoke de staging para validarla operacionalmente.
- Los bundles vendorizados de skills se excluyen de `eslint` para que el gate mida solo código del producto.
- La documentación histórica del repo estaba desalineada con el producto real; el plan auditado de salida a prod vive en [memories/repo/production-readiness-plan.md](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/production-readiness-plan.md).

## Documentación clave

- [Sprint backlog](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/sprint-backlog.md)
- [Production readiness plan](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/production-readiness-plan.md)
- [Project audit report](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/PROJECT_AUDIT_REPORT.md)
- [Runbook QA](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/runbook-qa.md)
- [ADR resource domain](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/ADR-001-resource-domain.md)

## Criterio de repo listo para release

El repo debe considerarse listo para release solo cuando:

- `npm run verify:core`, `npm run test:all` y `npm run test:e2e:matrix` pasen en CI y local.
- La autenticación deje de depender de guests implícitos y use código de acceso hasheado en producción.
- La sincronización local-first tenga estados visibles, reparación básica y telemetría operativa.
- Exista una estrategia de persistencia/migraciones productiva con `db:release:check` antes de deploy.
- Exista un entorno de staging con smoke test (`npm run release:smoke`) y rollback documentado.

---

Metadata:
- Confidence: medium
- Verification status: ci-defined-static-checks
- Last updated: 2026-06-04
