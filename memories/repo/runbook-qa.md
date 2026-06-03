# Petlacalli Runbook Release + QA (Productivo)

## Objetivo
Estandarizar despliegues de Petlacalli con compuertas de calidad, validacion post-release y rollback seguro.

## Supuestos operativos
- Base de datos SQLite local o volumen persistente equivalente.
- Build Next.js standalone.
- Service worker activo (`public/sw.js`) y manifest PWA coherente (`public/manifest.json`).
- Sesion basada en cookie (`petlacalli_session`) habilitada en entorno objetivo.

## Gating obligatorio pre-release
Ejecutar en este orden:
1. `npm run lint`
2. `npm run test:all`
3. `npm run build`
4. Verificar smoke de APIs criticas:
   - `GET /api/auth/session`
   - `POST /api/auth/login` y `POST /api/auth/logout`
   - `GET/POST/PUT/DELETE /api/bookmarks`
   - `GET/POST/PUT/DELETE /api/spaces`
   - `GET/POST/PUT/DELETE /api/space-items`
   - `GET/POST/PUT/DELETE /api/highlights`
   - `POST /api/telemetry/performance`
5. Verificar headers de trazabilidad en APIs instrumentadas:
   - `x-request-id`
6. Verificar features productivas clave:
   - Restore seguro de secretos en `VaultHardeningDialog` (validacion + dry-run).
   - Captura extension (`popup/sidepanel`) y guardado en destino (coleccion/espacio).
   - Vista flotante con captura por clipboard.
   - Instalacion PWA y update flow (`petlacalli-sw-update-ready`).
7. Ejecutar matriz e2e productiva:
   - `npm run test:e2e:matrix`
   - `npm run test:e2e:matrix:headed` (entorno con GUI)

## Checklist de deployment
1. Confirmar backup reciente de datos (`db/custom.db` o snapshot equivalente).
2. Congelar cambios de schema no migrados.
3. Desplegar artefacto standalone generado por `npm run build`.
4. Confirmar salud inicial:
   - app `/` responde 200
   - endpoint `/api/auth/session` responde 200
   - endpoint `/api/bookmarks?page=1&limit=1` responde 200
5. Revisar logs estructurados por 10 minutos:
   - errores `bookmarks.*.failed`
   - errores `spaces.*.failed`
   - errores `space-items.*.failed`
   - errores `highlights.*.failed`
   - errores `telemetry.performance.failed`
6. Ejecutar smoke funcional manual (seccion inferior).

## Smoke funcional manual post-deploy
1. Crear recurso tipo `link` y validar metadata.
2. Crear recurso tipo `secret` cifrado y abrir hardening dialog.
3. Ejecutar restore de secretos en modo `dry-run` con payload valido.
4. Crear espacio y agregar recurso al espacio.
5. Crear highlight desde recurso existente.
6. Abrir command palette (`Ctrl/Cmd+K` o `Cmd+K`) y ejecutar una accion.
7. Verificar toasts de degradacion de performance (si aplica) y registro en `/api/telemetry/performance`.

## Criterios de rollback inmediato
Activar rollback si ocurre cualquiera:
- `npm run build` no reproducible en pipeline release.
- Error rate > 5% en APIs criticas durante 10 minutos.
- Fallo de ownership (acceso cruzado entre sesiones/usuarios).
- Restore de secretos genera datos en claro o corrupcion de notas cifradas.
- PWA queda no instalable o service worker rompe navegacion offline.

## Procedimiento de rollback
1. Marcar release actual como fallida.
2. Restaurar artefacto previo estable.
3. Restaurar backup de `db/custom.db` (solo si hubo corrupcion de datos).
4. Limpiar caches del service worker si el incidente fue de assets:
   - incrementar version de cache en `public/sw.js`
   - redeploy del artefacto rollback
5. Validar salud con el smoke minimo:
   - `GET /api/auth/session`
   - `GET /api/bookmarks?page=1&limit=1`
   - abrir `/` y ejecutar accion desde command palette
6. Abrir incidente con:
   - timestamp de fallo
   - requestId(s) relevantes
   - release ID afectado
   - causa raiz preliminar

## Evidencia de cierre de release
- Comandos de gating y resultado.
- Commit/release ID desplegado.
- Resultado de smoke manual.
- Confirmacion de no-regresiones criticas (auth, resources, spaces, highlights, vault restore, PWA install).
