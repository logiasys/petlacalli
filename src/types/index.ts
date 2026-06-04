export type ResourceKind =
  | 'link'
  | 'article'
  | 'video'
  | 'document'
  | 'image'
  | 'audio'
  | 'code'
  | 'social'
  | 'tool'
  | 'note'
  | 'space'
  | 'repo'
  | 'dataset'
  | 'person'
  | 'secret';

export type ResourceProperties = Record<string, string>;

export interface Resource {
  id: string;
  url: string;
  title: string | null;
  description: string | null;
  notes: string | null;
  properties?: ResourceProperties | null;
  favicon: string | null;
  image: string | null;
  siteName: string | null;
  isFavorite: boolean;
  isArchived: boolean;
  isRead: boolean;
  readLater: boolean;
  resourceType: ResourceKind | null;
  httpStatus: number | null;
  lastChecked: Date | null;
  collectionId: string | null;
  collection?: Collection | null;
  tags: Tag[];
  highlights: Highlight[];
  spaceItems?: SpaceItem[];
  createdAt: Date;
  updatedAt: Date;
}

export type Bookmark = Resource;
export type ResourceInput = BookmarkInput;
export type ResourceMetadata = BookmarkMetadata;
export type ResourceExport = BookmarkExport;

export interface Space {
  id: string;
  name: string;
  description: string | null;
  graph: string | null;
  color: string | null;
  sortOrder: number;
  itemCount?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface SpaceGraphEdge {
  id: string;
  source: string;
  target: string;
  kind: 'relation' | 'hierarchy';
  label?: string | null;
}

export interface SpaceGraph {
  edges: SpaceGraphEdge[];
}

export interface SpaceItem {
  id: string;
  spaceId: string;
  bookmarkId: string | null;
  kind: 'bookmark' | 'note' | 'sketch' | 'text';
  content: string | null;
  color: string | null;
  x: number;
  y: number;
  width: number | null;
  height: number | null;
  bookmark?: Resource | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Collection {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  bookmarkCount?: number;
  resourceCount?: number;
  parentId: string | null;
  parent?: Collection | null;
  children?: Collection[];
  bookmarks?: Bookmark[];
  resources?: Resource[];
  isPublic: boolean;
  isFavorite: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Tag {
  id: string;
  name: string;
  color: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Highlight {
  id: string;
  text: string;
  color: string;
  note: string | null;
  position: string | null;
  bookmarkId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ImportHistory {
  id: string;
  fileName: string;
  fileType: 'html' | 'json' | 'csv';
  source: string | null;
  bookmarksCount: number;
  status: 'pending' | 'completed' | 'failed';
  error: string | null;
  createdAt: Date;
}

export interface Settings {
  id: string;
  defaultCollectionId: string | null;
  autoFetchMetadata: boolean;
  autoCheckLinks: boolean;
  darkMode: boolean;
  viewMode: 'grid' | 'list' | 'compact';
  sortBy: 'createdAt' | 'title' | 'site';
  sortOrder: 'asc' | 'desc';
  createdAt: Date;
  updatedAt: Date;
}

export interface BookmarkInput {
  url: string;
  title?: string;
  description?: string;
  notes?: string;
  properties?: ResourceProperties;
  collectionId?: string;
  tags?: string[];
  isFavorite?: boolean;
  isArchived?: boolean;
  readLater?: boolean;
  resourceType?: ResourceKind;
}

export interface CollectionInput {
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  parentId?: string;
  isPublic?: boolean;
}

export interface SearchFilters {
  query?: string;
  collectionId?: string;
  tags?: string[];
  isFavorite?: boolean;
  isArchived?: boolean;
  readLater?: boolean;
  dateFrom?: Date;
  dateTo?: Date;
}

export interface BookmarkExport {
  format: 'html' | 'json' | 'csv';
  collectionId?: string;
  includeTags?: boolean;
  includeNotes?: boolean;
}

// Parsed bookmark from import
export interface ParsedBookmark {
  url: string;
  title: string;
  description?: string;
  tags?: string[];
  folder?: string;
  addDate?: string;
  icon?: string;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  avatar: string | null;
}

export interface AuthRuntimeConfig {
  allowlistConfigured: boolean;
  selfSignupEnabled: boolean;
  accessCodeRequired: boolean;
}

export interface AuthSession {
  authenticated: boolean;
  user: AuthUser | null;
  config: AuthRuntimeConfig;
}

export interface BookmarkMetadata {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  favicon: string | null;
  siteName: string | null;
  resourceType: ResourceKind;
  keywords: string[];
  properties?: ResourceProperties | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
