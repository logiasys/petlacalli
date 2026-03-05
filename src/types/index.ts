export interface Bookmark {
  id: string;
  url: string;
  title: string | null;
  description: string | null;
  notes: string | null;
  favicon: string | null;
  image: string | null;
  siteName: string | null;
  isFavorite: boolean;
  isArchived: boolean;
  isRead: boolean;
  readLater: boolean;
  httpStatus: number | null;
  lastChecked: Date | null;
  collectionId: string | null;
  collection?: Collection | null;
  tags: Tag[];
  highlights: Highlight[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Collection {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  parentId: string | null;
  parent?: Collection | null;
  children?: Collection[];
  bookmarks?: Bookmark[];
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
  collectionId?: string;
  tags?: string[];
  isFavorite?: boolean;
  readLater?: boolean;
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

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
