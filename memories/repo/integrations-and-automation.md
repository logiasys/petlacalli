# Petlacalli Integrations and Automation Guide

## Scope
- This guide documents the current integration and automation capabilities implemented in Sprint 6.
- Focus areas: ingestion, enrichment, and automation-assisted curation.

## Supported Integrations

### 1) URL Capture
- Endpoint: `POST /api/capture`
- Accepts:
  - JSON payload (`url`, `title`, `description`, `image`, `resourceType`, `source`)
  - `multipart/form-data` payload (share target flow)
- Behavior:
  - Normalizes URL for deduplication.
  - Applies heuristic enrichment for `resourceType` and `siteName`.
  - Returns `duplicate: true` if URL already exists.

### 2) PWA Share Target
- Endpoint: `POST /api/bookmarks/share`
- Behavior:
  - Receives shared payload from manifest share target.
  - Delegates persistence to `/api/capture`.
  - Redirects to root with query flags for UX feedback.

### 3) Feed/Provider Import (YouTube + RSS + Generic URL)
- Endpoint: `POST /api/integrations/import`
- Input:
  - JSON payload with `url`
- Behavior:
  - Detects source as `youtube`, `rss`, or `link`.
  - For feed sources:
    - Pulls XML
    - Parses feed items
    - Imports up to 100 entries per request
  - Sets initial `resourceType` (`video` for YouTube, `article` for RSS).
  - Skips duplicates by normalized URL.

## Metadata Enrichment

### Heuristic Module
- Module: `src/modules/resources/enrichment.ts`
- Inference dimensions:
  - URL domain/path patterns
  - title/description hints
  - extension checks for document/image/audio
- Outputs:
  - inferred `resourceType`
  - inferred `siteName`
  - suggested tags

### Where it is applied
- `/api/metadata` augments fetched metadata with heuristic inference.
- `/api/capture` uses heuristic defaults when payload is incomplete.
- `/api/bookmarks/automation` can apply suggested classification/tags in batch.

## Automation Features

### Link Health Check
- Endpoint: `POST /api/bookmarks/check-links`
- Purpose:
  - Batch HEAD/GET status checks
  - Updates `httpStatus` and `lastChecked`
- Notes:
  - Uses bounded concurrency for stability.

### Classification and Duplicate Automation
- Endpoint: `POST /api/bookmarks/automation`
- Input:
  - `ids?: string[]`
  - `apply?: boolean`
- Behavior:
  - Detects duplicate groups via normalized URL.
  - Generates suggestions from heuristic classification.
  - Optionally applies:
    - resource type updates
    - site name updates
    - suggested tags via `Tag` + `ResourceTag` upsert

## UI Entry Points
- Import/Export modal:
  - Added direct integration import by URL for YouTube/RSS.
- Main page toolbar:
  - Link health check trigger.
  - Automation trigger to apply suggestions.
- Detail panel:
  - Type-enriched contextual view for repo/video/document/note resources.

## Limits and Current Constraints
- Feed import currently parses RSS/Atom-like XML with common fields; highly custom feeds may need parser extensions.
- Integration import hard-cap is 100 feed items per request.
- Automation runs on up to 250 active resources when `ids` are not provided.
- Heuristics are deterministic rules; no ML-based ranking yet.
- Notion/PDF deep connectors are not yet fully implemented as authenticated external integrations.

## Operational Recommendations
- Run automation after large imports to normalize typing/tagging.
- Run link checks periodically for stale resources.
- Use faceted search after automation to quickly review classified subsets.
