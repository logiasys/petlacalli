'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Search,
  Grid3X3,
  List,
  Layout,
  Upload,
  Download,
  Menu,
  X,
  Bookmark as BookmarkIcon,
  Sparkles,
  Moon,
  Sun,
  RefreshCw,
  Network,
  Share2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from 'sonner';

import { BookmarkCard } from '@/components/bookmarks/BookmarkCard';
import { AddBookmarkModal } from '@/components/bookmarks/AddBookmarkModal';
import { Sidebar } from '@/components/collections/Sidebar';
import { ImportExportModal } from '@/components/import-export/ImportExportModal';
import { BoardView } from '@/components/board/BoardView';

import type { Bookmark, Collection, Tag } from '@/types';

// Main Page Component
export default function BookmarkVaultPage() {
  // State
  const [bookmarks, setBookmarks] = React.useState<Bookmark[]>([]);
  const [collections, setCollections] = React.useState<Collection[]>([]);
  const [tags, setTags] = React.useState<Tag[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [viewMode, setViewMode] = React.useState<'grid' | 'list' | 'compact' | 'board'>('grid');
  const [sortBy, setSortBy] = React.useState<'createdAt' | 'title' | 'site'>('createdAt');

  // UI State
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [importExportOpen, setImportExportOpen] = React.useState(false);
  const [editBookmark, setEditBookmark] = React.useState<Bookmark | null>(null);
  const [darkMode, setDarkMode] = React.useState(false);

  // Navigation State
  const [selectedCollectionId, setSelectedCollectionId] = React.useState<string | null>(null);
  const [selectedView, setSelectedView] = React.useState<'all' | 'favorites' | 'readLater' | 'archived' | 'tag'>('all');
  const [selectedTagId, setSelectedTagId] = React.useState<string | null>(null);

  // Fetch all data on mount
  React.useEffect(() => {
    fetchAllData();
  }, []);

  // Apply dark mode
  React.useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  const fetchAllData = async (trySeed = true) => {
    setIsLoading(true);
    try {
      const [bookmarksRes, collectionsRes, tagsRes] = await Promise.all([
        fetch('/api/bookmarks'),
        fetch('/api/collections'),
        fetch('/api/tags'),
      ]);

      const [bookmarksData, collectionsData, tagsData] = await Promise.all([
        bookmarksRes.json(),
        collectionsRes.json(),
        tagsRes.json(),
      ]);

      if (bookmarksData.success) setBookmarks(bookmarksData.data);
      if (collectionsData.success) setCollections(collectionsData.data);
      if (tagsData.success) setTags(tagsData.data);

      // If no data, try to seed
      if (trySeed && bookmarksData.data?.length === 0) {
        console.log('No data found, seeding database...');
        const seedRes = await fetch('/api/seed');
        const seedData = await seedRes.json();
        if (seedData.success && seedData.bookmarksCreated > 0) {
          // Fetch again after seeding
          return fetchAllData(false);
        }
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Error al cargar los datos');
    } finally {
      setIsLoading(false);
    }
  };

  // Filter bookmarks based on selected view and search
  const filteredBookmarks = React.useMemo(() => {
    let result = [...bookmarks];

    // Filter by view
    switch (selectedView) {
      case 'favorites':
        result = result.filter((b) => b.isFavorite);
        break;
      case 'readLater':
        result = result.filter((b) => b.readLater);
        break;
      case 'archived':
        result = result.filter((b) => b.isArchived);
        break;
      case 'tag':
        if (selectedTagId) {
          result = result.filter((b) => b.tags?.some((t) => t.id === selectedTagId));
        }
        break;
      case 'all':
      default:
        // Filter by collection if selected
        if (selectedCollectionId) {
          result = result.filter((b) => b.collectionId === selectedCollectionId);
        }
        // Exclude archived from main view
        result = result.filter((b) => !b.isArchived);
        break;
    }

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (b) =>
          b.title?.toLowerCase().includes(query) ||
          b.description?.toLowerCase().includes(query) ||
          b.url.toLowerCase().includes(query) ||
          b.tags?.some((t) => t.name.toLowerCase().includes(query))
      );
    }

    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case 'title':
          return (a.title || '').localeCompare(b.title || '');
        case 'site':
          try {
            const domainA = new URL(a.url).hostname;
            const domainB = new URL(b.url).hostname;
            return domainA.localeCompare(domainB);
          } catch {
            return 0;
          }
        case 'createdAt':
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });

    return result;
  }, [bookmarks, selectedView, selectedCollectionId, selectedTagId, searchQuery, sortBy]);

  // Bookmark counts
  const bookmarkCounts = React.useMemo(
    () => ({
      all: bookmarks.filter((b) => !b.isArchived).length,
      favorites: bookmarks.filter((b) => b.isFavorite).length,
      readLater: bookmarks.filter((b) => b.readLater).length,
      archived: bookmarks.filter((b) => b.isArchived).length,
    }),
    [bookmarks]
  );

  // Handlers
  const handleAddBookmark = async (data: any) => {
    try {
      const res = await fetch('/api/bookmarks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await res.json();

      if (result.success) {
        setBookmarks([result.data, ...bookmarks]);
        toast.success('Bookmark añadido correctamente');
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      toast.error('Error al añadir el bookmark');
      throw error;
    }
  };

  const handleUpdateBookmark = async (data: any) => {
    try {
      const res = await fetch('/api/bookmarks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: editBookmark?.id, ...data }),
      });
      const result = await res.json();

      if (result.success) {
        setBookmarks(bookmarks.map((b) => (b.id === editBookmark?.id ? result.data : b)));
        setEditBookmark(null);
        toast.success('Bookmark actualizado');
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      toast.error('Error al actualizar el bookmark');
      throw error;
    }
  };

  const handleDeleteBookmark = async (id: string) => {
    try {
      const res = await fetch(`/api/bookmarks?id=${id}`, { method: 'DELETE' });
      const result = await res.json();

      if (result.success) {
        setBookmarks(bookmarks.filter((b) => b.id !== id));
        toast.success('Bookmark eliminado');
      } else {
        throw new Error(result.error);
      }
    } catch (error) {
      toast.error('Error al eliminar el bookmark');
    }
  };

  const handleToggleFavorite = async (id: string, isFavorite: boolean) => {
    try {
      await fetch('/api/bookmarks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isFavorite }),
      });
      setBookmarks(bookmarks.map((b) => (b.id === id ? { ...b, isFavorite } : b)));
      toast.success(isFavorite ? 'Añadido a favoritos' : 'Quitado de favoritos');
    } catch (error) {
      toast.error('Error al actualizar');
    }
  };

  const handleToggleArchive = async (id: string, isArchived: boolean) => {
    try {
      await fetch('/api/bookmarks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, isArchived }),
      });
      setBookmarks(bookmarks.map((b) => (b.id === id ? { ...b, isArchived } : b)));
      toast.success(isArchived ? 'Archivado' : 'Desarchivado');
    } catch (error) {
      toast.error('Error al actualizar');
    }
  };

  const handleToggleReadLater = async (id: string, readLater: boolean) => {
    try {
      await fetch('/api/bookmarks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, readLater }),
      });
      setBookmarks(bookmarks.map((b) => (b.id === id ? { ...b, readLater } : b)));
      toast.success(readLater ? 'Añadido a leer después' : 'Quitado de leer después');
    } catch (error) {
      toast.error('Error al actualizar');
    }
  };

  const handleFetchMetadata = async (url: string) => {
    try {
      const res = await fetch('/api/metadata', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });
      const result = await res.json();
      return result.data;
    } catch (error) {
      console.error('Error fetching metadata:', error);
      return null;
    }
  };

  // Collection handlers
  const handleAddCollection = async (name: string) => {
    try {
      const res = await fetch('/api/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      const result = await res.json();

      if (result.success) {
        setCollections([...collections, result.data]);
        toast.success('Colección creada');
      }
    } catch (error) {
      toast.error('Error al crear la colección');
    }
  };

  const handleEditCollection = async (id: string, name: string) => {
    try {
      const res = await fetch('/api/collections', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, name }),
      });
      const result = await res.json();

      if (result.success) {
        setCollections(collections.map((c) => (c.id === id ? result.data : c)));
        toast.success('Colección actualizada');
      }
    } catch (error) {
      toast.error('Error al actualizar la colección');
    }
  };

  const handleDeleteCollection = async (id: string) => {
    try {
      const res = await fetch(`/api/collections?id=${id}`, { method: 'DELETE' });
      const result = await res.json();

      if (result.success) {
        setCollections(collections.filter((c) => c.id !== id));
        // Move bookmarks to uncategorized
        setBookmarks(
          bookmarks.map((b) => (b.collectionId === id ? { ...b, collectionId: null } : b))
        );
        toast.success('Colección eliminada');
      }
    } catch (error) {
      toast.error('Error al eliminar la colección');
    }
  };

  // Import/Export handlers
  const handleImport = async (file: File, source: string, createCollections: boolean) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('source', source);
    formData.append('createCollections', String(createCollections));

    const res = await fetch('/api/import', {
      method: 'POST',
      body: formData,
    });
    const result = await res.json();

    if (result.success) {
      fetchAllData();
      return result.data;
    }
    throw new Error(result.error);
  };

  const handleExport = async (format: 'html' | 'json' | 'csv', includeTags: boolean, includeNotes: boolean) => {
    const params = new URLSearchParams({ format, includeTags: String(includeTags), includeNotes: String(includeNotes) });
    const res = await fetch(`/api/export?${params}`);
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookmarks.${format}`;
    a.click();
    window.URL.revokeObjectURL(url);
    toast.success('Exportación completada');
  };

  // Navigation handler
  const handleSelectView = (view: 'all' | 'favorites' | 'readLater' | 'archived' | 'tag', tagId?: string) => {
    setSelectedView(view);
    setSelectedTagId(tagId || null);
    if (view !== 'all' || tagId) {
      setSelectedCollectionId(null);
    }
  };

  const handleSelectCollection = (id: string | null) => {
    setSelectedCollectionId(id);
    setSelectedView('all');
    setSelectedTagId(null);
  };

  // View title
  const viewTitle = React.useMemo(() => {
    switch (selectedView) {
      case 'favorites':
        return 'Favoritos';
      case 'readLater':
        return 'Leer Después';
      case 'archived':
        return 'Archivados';
      case 'tag':
        const tag = tags.find((t) => t.id === selectedTagId);
        return tag ? `Etiqueta: ${tag.name}` : 'Etiquetas';
      default:
        const collection = collections.find((c) => c.id === selectedCollectionId);
        return collection?.name || 'Todos los Bookmarks';
    }
  }, [selectedView, selectedTagId, selectedCollectionId, collections, tags]);

  return (
    <div className="min-h-screen bg-mesh text-white">
      {/* PWA Install Banner */}
      <div className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-violet-600 to-cyan-600 text-white py-2 px-4 text-center text-sm">
        <span className="flex items-center justify-center gap-2">
          <Sparkles className="w-4 h-4" />
          BookmarkVault - Instala esta app desde el menú del navegador
          <button
            onClick={() => {
              // @ts-ignore
              if (window.deferredPrompt) {
                // @ts-ignore
                window.deferredPrompt.prompt();
              }
            }}
            className="ml-2 underline hover:no-underline"
          >
            Instalar
          </button>
        </span>
      </div>

      <div className="flex h-screen pt-8">
        {/* Sidebar */}
        <AnimatePresence mode="wait">
          {sidebarOpen && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 280, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex-shrink-0 overflow-hidden"
            >
              <Sidebar
                collections={collections.map((c) => ({
                  ...c,
                  bookmarkCount: bookmarks.filter((b) => b.collectionId === c.id).length,
                }))}
                tags={tags}
                selectedCollectionId={selectedCollectionId}
                selectedView={selectedView}
                selectedTagId={selectedTagId}
                onSelectCollection={handleSelectCollection}
                onSelectView={handleSelectView}
                onAddCollection={handleAddCollection}
                onEditCollection={handleEditCollection}
                onDeleteCollection={handleDeleteCollection}
                bookmarkCounts={bookmarkCounts}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Content */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Header */}
          <header className="flex items-center gap-4 p-4 border-b border-white/10 backdrop-blur-xl bg-white/5">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-white hover:bg-white/10"
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>

            {/* Logo */}
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500 to-cyan-500 flex items-center justify-center">
                <BookmarkIcon className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-lg font-bold text-gradient hidden sm:block">BookmarkVault</h1>
            </div>

            {/* Search */}
            <div className="flex-1 max-w-xl">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  placeholder="Buscar bookmarks..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10 bg-white/10 border-white/10 text-white placeholder:text-gray-400 focus:border-violet-500"
                />
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setDarkMode(!darkMode)}
                className="text-white hover:bg-white/10"
              >
                {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={fetchAllData}
                className="text-white hover:bg-white/10"
              >
                <RefreshCw className="w-5 h-5" />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => setImportExportOpen(true)}
                className="text-white hover:bg-white/10"
              >
                <Upload className="w-5 h-5" />
              </Button>

              <Button
                onClick={() => {
                  setEditBookmark(null);
                  setAddModalOpen(true);
                }}
                className="bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-700 hover:to-cyan-700 text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Añadir</span>
              </Button>
            </div>
          </header>

          {/* Toolbar */}
          <div className="flex items-center justify-between p-4 border-b border-white/10 bg-white/5">
            <h2 className="text-xl font-semibold">{viewTitle}</h2>

            <div className="flex items-center gap-3">
              <span className="text-sm text-gray-400">{filteredBookmarks.length} bookmarks</span>

              {/* Sort */}
              <Select value={sortBy} onValueChange={(v: any) => setSortBy(v)}>
                <SelectTrigger className="w-32 bg-white/10 border-white/10 text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="createdAt">Fecha</SelectItem>
                  <SelectItem value="title">Título</SelectItem>
                  <SelectItem value="site">Sitio</SelectItem>
                </SelectContent>
              </Select>

              {/* View Mode */}
              <div className="flex items-center border border-white/10 rounded-lg overflow-hidden">
                {[
                  { mode: 'grid' as const, icon: Grid3X3, label: 'Grid' },
                  { mode: 'list' as const, icon: List, label: 'Lista' },
                  { mode: 'compact' as const, icon: Layout, label: 'Compacto' },
                  { mode: 'board' as const, icon: Network, label: 'Board' },
                ].map(({ mode, icon: Icon, label }) => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    title={label}
                    className={`p-2 transition-colors ${
                      viewMode === mode
                        ? 'bg-violet-500 text-white'
                        : 'text-gray-400 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Content */}
          {viewMode === 'board' ? (
            <BoardView
              bookmarks={filteredBookmarks}
              collections={collections}
              onEditBookmark={(b) => {
                setEditBookmark(b);
                setAddModalOpen(true);
              }}
              onDeleteBookmark={handleDeleteBookmark}
              onToggleFavorite={handleToggleFavorite}
            />
          ) : (
            <ScrollArea className="flex-1 scrollbar-thin">
              <div className="p-4">
                {isLoading ? (
                  // Loading Skeleton
                  <div
                    className={`grid gap-4 ${
                      viewMode === 'grid'
                        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                        : 'grid-cols-1'
                    }`}
                  >
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="space-y-3">
                        <Skeleton className="h-28 w-full bg-white/10" />
                        <Skeleton className="h-3 w-3/4 bg-white/10" />
                        <Skeleton className="h-3 w-1/2 bg-white/10" />
                      </div>
                    ))}
                  </div>
                ) : filteredBookmarks.length === 0 ? (
                  // Empty State
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center justify-center py-20 text-center"
                  >
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20 flex items-center justify-center mb-5">
                      <BookmarkIcon className="w-10 h-10 text-violet-400" />
                    </div>
                    <h3 className="text-lg font-semibold mb-2">No hay bookmarks</h3>
                    <p className="text-gray-400 mb-5 max-w-sm text-sm">
                      {searchQuery
                        ? 'No se encontraron resultados para tu búsqueda'
                        : 'Comienza añadiendo tu primer bookmark o importa tu colección'}
                    </p>
                    <div className="flex gap-3">
                      <Button
                        onClick={() => setAddModalOpen(true)}
                        size="sm"
                        className="bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-700 hover:to-cyan-700 text-white"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Añadir
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setImportExportOpen(true)}
                        className="border-white/20 text-white hover:bg-white/10"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Importar
                      </Button>
                    </div>
                  </motion.div>
                ) : (
                  // Bookmarks Grid/List
                  <motion.div
                    layout
                    className={`grid gap-3 ${
                      viewMode === 'grid'
                        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
                        : 'grid-cols-1'
                    }`}
                  >
                    <AnimatePresence>
                      {filteredBookmarks.map((bookmark) => (
                        <BookmarkCard
                          key={bookmark.id}
                          bookmark={bookmark}
                          viewMode={viewMode}
                          onEdit={(b) => {
                            setEditBookmark(b);
                            setAddModalOpen(true);
                          }}
                          onDelete={handleDeleteBookmark}
                          onToggleFavorite={handleToggleFavorite}
                          onToggleArchive={handleToggleArchive}
                          onToggleReadLater={handleToggleReadLater}
                        />
                      ))}
                    </AnimatePresence>
                  </motion.div>
                )}
              </div>
            </ScrollArea>
          )}
        </div>
      </div>

      {/* Add/Edit Bookmark Modal */}
      <AddBookmarkModal
        open={addModalOpen}
        onOpenChange={(open) => {
          setAddModalOpen(open);
          if (!open) setEditBookmark(null);
        }}
        onSubmit={editBookmark ? handleUpdateBookmark : handleAddBookmark}
        onFetchMetadata={handleFetchMetadata}
        collections={collections}
        editBookmark={editBookmark}
      />

      {/* Import/Export Modal */}
      <ImportExportModal
        open={importExportOpen}
        onOpenChange={setImportExportOpen}
        onImport={handleImport}
        onExport={handleExport}
      />
    </div>
  );
}
