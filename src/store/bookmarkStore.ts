import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Bookmark, Collection, Tag, SearchFilters, Settings } from '@/types';

interface BookmarkStore {
  // State
  bookmarks: Bookmark[];
  collections: Collection[];
  tags: Tag[];
  selectedCollectionId: string | null;
  selectedBookmarkId: string | null;
  searchFilters: SearchFilters;
  settings: Settings;
  isLoading: boolean;
  sidebarOpen: boolean;
  addBookmarkModalOpen: boolean;
  importModalOpen: boolean;
  exportModalOpen: boolean;

  // Actions
  setBookmarks: (bookmarks: Bookmark[]) => void;
  addBookmark: (bookmark: Bookmark) => void;
  updateBookmark: (id: string, data: Partial<Bookmark>) => void;
  removeBookmark: (id: string) => void;
  
  setCollections: (collections: Collection[]) => void;
  addCollection: (collection: Collection) => void;
  updateCollection: (id: string, data: Partial<Collection>) => void;
  removeCollection: (id: string) => void;
  
  setTags: (tags: Tag[]) => void;
  addTag: (tag: Tag) => void;
  removeTag: (id: string) => void;
  
  setSelectedCollectionId: (id: string | null) => void;
  setSelectedBookmarkId: (id: string | null) => void;
  setSearchFilters: (filters: Partial<SearchFilters>) => void;
  clearSearchFilters: () => void;
  
  updateSettings: (settings: Partial<Settings>) => void;
  
  setIsLoading: (loading: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  
  setAddBookmarkModalOpen: (open: boolean) => void;
  setImportModalOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;

  // Computed
  getFilteredBookmarks: () => Bookmark[];
  getCollectionBookmarks: (collectionId: string) => Bookmark[];
  getFavoriteBookmarks: () => Bookmark[];
  getArchivedBookmarks: () => Bookmark[];
  getReadLaterBookmarks: () => Bookmark[];
  getTagBookmarks: (tagId: string) => Bookmark[];
}

const defaultSettings: Settings = {
  id: 'default',
  defaultCollectionId: null,
  autoFetchMetadata: true,
  autoCheckLinks: false,
  darkMode: false,
  viewMode: 'grid',
  sortBy: 'createdAt',
  sortOrder: 'desc',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const defaultSearchFilters: SearchFilters = {};

export const useBookmarkStore = create<BookmarkStore>()(
  persist(
    (set, get) => ({
      // Initial state
      bookmarks: [],
      collections: [],
      tags: [],
      selectedCollectionId: null,
      selectedBookmarkId: null,
      searchFilters: defaultSearchFilters,
      settings: defaultSettings,
      isLoading: false,
      sidebarOpen: true,
      addBookmarkModalOpen: false,
      importModalOpen: false,
      exportModalOpen: false,

      // Bookmark actions
      setBookmarks: (bookmarks) => set({ bookmarks }),
      addBookmark: (bookmark) => set((state) => ({
        bookmarks: [bookmark, ...state.bookmarks],
      })),
      updateBookmark: (id, data) => set((state) => ({
        bookmarks: state.bookmarks.map((b) =>
          b.id === id ? { ...b, ...data } : b
        ),
      })),
      removeBookmark: (id) => set((state) => ({
        bookmarks: state.bookmarks.filter((b) => b.id !== id),
      })),

      // Collection actions
      setCollections: (collections) => set({ collections }),
      addCollection: (collection) => set((state) => ({
        collections: [...state.collections, collection],
      })),
      updateCollection: (id, data) => set((state) => ({
        collections: state.collections.map((c) =>
          c.id === id ? { ...c, ...data } : c
        ),
      })),
      removeCollection: (id) => set((state) => ({
        collections: state.collections.filter((c) => c.id !== id),
      })),

      // Tag actions
      setTags: (tags) => set({ tags }),
      addTag: (tag) => set((state) => ({
        tags: [...state.tags, tag],
      })),
      removeTag: (id) => set((state) => ({
        tags: state.tags.filter((t) => t.id !== id),
      })),

      // Selection actions
      setSelectedCollectionId: (id) => set({ selectedCollectionId: id }),
      setSelectedBookmarkId: (id) => set({ selectedBookmarkId: id }),

      // Search actions
      setSearchFilters: (filters) => set((state) => ({
        searchFilters: { ...state.searchFilters, ...filters },
      })),
      clearSearchFilters: () => set({ searchFilters: defaultSearchFilters }),

      // Settings actions
      updateSettings: (settings) => set((state) => ({
        settings: { ...state.settings, ...settings },
      })),

      // UI actions
      setIsLoading: (loading) => set({ isLoading: loading }),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),

      // Modal actions
      setAddBookmarkModalOpen: (open) => set({ addBookmarkModalOpen: open }),
      setImportModalOpen: (open) => set({ importModalOpen: open }),
      setExportModalOpen: (open) => set({ exportModalOpen: open }),

      // Computed getters
      getFilteredBookmarks: () => {
        const { bookmarks, searchFilters, selectedCollectionId } = get();
        let filtered = [...bookmarks];

        // Filter by collection
        if (selectedCollectionId) {
          filtered = filtered.filter((b) => b.collectionId === selectedCollectionId);
        }

        // Filter by search query
        if (searchFilters.query) {
          const query = searchFilters.query.toLowerCase();
          filtered = filtered.filter(
            (b) =>
              b.title?.toLowerCase().includes(query) ||
              b.description?.toLowerCase().includes(query) ||
              b.url.toLowerCase().includes(query) ||
              b.tags?.some((t) => t.name.toLowerCase().includes(query))
          );
        }

        // Filter by tags
        if (searchFilters.tags?.length) {
          filtered = filtered.filter((b) =>
            searchFilters.tags!.some((tagId) =>
              b.tags?.some((t) => t.id === tagId)
            )
          );
        }

        // Filter by favorite
        if (searchFilters.isFavorite !== undefined) {
          filtered = filtered.filter((b) => b.isFavorite === searchFilters.isFavorite);
        }

        // Filter by archived
        if (searchFilters.isArchived !== undefined) {
          filtered = filtered.filter((b) => b.isArchived === searchFilters.isArchived);
        }

        // Filter by read later
        if (searchFilters.readLater !== undefined) {
          filtered = filtered.filter((b) => b.readLater === searchFilters.readLater);
        }

        // Filter by date range
        if (searchFilters.dateFrom) {
          filtered = filtered.filter(
            (b) => new Date(b.createdAt) >= searchFilters.dateFrom!
          );
        }
        if (searchFilters.dateTo) {
          filtered = filtered.filter(
            (b) => new Date(b.createdAt) <= searchFilters.dateTo!
          );
        }

        return filtered;
      },

      getCollectionBookmarks: (collectionId) => {
        const { bookmarks } = get();
        return bookmarks.filter((b) => b.collectionId === collectionId);
      },

      getFavoriteBookmarks: () => {
        const { bookmarks } = get();
        return bookmarks.filter((b) => b.isFavorite);
      },

      getArchivedBookmarks: () => {
        const { bookmarks } = get();
        return bookmarks.filter((b) => b.isArchived);
      },

      getReadLaterBookmarks: () => {
        const { bookmarks } = get();
        return bookmarks.filter((b) => b.readLater);
      },

      getTagBookmarks: (tagId) => {
        const { bookmarks } = get();
        return bookmarks.filter((b) =>
          b.tags?.some((t) => t.id === tagId)
        );
      },
    }),
    {
      name: 'bookmark-vault-storage',
      partialize: (state) => ({
        settings: state.settings,
        sidebarOpen: state.sidebarOpen,
        selectedCollectionId: state.selectedCollectionId,
      }),
    }
  )
);
