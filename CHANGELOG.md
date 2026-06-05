# Changelog

## 0.2.0-rc.1 — 2026-06-04

### Added

- Baseline de migraciones Prisma versionadas para el release candidate.
- Scripts `release:rc:dry-run`, `uat:seed` y `mcp:catalog:check` para dry-run de migración, artefacto de promoción, dataset UAT y cobertura del catálogo de funciones.
- Matriz e2e productiva actualizada para auth real, PWA offline, quick-add accesible, flotante, sidepanel y extensión.
- Catálogo MCP/JSON-RPC en `/api/mcp` con las funciones `petlacalli.list_app_functions`, `petlacalli.describe_app_function` y `petlacalli.explain_available_actions` para descubrir capacidades productivas de la app.
- Plan operativo de UAT, bug bash, accesibilidad AA, respaldo y promoción controlada.

### Changed

- Sidepanel ampliado como superficie compacta para capturar, mover/etiquetar, archivar, resaltar y guardar secretos.
- Quick-add ahora expone labels y nombres accesibles para inputs y acciones icon-only.

### Release gates

- Requiere CI verde (`lint`, `typecheck`, `test:all`, `test:e2e:matrix`, `build`).
- Requiere `npm run release:rc:dry-run` y `npm run release:smoke` contra staging antes de promover.
