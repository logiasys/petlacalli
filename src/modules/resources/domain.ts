import type { BookmarkMetadata, Resource, ResourceKind } from '@/types';

export const RESOURCE_KINDS: ResourceKind[] = [
  'link',
  'article',
  'video',
  'document',
  'image',
  'audio',
  'code',
  'social',
  'tool',
  'note',
  'space',
  'repo',
  'dataset',
  'person',
  'secret',
];

export function getResourceTitle(resource: Resource) {
  return resource.title || resource.url;
}

export function getResourceSummary(resource: Resource) {
  return resource.description?.trim() || resource.notes?.trim() || '';
}

export function getResourceDisplayKind(
  kind: ResourceKind | string | null | undefined
): ResourceKind {
  if (!kind) {
    return 'link';
  }

  return (RESOURCE_KINDS.includes(kind as ResourceKind) ? kind : 'link') as ResourceKind;
}

export function inferResourceKind(metadata: Pick<BookmarkMetadata, 'resourceType'>): ResourceKind {
  return getResourceDisplayKind(metadata.resourceType);
}

export function isRichResourceKind(kind: ResourceKind | string | null | undefined) {
  const normalized = getResourceDisplayKind(kind);
  return normalized !== 'link';
}

export function resourceKindLabel(kind: ResourceKind | string | null | undefined) {
  switch (getResourceDisplayKind(kind)) {
    case 'article':
      return 'Artículo';
    case 'video':
      return 'Video';
    case 'document':
      return 'Documento';
    case 'image':
      return 'Imagen';
    case 'audio':
      return 'Audio';
    case 'code':
      return 'Código';
    case 'social':
      return 'Social';
    case 'tool':
      return 'Herramienta';
    case 'note':
      return 'Nota';
    case 'space':
      return 'Espacio';
    case 'repo':
      return 'Repo';
    case 'dataset':
      return 'Dataset';
    case 'person':
      return 'Persona';
    case 'secret':
      return 'Secreto';
    default:
      return 'Enlace';
  }
}
