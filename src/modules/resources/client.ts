import type { ApiResponse, Collection, PaginatedResponse, Resource, ResourceInput, ResourceMetadata, Tag } from '@/types';
import { requestJson } from '@/lib/http';

type ResourceListResponse = ApiResponse<Resource[]> & {
  pagination?: PaginatedResponse<Resource>;
};

type ResourceMutationResponse = ApiResponse<Resource>;
type MetadataResponse = ApiResponse<ResourceMetadata>;

export async function fetchResourcePage(page = 1, limit = 200) {
  return requestJson<ResourceListResponse>(`/api/bookmarks?page=${page}&limit=${limit}`);
}

export async function createResource(data: ResourceInput) {
  return requestJson<ResourceMutationResponse>('/api/bookmarks', {
    method: 'POST',
    body: data,
  });
}

export async function updateResource(id: string, data: ResourceInput | Partial<ResourceInput>) {
  return requestJson<ResourceMutationResponse>('/api/bookmarks', {
    method: 'PUT',
    body: { id, ...data },
  });
}

export async function deleteResource(id: string) {
  return requestJson<ApiResponse<null>>(`/api/bookmarks?id=${id}`, {
    method: 'DELETE',
  });
}

export async function fetchMetadata(url: string) {
  return requestJson<MetadataResponse>(`/api/metadata?url=${encodeURIComponent(url)}`);
}

export async function fetchCollections(includeBookmarks = false) {
  return requestJson<ApiResponse<Collection[]>>(`/api/collections?includeBookmarks=${String(includeBookmarks)}`);
}

export async function createCollection(payload: {
  name: string;
  parentId?: string | null;
  color?: string;
  description?: string;
  icon?: string;
}) {
  return requestJson<ApiResponse<Collection>>('/api/collections', {
    method: 'POST',
    body: payload,
  });
}

export async function updateCollection(id: string, payload: Partial<Collection>) {
  return requestJson<ApiResponse<Collection>>('/api/collections', {
    method: 'PUT',
    body: { id, ...payload },
  });
}

export async function deleteCollection(id: string) {
  return requestJson<ApiResponse<null>>(`/api/collections?id=${id}`, {
    method: 'DELETE',
  });
}

export async function fetchTags() {
  return requestJson<ApiResponse<Tag[]>>('/api/tags');
}

export async function checkResourceLinks(ids: string[]) {
  return requestJson<
    ApiResponse<{
      checked: number;
      ok: number;
      broken: number;
      unknown: number;
      updated: Array<{ id: string; httpStatus: number | null; lastChecked: string }>;
    }>
  >('/api/bookmarks/check-links', {
    method: 'POST',
    body: { ids },
  });
}

export async function importResources(file: File, source: string, createCollections: boolean) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('source', source);
  formData.append('createCollections', String(createCollections));

  const response = await fetch('/api/import', {
    method: 'POST',
    body: formData,
  });

  return (await response.json()) as ApiResponse<unknown>;
}

export const fetchBookmarkPage = fetchResourcePage;
export const createBookmark = createResource;
export const updateBookmark = updateResource;
export const deleteBookmark = deleteResource;
export const checkBookmarkLinks = checkResourceLinks;
export const importBookmarks = importResources;
