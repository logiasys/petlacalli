# Petlacalli — Sprint Backlog

## Contexto
- Vision objetivo: convertir Petlacalli en un resource hub local-first, instalable como PWA, con espacios vivos, dashboard multimodal, shortcuts configurables, sincronizacion multi-dispositivo y calidad enterprise.
- Capacidad maxima por sprint: 50 pts
- Escala: 2 | 3 | 5 | 8 | 13 | 21

## Criterios globales de terminado
- Cada sprint cierra con `npm run lint` y build sin errores.
- Ninguna feature nueva entra sin validacion de contrato, estados de error y UX minima utilizable.
- No se inicia un sprint nuevo sin cierre tecnico del anterior.

## Sprints completados
- Sprint 0 (sesiones previas): base Next.js + Prisma + bookmarks CRUD + import/export + PWA inicial + espacios/canvas iniciales.

## Sprint 1 [status: completed]
- [x] Arquitectura base por modulos: `resources`, `spaces`, `shortcuts`, `sync`, `settings` con separacion UI/application/storage (13 pts)
- [x] Registry central de comandos y shortcuts cross-platform con soporte Win/Mac (8 pts)
- [x] Command Palette real con `cmdk` integrada a la app principal (8 pts)
- [x] Preferencias persistentes de shortcuts configurables por usuario/dispositivo (8 pts)
- [x] Corregir incoherencias actuales de PWA y quick actions (`manifest shortcuts`, `quick-add`, `metadata route`) (5 pts)
- [x] Baseline de calidad: errores tipados, normalizacion de fetchers, remover `any` criticos en rutas tocadas (3 pts)
Points: 45/45

## Sprint 2 [status: completed]
- [x] Modelo de dominio `Resource` para soportar link, video, repo, note, document, image, audio, tool (13 pts)
- [x] Migracion de schema y tipos desde `Bookmark` hacia `Resource` sin romper compatibilidad inicial (13 pts)
- [x] Refactor de vistas principales para consumir `Resource` como entidad canonica (8 pts)
- [x] Mejoras de detalle y metadatos por tipo de recurso (5 pts)
- [x] Estrategia de compatibilidad para import/export legado de bookmarks (5 pts)
- [x] ADR y documentacion del nuevo modelo de dominio (1 pt)
Points: 45/45

## Sprint 1 completado
- Base modular inicial para `resources`, `spaces`, `settings`, `sync` y `shortcuts`.
- Command palette y shortcuts configurables operativos.
- PWA y quick-add alineados con contratos reales.
- Build enterprise-safe sin fuentes remotas.

## Sprint 3 [status: in-progress]
- [x] Fundacion local-first con RxDB en cliente y almacenamiento canonico local (13 pts)
- [x] Repositorio local y capa de sincronizacion desacoplada del UI (8 pts)
- [x] Cola offline para creacion/edicion/borrado de recursos (8 pts)
- [ ] Sincronizacion inicial resource/settings/tags/collections/spaces desde storage local (8 pts)
- [ ] Estados offline/online/retrying visibles en UI (5 pts)
- [ ] Telemetria minima de sync local (3 pts)
Points: 29/45

## Sprint 4 [status: completed]
- [x] Protocolo de replicacion multi-device y estrategia de conflictos (13 pts)
- [x] Sync de recursos, tags, colecciones y settings con versionado (13 pts)
- [x] Sync de spaces y relaciones del canvas (8 pts)
- [x] Resolucion de conflictos visible para el usuario (5 pts)
- [x] Export/backup local y restore seguro (5 pts)
- [x] Suite de pruebas para flujos de sincronizacion (1 pt)
Points: 45/45

## Sprint 5 [status: completed]
- [x] Rediseño de `Spaces` como producto principal: canvas + dashboard estructurado (13 pts)
- [x] Dashboard multimodal con widgets/cards para recursos, notas, videos, repos, links y colecciones (13 pts)
- [x] Inbox / recientes / favoritos / pendientes como vistas operativas (8 pts)
- [x] Relaciones visuales y agrupaciones mejoradas en canvas (5 pts)
- [x] Quick capture unificado: extension, share target, quick-add, command palette (5 pts)
- [x] Mejora de navegacion y busqueda contextual por espacio (1 pt)
Points: 45/45

## Sprint 6 [status: completed]
- [x] Search avanzada y filtros facetados por tipo, espacio, tag, fuente y estado (8 pts)
- [x] Integraciones prioritarias: GitHub, YouTube, Notion/RSS/PDF import basico (13 pts)
- [x] Metadata enrichment y heuristicas por tipo de recurso (8 pts)
- [x] Vistas de recurso enriquecidas para repo/video/documento/nota (8 pts)
- [x] Automatizaciones iniciales: revisar links, detectar duplicados, sugerir clasificacion (5 pts)
- [x] Documentacion de integraciones y limites (3 pts)
Points: 45/45

## Sprint 7 [status: in-progress]
- [x] Sesion autenticada por cookie + ownership en APIs de recursos/captura/automatizaciones (8 pts)
- [x] Ownership extendido a colecciones y trazabilidad de sesion en rutas auth (5 pts)
- [ ] Seguridad y modelo de acceso profesional: auth real, sesiones, politicas basicas y ownership (13 pts)
- [x] Observabilidad: logs estructurados, metricas, error boundaries, tracing base (8 pts)
- [x] Testing enterprise: Vitest + RTL + Playwright para flujos criticos (13 pts)
  - Baseline Vitest + RTL operativo con suites unitarias activas.
  - Smoke e2e Playwright implementado y pipeline CI configurado para ejecucion automatizada.
- [x] Hardening de PWA: install, offline read, update flow, cache policy, rollback seguro (5 pts)
- [x] Performance budgets y profiling de vistas pesadas (`page`, `canvas`, `dashboard`) (5 pts)
- [x] Runbook tecnico de operacion y QA (1 pt)
Points: 45/45

## Sprint 8 [status: in-progress]
- [x] UX de iconos accionables con tooltip/aria-label en superficies criticas (8 pts)
- [x] Refactor de extension popup con tabs (`Captura`, `Avanzado`, `Config`) (13 pts)
- [x] Captura avanzada en extension: destino por `collectionId`/`spaceId`, `readLater`, marca de archivado pendiente (8 pts)
- [x] Shortcut de extension configurable con default no-`Ctrl+G` (`Alt+Shift+P`) (5 pts)
- [x] Side panel companion de Chrome (`chrome.sidePanel`) con ruta dedicada (8 pts)
- [x] Modo flotante web (Document PiP) y fallback robusto (3 pts)
Points: 45/45

## Sprint 9 [status: completed]
- [x] PWA instalable robusta: manifest coherente, iconos reales, fallback offline y cache policy segura (13 pts)
- [x] Sistema visual por tipo de recurso en cards (grid/list/compact) con badges y acentos consistentes (13 pts)
- [x] Ajuste de vistas/filtros: selector de vista con labels y breakdown rapido por tipo (8 pts)
- [x] Rebase visual claro tipo SaaS premium en dashboard/lista principal (8 pts)
- [x] Refinamiento de modal de captura y detalle para jerarquia enterprise (8 pts)
Points: 50/50

## Sprint 10 [status: completed]
- [x] Side panel + popup extension unificados con misma semantica de recurso y flujos rapidos de coleccion/espacio (13 pts)
- [x] Captura inteligente por clipboard en flotante con deteccion URL y sugerencia automatica de destino (13 pts)
- [x] Flujo de highlights desde seleccion/context menu en extension y web con trazabilidad de origen (8 pts)
- [x] Hardening de secretos: rotacion, export seguro y integracion opcional con keychain/credential manager por OS (8 pts)
- [x] QA visual + perf budget de vistas flotante/sidepanel/pwa install (8 pts)
Points: 50/50

## Sprint 11 [status: completed]
- [x] Seguridad de APIs restantes con ownership y observabilidad completa (`spaces`, `space-items`, `highlights`) (13 pts)
- [x] Restore/import seguro de secretos con validacion de formato y dry-run (8 pts)
- [x] Matriz QA productiva: e2e headed para captura extension/floating/pwa install y errores de red (13 pts)
- [x] Telemetria de rendimiento real en cliente (TTI/FCP soft budget) y alertas de degradacion (8 pts)
- [x] Runbook de release productivo y checklist de deployment/rollback (8 pts)
Points: 50/50

## Riesgos transversales
- El paso a `Resource` puede romper varias vistas si no se hace con capa de compatibilidad.
- RxDB y replicacion deben entrar despues de estabilizar contratos y modulo de dominio.
- No conviene seguir agregando features sobre `src/app/page.tsx` y `SpaceCanvasView.tsx` sin extraer modulos primero.
- Hay cambios locales no consolidados en el repo; antes de cerrar Sprint 1 hay que revisar compatibilidad con esos cambios.
- El build actual depende de Google Fonts (`Geist`, `Geist Mono`) y falla en entornos sin acceso saliente; para calidad enterprise conviene mover estas fuentes a self-hosted o cambiar la estrategia tipografica.
- El build ya corre sin Google Fonts remotas; la tipografia quedó en stack de sistema mientras se decide una estrategia self-hosted.

## Orden recomendado de ejecucion
1. Sprint 1: plataforma de comandos, arquitectura base y reparaciones criticas.
2. Sprint 2: rediseño de dominio.
3. Sprint 3-4: local-first y sync multi-device.
4. Sprint 5-6: experiencia producto y expansion funcional.
5. Sprint 7: hardening enterprise.
6. Sprint 9: rediseño UX/UI claro + consolidacion PWA instalable.

---

## Auditoria 2026-06-03

- La base funcional del producto es amplia y utilizable.
- El backlog historico contiene inconsistencias de puntos y de “done” respecto a produccion.
- A partir de esta fecha, la referencia autoritativa para salida a prod es [production-readiness-plan.md](/Users/jalg/Documents/projects/mictlanlabs/obsidian/petlacalli/memories/repo/production-readiness-plan.md).

### Bloqueadores verificados de produccion

- `src/lib/session-auth.ts` ya no deja guest implicito en rutas activas, pero el login sigue siendo solo por email y no verifica identidad.
- `next.config.ts` ya no ignora errores de TypeScript, pero sigue pendiente la estrategia productiva de persistencia/migraciones.
- `prisma/schema.prisma` sigue bajo `sqlite` como base actual.
- `npm run lint` sigue recogiendo warnings de artefactos vendorizados en `.claude/skills` y `.github/skills`.

### Sprints restantes auditados

- Sprint 12: identidad, ownership, build gates y persistencia productiva (47 pts)
- Sprint 13: cierre local-first y sync confiable (42 pts)
- Sprint 14: release engineering, staging y seguridad operativa (45 pts)
- Sprint 15: cierre UX/PWA/accesibilidad y matriz productiva (45 pts)
- Sprint 16: release candidate y salida controlada (29 pts)

Points remaining to prod: 187

### Avance 2026-06-04

- Sprint 12 pasa a `in-progress`.
- Slice implementado en esta iteracion:
  - base de auth explicita en `src/lib/session-auth.ts`
  - `src/app/api/auth/session/route.ts` sin bootstrap guest
  - `src/app/api/export/route.ts` con sesion obligatoria y scope por `userId`
  - `src/app/api/seed/route.ts` restringido por sesion/entorno y ownership correcto
  - `src/app/page.tsx` con auth gate y login/logout basico sobre APIs reales
  - propagacion de `requireSessionUser` a APIs activas de recursos, colecciones, tags, highlights, spaces, telemetry y sync
  - hardening adicional de sesion: invalidacion por `updatedAt`, fingerprint de user-agent, cookie `__Host-` en produccion y rate limiting de login
  - sanitizacion del `runtimeConfig` expuesto al cliente
  - validacion local recuperada con `npm install`, `npm run typecheck` OK, `npm run build` OK y `npm run lint` limpio
  - eliminacion de `ignoreBuildErrors` y cierre de errores de tipos del arbol activo
- Sprint 12 acumula 21/47 pts cerrados.
- Pendientes reales para salir de Sprint 12:
  - reemplazar login por email simple con verificacion de identidad real
  - cerrar persistencia productiva y disciplina de migraciones
