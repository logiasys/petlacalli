# Petlacalli — Sprint 14 Release/Staging Checklist

## Objetivo
Cerrar la disciplina mínima de release antes de pasar a pulido final: paridad CI/local, staging verificable, headers de seguridad, health checks y rollback operativo.

## Versiones pinneadas
- Node: `.node-version` (`22.16.0`).
- npm: `packageManager` en `package.json` (`npm@11.4.2`).
- Bun: GitHub Actions usa `oven-sh/setup-bun@v2` con `1.2.14`.
- Prisma/Playwright: versionados por `package-lock.json` y verificados con `npm ci`.

## Gates obligatorios de CI
1. `npm ci`
2. `npm run db:generate`
3. `npm run db:release:check`
4. `npm run lint`
5. `npm run typecheck`
6. `npm run test:all`
7. `npm run build`
8. `npm run test:e2e`
9. `npm run test:e2e:matrix`

## Staging smoke
Con la app desplegada y `PETLACALLI_BASE_URL` apuntando a staging:

```bash
PETLACALLI_BASE_URL=https://staging.petlacalli.example.com npm run release:smoke
```

El smoke valida:
- `/api/health` con DB operativa,
- contrato público de `/api/auth/session`,
- headers de seguridad en la shell web.

## Rollback mínimo
Activar rollback si ocurre cualquiera:
- `/api/health` devuelve `503` o DB degradada por más de 2 chequeos consecutivos,
- `release:smoke` falla tras deploy,
- incremento sostenido de `telemetry.sync.failedCount` o errores auth/session,
- PWA no carga shell principal o service worker rompe navegación.

Procedimiento:
1. Congelar deploy actual y guardar logs/commit SHA.
2. Restaurar snapshot de DB/volumen previo si hubo operación de datos.
3. Redeploy del artefacto anterior validado.
4. Ejecutar `npm run release:smoke` contra el rollback.
5. Registrar causa raíz en `worklog.md` antes de reintentar.
