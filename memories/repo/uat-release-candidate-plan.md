# UAT y Release Candidate — Sprint 16

Fecha: 2026-06-04

## Objetivo

Cerrar la salida controlada a producción con un bug bash reproducible, dataset realista de UAT, dry-run de migraciones y evidencia de staging antes de promover el release candidate.

## Dataset UAT

1. Configurar una base no productiva y un owner explícito:
   - `DATABASE_URL=file:../db/uat.db`
   - `UAT_OWNER_EMAIL=uat@petlacalli.local`
2. Ejecutar `npm run uat:seed`.
3. Iniciar sesión con el email UAT y validar:
   - colección `UAT Release Candidate`,
   - espacio `UAT Canvas`,
   - recursos de tipos `article`, `repo` y `link`,
   - etiquetas `uat`, `release`, `offline`, `sync` y `code`.

## Bug bash funcional

- Dashboard/listas: buscar, filtrar por tipo, favoritos, read-later, archivado y colección.
- Detalle: editar título/notas/tags, abrir URL, borrar y cerrar panel con teclado.
- Flotante/sidepanel: capturar URL, mover a colección/espacio, etiquetar, archivar, resaltar y guardar secreto.
- PWA: instalar, abrir en standalone, validar fallback `/offline.html`, recargar con service worker y aceptar update.
- Sync: simular offline, crear recurso, volver online, ejecutar sync manual y confirmar cola vacía.
- Errores reales: abortar `/api/bookmarks`, forzar logout y confirmar mensajes visibles sin datos cruzados.

## Accesibilidad AA

- Navegar con teclado todo el flujo crítico: login, dashboard, quick-add, sidepanel, flotante y modales.
- Confirmar foco visible, `aria-label` en acciones icon-only, labels asociados a inputs y headings únicos por superficie.
- Validar contraste visual en estados success/warning/error y no depender solo de color.

## Dry-run de migración y respaldo

1. Crear backup del volumen/base de staging antes de aplicar migraciones.
2. Ejecutar `npm run release:rc:dry-run` con `DATABASE_URL` apuntando a staging o a una copia restaurada.
3. Adjuntar el JSON generado en `release-artifacts/` al issue/PR de release.
4. Ejecutar `npm run release:smoke` contra `PETLACALLI_BASE_URL` de staging; este smoke valida health, auth pública, headers y catálogo MCP `/api/mcp` y la acción `petlacalli.explain_available_actions`.
5. No promover si `prisma migrate status` reporta migraciones pendientes, divergentes o aplicadas manualmente.

## Gates de promoción

- CI verde: lint, typecheck, unit/sync, build y matriz e2e.
- Smoke staging verde con headers de seguridad y catálogo MCP de funciones.
- UAT firmado por owner funcional.
- Rollback probado o documentado con responsable y tiempo máximo de recuperación.
- Changelog y versión publicados junto con el tag del release candidate.
