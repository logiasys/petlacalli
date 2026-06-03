# ADR-001: Resource As Canonical Domain Entity

## Status
Accepted

## Date
2026-05-20

## Context
Petlacalli started with `Bookmark` as the core entity. That model was enough for URLs and basic organization, but it became too narrow for the product goal:

- organize links, videos, repos, notes, tools, documents and other resources in one place
- support richer views such as dashboard, spaces and canvas
- prepare the app for local-first sync and multi-device conflict handling
- preserve compatibility with browser bookmark imports and exports

The codebase already needed multiple exceptions around `resourceType`, which was a signal that the domain language had outgrown `Bookmark`.

## Decision
`Resource` is now the canonical domain entity across types, Prisma client usage and service contracts.

Implementation decisions:

- Prisma uses `model Resource` as the domain-facing model
- Prisma keeps `@@map("Bookmark")` to preserve the existing SQLite table and avoid destructive migration
- tag joins move to `ResourceTag`, mapped to the legacy `BookmarkTag` table
- public HTTP routes remain `/api/bookmarks` for now as a compatibility layer
- UI and service contracts progressively move to `Resource`, `ResourceInput` and `ResourceMetadata`
- `bookmarkId` remains in some payloads such as space items until a later compatibility cleanup sprint

## Consequences

### Positive
- Domain language now matches the product direction
- richer resource types can be implemented without forcing schema exceptions
- Sprint 3 local-first work can use `Resource` as the stable sync unit
- browser import/export compatibility remains intact

### Negative
- some legacy naming remains in routes, UI copy and payload fields
- the repo will temporarily carry both `bookmark` and `resource` vocabulary
- a later cleanup sprint is still required to remove remaining compatibility debt

## Follow-up
- finish Sprint 2 by improving type-specific metadata and legacy import/export compatibility
- in Sprint 3, use `Resource` as the canonical replicated entity for RxDB
- after local-first stabilization, evaluate renaming external routes from `/api/bookmarks` to `/api/resources` with backward compatibility
