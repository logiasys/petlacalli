# Petlacalli

Petlacalli es un resource hub local-first para capturar, organizar y recuperar recursos de trabajo sin depender de tener el navegador abierto todo el tiempo. El dominio real del producto ya no es "bookmarks" planos: la entidad principal es `Resource`, con soporte para enlaces, videos, repositorios, notas, documentos, highlights, secretos y espacios de trabajo.

## Estado actual

Release candidate actualizado el 5 de junio de 2026.

- Base funcional amplia ya implementada: dashboard, espacios, canvas, command palette, PWA, captura rápida, sidepanel/extensión, almacenamiento local-first y sincronización inicial.
- Los Sprints 15/16 ya están implementados; la salida a producción depende de adjuntar CI verde, smoke staging, UAT firmado y rollback documentado.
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
- Catálogo MCP/JSON-RPC en `/api/mcp` para descubrir todas las funciones productivas de la app desde herramientas externas.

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
npm run mcp:catalog:check
npm run release:smoke
npm run release:rc:dry-run
npm run uat:seed
npm run test:all
npm run test:e2e
npm run test:e2e:matrix
npm run build
```

## Estado de release candidate

- La autenticación exige sesión explícita y puede verificar identidad con código de acceso hasheado (`AUTH_LOGIN_ACCESS_CODE_HASH`) además de allowlist por correo.
- La persistencia productiva tiene guardrail de release (`npm run db:release:check`), baseline de migraciones versionado y separación de artefactos `.db` locales.
- La sincronización local-first muestra estado visible, reintenta cola local y emite telemetría operativa.
- Staging cuenta con health check, smoke test (`npm run release:smoke`) y catálogo MCP (`/api/mcp`) para inspeccionar capacidades productivas.
- La promoción a producción requiere CI verde, `release:rc:dry-run` contra staging/copia restaurada, UAT firmado y rollback documentado.

## Catálogo MCP / funciones de app

`GET /api/mcp` expone un catálogo público y sin secretos con todas las funciones productivas relevantes: rutas API, superficies UI/PWA/extensión y comandos de release. El mismo endpoint acepta JSON-RPC mínimo compatible con MCP:

```bash
curl -s http://localhost:3001/api/mcp
curl -s http://localhost:3001/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
curl -s http://localhost:3001/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"petlacalli.list_app_functions","arguments":{"surface":"api"}}}'
curl -s http://localhost:3001/api/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"petlacalli.explain_available_actions","arguments":{"format":"markdown"}}}'
```

Las herramientas disponibles son `petlacalli.list_app_functions`, `petlacalli.describe_app_function` y `petlacalli.explain_available_actions`; devuelven metadata/guías operativas y no ejecutan operaciones destructivas.

## Documentación clave

- [Sprint backlog](memories/repo/sprint-backlog.md)
- [Production readiness plan](memories/repo/production-readiness-plan.md)
- [UAT y Release Candidate](memories/repo/uat-release-candidate-plan.md)
- [Project audit report](memories/repo/PROJECT_AUDIT_REPORT.md)
- [Runbook QA](memories/repo/runbook-qa.md)
- [ADR resource domain](memories/repo/ADR-001-resource-domain.md)

## Criterio de repo listo para release

El repo debe considerarse listo para release solo cuando:

- `npm run verify:core`, `npm run test:all` y `npm run test:e2e:matrix` pasen en CI y local.
- La autenticación deje de depender de guests implícitos y use código de acceso hasheado en producción.
- La sincronización local-first tenga estados visibles, reparación básica y telemetría operativa.
- Exista una estrategia de persistencia/migraciones productiva con `db:release:check` y `release:rc:dry-run` antes de deploy.
- Exista un entorno de staging con smoke test (`npm run release:smoke`), catálogo MCP (`/api/mcp`) y rollback documentado.

---

Metadata:
- Confidence: medium
- Verification status: rc-ready-with-ci-gates
- Last updated: 2026-06-05
