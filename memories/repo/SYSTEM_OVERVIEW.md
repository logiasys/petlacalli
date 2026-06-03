# SYSTEM OVERVIEW

## Propósito

Petlacalli busca funcionar como un hub de recursos local-first: captura rápida, clasificación real por tipo de recurso, organización por colecciones/espacios y recuperación rápida desde varias superficies de uso.

## Superficie técnica observada

- Frontend web/PWA en `src/app/page.tsx`, `src/app/floating`, `src/app/quick-add`, `src/app/sidepanel`, `src/app/extension`.
- APIs en `src/app/api/**`.
- Módulos de dominio en `src/modules/resources`, `src/modules/settings`, `src/modules/spaces`, `src/modules/sync`.
- Persistencia Prisma en `prisma/schema.prisma`.
- Sesión actual en `src/lib/session-auth.ts`.
- Observabilidad base en `src/lib/observability.ts`.

## Flujos centrales observados

1. Captura de recurso:
   `UI/extension/floating` -> `api/bookmarks | api/capture | api/metadata` -> Prisma + modelo `Resource`.
2. Organización:
   `collections`, `spaces`, `tags`, `highlights` -> APIs específicas -> persistencia local/remota.
3. Sincronización:
   cliente local-first/RxDB -> `api/sync/pull`, `api/sync/push`, `api/sync/backup`.
4. Sesión:
   `api/auth/login`, `api/auth/session`, `api/auth/logout` -> cookie `petlacalli_session`.

## Estado operativo resumido

- [verified] Hay una base funcional amplia y coherente con el producto descrito en `PRODUCT.md`.
- [verified] El repo no está listo para declararse enterprise/prod por autenticación incompleta, validación de build relajada y toolchain local ausente.
- [inferred] El camino correcto no es rehacer arquitectura, sino cerrar hardening, operabilidad y release discipline.

---

Metadata:
- Confidence: medium
- Verification status: static-analysis
- Last updated: 2026-06-03
