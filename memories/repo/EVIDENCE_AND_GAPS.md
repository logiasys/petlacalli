# EVIDENCE AND GAPS

## Hechos verificados

- [verified] `next.config.ts` mantiene `typescript.ignoreBuildErrors = true`.
- [verified] `src/lib/session-auth.ts` usa `AUTH_SESSION_SECRET || 'petlacalli-dev-secret-change-me'`.
- [verified] `src/app/api/auth/session/route.ts` crea sesión implícita vía `getOrCreateSessionUser`.
- [verified] `package.json` declara `build`, `typecheck`, `test:all`, `test:e2e` y `test:e2e:matrix`.
- [verified] `.github/workflows/ci.yml` ya exige lint, typecheck, tests, build y e2e.
- [verified] `prisma/schema.prisma` sigue sobre `sqlite`.
- [verified] `README.md` previo describía un scaffold genérico, no el producto real.

## Inferencias razonables

- [inferred] Buena parte del producto está implementada, pero varias marcas de “completado” del backlog son optimistas respecto al criterio de producción.
- [inferred] El mayor riesgo de salida a prod ya no es UX, sino confiabilidad operacional y seguridad.

## Gaps abiertos

- [gap] No se pudo ejecutar validación local real porque no existe `node_modules` en este workspace.
- [gap] No hay evidencia runtime reciente de `npm run build`, `npm run typecheck` o `npm run db:generate` en este estado exacto del árbol.
- [gap] No hay evidencia de auth profesional ni invalidación formal de sesiones.
- [gap] No hay evidencia de staging/release smoke sobre un entorno parecido a producción.

## Qué mejoraría la confianza

1. Ejecutar `npm ci`, `npm run db:generate`, `npm run typecheck`, `npm run build` y `npm run test:e2e:matrix` en este commit.
2. Definir y validar un flujo de autenticación real con proveedor, sesiones revocables y secretos obligatorios por entorno.
3. Correr un deploy de staging con smoke test y rollback documentado.

---

Metadata:
- Confidence: high
- Verification status: static-analysis
- Last updated: 2026-06-03
