import type { ApiResponse, Space, SpaceItem } from '@/types';
import { requestJson } from '@/lib/http';

export async function fetchSpaces() {
  return requestJson<ApiResponse<Space[]>>('/api/spaces');
}

export async function createSpace(payload: {
  name: string;
  description?: string;
  graph?: string;
  color?: string;
}) {
  return requestJson<ApiResponse<Space>>('/api/spaces', {
    method: 'POST',
    body: payload,
  });
}

export async function updateSpace(id: string, payload: Partial<Space> & { graph?: string; name?: string }) {
  return requestJson<ApiResponse<Space>>('/api/spaces', {
    method: 'PUT',
    body: { id, ...payload },
  });
}

export async function deleteSpace(id: string) {
  return requestJson<ApiResponse<null>>(`/api/spaces?id=${id}`, {
    method: 'DELETE',
  });
}

export async function fetchSpaceItems(spaceId: string) {
  return requestJson<ApiResponse<SpaceItem[]>>(`/api/space-items?spaceId=${encodeURIComponent(spaceId)}`);
}

export async function addSpaceItems(payload: {
  spaceId: string;
  bookmarkIds?: string[];
  bookmarkId?: string;
  kind?: 'bookmark' | 'note' | 'sketch' | 'text';
  content?: string;
  color?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}) {
  return requestJson<ApiResponse<SpaceItem[] | SpaceItem>>('/api/space-items', {
    method: 'POST',
    body: payload,
  });
}

export async function updateSpaceItem(id: string, payload: Partial<SpaceItem>) {
  return requestJson<ApiResponse<SpaceItem>>('/api/space-items', {
    method: 'PUT',
    body: { id, ...payload },
  });
}

export async function deleteSpaceItem(id: string) {
  return requestJson<ApiResponse<null>>(`/api/space-items?id=${id}`, {
    method: 'DELETE',
  });
}
