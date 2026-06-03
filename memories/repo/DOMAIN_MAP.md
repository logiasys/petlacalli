# DOMAIN MAP

## Entidades principales

- `Resource`
  - Canon del producto. Representa link, artículo, video, repo, documento, imagen, audio, código, herramienta o secreto relacionado.
  - Evidencia: `prisma/schema.prisma`, `src/types/index.ts`, `src/app/api/bookmarks/route.ts`.
- `Collection`
  - Agrupación jerárquica temática.
  - Evidencia: `prisma/schema.prisma`, `src/app/api/collections/route.ts`.
- `Space`
  - Contexto de trabajo vivo para tablero/canvas/dashboard.
  - Evidencia: `prisma/schema.prisma`, `src/components/context/SpaceCanvasView.tsx`, `src/app/api/spaces/route.ts`.
- `Tag`
  - Clasificación transversal por usuario.
  - Evidencia: `prisma/schema.prisma`, `src/lib/user-tags.ts`, `src/app/api/tags/route.ts`.
- `Highlight`
  - Fragmento seleccionado o nota anclada a un recurso.
  - Evidencia: `prisma/schema.prisma`, `src/app/api/highlights/route.ts`.
- `Settings`
  - Preferencias por usuario.
  - Evidencia: `prisma/schema.prisma`, `src/modules/settings`.
- `User/Session`
  - Ownership y aislamiento de datos.
  - Evidencia: `prisma/schema.prisma`, `src/lib/session-auth.ts`.

## Conceptos de producto

- Local-first
- Device-first
- Captura rápida
- Resource-first, no bookmark-first
- Secret vault
- Espacios vivos y recuperación contextual

## Relaciones críticas

- `User` -> `Resource`, `Collection`, `Tag`, `Space`, `Settings`
- `Resource` -> `Collection`, `Tag`, `Highlight`, `SpaceItem`
- `Space` -> `SpaceItem` -> `Resource`

## Tensión de dominio

- [verified] El dominio real ya es `Resource`.
- [verified] Varias rutas y nombres aún conservan lenguaje legado de `bookmark`, lo que mantiene deuda semántica y técnica.

---

Metadata:
- Confidence: medium
- Verification status: static-analysis
- Last updated: 2026-06-03
