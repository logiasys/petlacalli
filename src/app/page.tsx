'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus,
  Search,
  Grid3X3,
  List,
  Layout,
  PanelsTopLeft,
  Upload,
  Menu,
  X,
  Bookmark as BookmarkIcon,
  Sparkles,
  Moon,
  Sun,
  RefreshCw,
  Cloud,
  CloudOff,
  Network,
  CheckSquare,
  Trash2,
  Archive,
  Star,
  FolderOpen,
  Tag as TagIcon,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';

import { BookmarkCard } from '@/components/bookmarks/BookmarkCard';
import { AddBookmarkModal } from '@/components/bookmarks/AddBookmarkModal';
import { Sidebar } from '@/components/collections/Sidebar';
import { ImportExportModal } from '@/components/import-export/ImportExportModal';
import { BoardView } from '@/components/board/BoardView';
import { ResourceDashboard } from '@/components/dashboard/ResourceDashboard';
import { SpaceCanvasView } from '@/components/context/SpaceCanvasView';
import { BookmarkDetailPanel } from '@/components/bookmarks/BookmarkDetailPanel';
import { ClientPerformanceMonitor } from '@/components/performance/ClientPerformanceMonitor';
import { AppCommandPalette } from '@/components/shortcuts/AppCommandPalette';
import { ShortcutSettingsDialog } from '@/components/shortcuts/ShortcutSettingsDialog';
import { useShortcutPreferences } from '@/hooks/use-shortcut-preferences';
import { matchesShortcut, sanitizeShortcutMap, type ShortcutActionId, type ShortcutMap } from '@/lib/shortcuts';
import { SecretVaultProvider } from '@/components/vault/SecretVaultProvider';
import { VaultHardeningDialog } from '@/components/vault/VaultHardeningDialog';
import { fetchAuthSession, loginWithEmail, logoutSession } from '@/modules/auth/client';
import {
  createResource,
  createCollection,
  deleteResource,
  deleteCollection,
  fetchResourcePage,
  fetchCollections as fetchCollectionsService,
  fetchMetadata as fetchMetadataService,
  fetchTags as fetchTagsService,
  updateResource as updateResourceService,
  updateCollection as updateCollectionService,
  checkResourceLinks as checkResourceLinksService,
  importResources as importResourcesService,
} from '@/modules/resources/client';
import {
  addSpaceItems,
  createSpace,
  deleteSpace,
  deleteSpaceItem,
  fetchSpaces as fetchSpacesService,
  fetchSpaceItems as fetchSpaceItemsService,
  updateSpace as updateSpaceService,
  updateSpaceItem as updateSpaceItemService,
} from '@/modules/spaces/client';
import { seedLocalSnapshot, seedLocalSpaceItems } from '@/modules/sync/rxdb';
import {
  clearLegacySyncQueue,
  getLocalSyncMeta,
  loadSyncMeta,
  loadSyncQueue,
  runSyncCycle,
  type SyncRuntimeMeta,
} from '@/modules/sync/client';
import { migrateLegacySyncQueue } from '@/modules/sync/rxdb';

import type {
  Collection,
  AuthSession,
  Resource,
  ResourceInput,
  ResourceMetadata,
  Space,
  SpaceItem,
  Tag as TagType,
} from '@/types';

type ViewMode = 'grid' | 'list' | 'compact' | 'board' | 'dashboard';
type SelectedView = 'all' | 'favorites' | 'readLater' | 'archived' | 'tag' | 'space';
type FacetStatus = 'all' | 'active' | 'archived' | 'favorites' | 'readLater';

type CollectionBrowserEntry = Collection & {
  bookmarkCount: number;
  resourceCount: number;
};

type BrowserInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice?: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

interface SyncConflictView {
  operationId: string;
  entityType: string;
  entityId: string;
  reason: string;
}

type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated';

const DEFAULT_SYNC_META: SyncRuntimeMeta = loadSyncMeta();

const DEFAULT_AUTH_CONFIG: AuthSession['config'] = {
  allowlistConfigured: false,
  selfSignupEnabled: false,
  accessCodeRequired: true,
};

const RESOURCE_TYPE_LABELS: Record<string, string> = {
  all: 'Todos',
  link: 'Enlace',
  article: 'Articulo',
  video: 'Video',
  repo: 'Repo',
  code: 'Codigo',
  document: 'Documento',
  image: 'Imagen',
  audio: 'Audio',
  social: 'Social',
  tool: 'Herramienta',
  note: 'Nota',
  space: 'Espacio',
  dataset: 'Dataset',
  person: 'Persona',
  secret: 'Secreto',
};

export default function BookmarkVaultPage() {
  // State
  const [bookmarks, setBookmarks] = React.useState<Resource[]>([]);
  const [collections, setCollections] = React.useState<Collection[]>([]);
  const [tags, setTags] = React.useState<TagType[]>([]);
  const [spaces, setSpaces] = React.useState<Space[]>([]);
  const [spaceItems, setSpaceItems] = React.useState<SpaceItem[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [authStatus, setAuthStatus] = React.useState<AuthStatus>('checking');
  const [authSession, setAuthSession] = React.useState<AuthSession | null>(null);
  const [loginEmail, setLoginEmail] = React.useState('');
  const [loginName, setLoginName] = React.useState('');
  const [loginAccessCode, setLoginAccessCode] = React.useState('');
  const [isAuthenticating, setIsAuthenticating] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [viewMode, setViewMode] = React.useState<ViewMode>('grid');
  const [sortBy, setSortBy] = React.useState<'createdAt' | 'title' | 'site'>('createdAt');
  const [isCheckingLinks, setIsCheckingLinks] = React.useState(false);
  const [isRunningAutomation, setIsRunningAutomation] = React.useState(false);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = React.useState<Set<string>>(new Set());
  const [selectMode, setSelectMode] = React.useState(false);

  // UI state
  const [sidebarOpen, setSidebarOpen] = React.useState(true);
  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [importExportOpen, setImportExportOpen] = React.useState(false);
  const [editBookmark, setEditBookmark] = React.useState<Resource | null>(null);
  const [detailBookmark, setDetailBookmark] = React.useState<Resource | null>(null);
  const [darkMode, setDarkMode] = React.useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false);
  const [shortcutSettingsOpen, setShortcutSettingsOpen] = React.useState(false);
  const [installPrompt, setInstallPrompt] = React.useState<BrowserInstallPromptEvent | null>(null);
  const [showInstallBanner, setShowInstallBanner] = React.useState(false);
  const [installHint, setInstallHint] = React.useState('Instala esta app desde el menu del navegador');
  const [isMacPlatform, setIsMacPlatform] = React.useState(false);
  const [syncConflicts, setSyncConflicts] = React.useState<SyncConflictView[]>([]);
  const [syncMeta, setSyncMeta] = React.useState<SyncRuntimeMeta>(DEFAULT_SYNC_META);
  const [swUpdateReady, setSwUpdateReady] = React.useState(false);

  // Navigation state
  const [selectedCollectionId, setSelectedCollectionId] = React.useState<string | null>(null);
  const [selectedView, setSelectedView] = React.useState<SelectedView>('all');
  const [selectedTagId, setSelectedTagId] = React.useState<string | null>(null);
  const [selectedSpaceId, setSelectedSpaceId] = React.useState<string | null>(null);
  const [facetResourceType, setFacetResourceType] = React.useState<string>('all');
  const [facetStatus, setFacetStatus] = React.useState<FacetStatus>('all');
  const [facetTagId, setFacetTagId] = React.useState<string>('all');
  const [facetSpaceId, setFacetSpaceId] = React.useState<string>('all');
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);
  const { shortcuts, setAllShortcuts, resetShortcuts } = useShortcutPreferences();

  // Drag and drop
  const [draggedBookmark, setDraggedBookmark] = React.useState<Resource | null>(null);
  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const bk = bookmarks.find((b) => b.id === event.active.id);
    setDraggedBookmark(bk || null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setDraggedBookmark(null);
    const { active, over } = event;
    if (!over) return;

    const bookmarkId = active.id as string;
    const collectionId = (over.id as string).replace('collection-drop-', '');

    try {
      await fetch('/api/bookmarks', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: bookmarkId, collectionId }),
      });
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bookmarkId ? { ...b, collectionId } : b))
      );
      const col = collections.find((c) => c.id === collectionId);
      toast.success(`Movido a ${col?.name || 'colección'}`);
    } catch {
      toast.error('Error al mover bookmark');
    }
  };

  const resetWorkspaceState = React.useCallback(() => {
    setBookmarks([]);
    setCollections([]);
    setTags([]);
    setSpaces([]);
    setSpaceItems([]);
    setSelectedIds(new Set());
    setSelectMode(false);
    setDetailBookmark(null);
    setEditBookmark(null);
  }, []);

  React.useEffect(() => {
    const handleSwUpdateReady = () => {
      setSwUpdateReady(true);
      toast.info('Hay una actualización disponible', {
        description: 'Puedes aplicarla sin perder tu sesión actual.',
      });
    };

    window.addEventListener('petlacalli-sw-update-ready', handleSwUpdateReady as EventListener);
    return () => {
      window.removeEventListener('petlacalli-sw-update-ready', handleSwUpdateReady as EventListener);
    };
  }, []);

  const handleApplyPwaUpdate = async () => {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration?.waiting) {
        registration.waiting.postMessage({ type: 'SKIP_WAITING' });
      }
      setTimeout(() => window.location.reload(), 600);
    } catch (error) {
      console.error('Error applying PWA update:', error);
      toast.error('No se pudo aplicar la actualización');
    }
  };

  React.useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode]);

  React.useEffect(() => {
    setIsMacPlatform(/Mac|iPhone|iPad|iPod/.test(window.navigator.platform));
  }, []);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem('petlacalli.sync.conflicts.v1');
      if (!raw) return;
      const parsed = JSON.parse(raw) as SyncConflictView[];
      if (Array.isArray(parsed)) setSyncConflicts(parsed.slice(0, 20));
    } catch {
      // ignore invalid local cache
    }
  }, []);

  React.useEffect(() => {
    const detectBrowser = () => {
      const userAgent = window.navigator.userAgent.toLowerCase();

      if (/iphone|ipad|ipod/.test(userAgent) && /safari/.test(userAgent) && !/crios|fxios|edgios/.test(userAgent)) {
        return 'ios-safari';
      }

      if (/safari/.test(userAgent) && !/chrome|chromium|crios|edg/.test(userAgent)) {
        return 'safari';
      }

      if (/edg/.test(userAgent)) {
        return 'edge';
      }

      if (/firefox|fxios/.test(userAgent)) {
        return 'firefox';
      }

      if (/chrome|chromium|crios/.test(userAgent)) {
        return 'chrome';
      }

      return 'unknown';
    };

    const browser = detectBrowser();
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;

    if (standalone) {
      setShowInstallBanner(false);
      return;
    }

    const installMessageByBrowser: Record<string, string> = {
      chrome: 'Instala esta app con el icono de instalar en la barra de direcciones',
      edge: 'Instala esta app desde el menu de Edge o con el boton de app en la barra',
      firefox: 'Firefox no expone instalacion PWA completa aqui; usa la app desde el navegador o empaquetala como extension',
      safari: 'En Safari usa Compartir > Anadir a pantalla de inicio',
      'ios-safari': 'En Safari usa Compartir > Anadir a pantalla de inicio',
      unknown: 'Instala esta app desde el menu del navegador',
    };

    setInstallHint(installMessageByBrowser[browser] || installMessageByBrowser.unknown);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BrowserInstallPromptEvent);
      setShowInstallBanner(true);
    };

    const handleAppInstalled = () => {
      setInstallPrompt(null);
      setShowInstallBanner(false);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    if (browser === 'safari' || browser === 'ios-safari' || browser === 'firefox') {
      setShowInstallBanner(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) {
      toast.info(installHint);
      return;
    }

    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;

      if (choice?.outcome === 'accepted') {
        setShowInstallBanner(false);
      }
    } catch (error) {
      console.error('Error showing install prompt:', error);
      toast.error('No se pudo abrir el instalador');
    } finally {
      setInstallPrompt(null);
    }
  };

  const handleOpenFloating = async () => {
    const canUseDocumentPip = typeof window !== 'undefined' && 'documentPictureInPicture' in window;
    try {
      if (canUseDocumentPip) {
        const pipWindow = await (window as unknown as Window & {
          documentPictureInPicture: { requestWindow(options: { width: number; height: number }): Promise<Window> };
        }).documentPictureInPicture.requestWindow({
          width: 420,
          height: 720,
        });

        pipWindow.document.body.style.margin = '0';
        const iframe = pipWindow.document.createElement('iframe');
        iframe.src = `${window.location.origin}/floating`;
        iframe.style.width = '100vw';
        iframe.style.height = '100vh';
        iframe.style.border = '0';
        pipWindow.document.body.appendChild(iframe);
        return;
      }
      window.open('/floating', 'petlacalli-floating', 'popup=yes,width=420,height=720,resizable=yes');
    } catch (error) {
      console.error('Error opening floating mode:', error);
      window.open('/floating', 'petlacalli-floating', 'width=420,height=720');
    }
  };

  React.useEffect(() => {
    if (!selectedSpaceId) {
      setSpaceItems([]);
      return;
    }
    void fetchSpaceItems(selectedSpaceId);
  }, [selectedSpaceId]);

  React.useEffect(() => {
    void (async () => {
      try {
        const legacyQueue = loadSyncQueue();
        if (legacyQueue.length === 0) return;
        await migrateLegacySyncQueue(legacyQueue);
        clearLegacySyncQueue();
      } catch (error) {
        console.error('Error migrating legacy sync queue:', error);
      }
    })();
  }, []);


  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const refreshLocalSyncMeta = () => {
      void getLocalSyncMeta(navigator.onLine ? loadSyncMeta().status : 'offline').then(setSyncMeta).catch((error) => {
        console.error('Error refreshing local sync status:', error);
      });
    };

    refreshLocalSyncMeta();
    window.addEventListener('online', refreshLocalSyncMeta);
    window.addEventListener('offline', refreshLocalSyncMeta);
    return () => {
      window.removeEventListener('online', refreshLocalSyncMeta);
      window.removeEventListener('offline', refreshLocalSyncMeta);
    };
  }, []);

  const fetchSpaces = async () => {
    try {
      const spacesData = await fetchSpacesService();
      if (spacesData.success) {
        setSpaces(spacesData.data || []);
      }
    } catch (error) {
      console.error('Error fetching spaces:', error);
    }
  };

  const fetchSpaceItems = async (spaceId: string) => {
    try {
      const data = await fetchSpaceItemsService(spaceId);
      if (data.success) {
        const nextItems = data.data || [];
        setSpaceItems(nextItems);
        void seedLocalSpaceItems(nextItems).catch((error) => {
          console.error('Error seeding local space items:', error);
        });
      } else {
        const reason = data.error || 'No se pudieron cargar los items del espacio';
        throw new Error(reason);
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'Error desconocido';
      console.error('Error fetching space items:', error);
      toast.error('Error al cargar items del espacio', {
        description: message.length > 220 ? `${message.slice(0, 220)}...` : message,
      });
    }
  };

  const fetchAllBookmarks = async () => {
    const allBookmarks: Resource[] = [];
    let page = 1;
    const limit = 200;
    let hasMore = true;

    while (hasMore) {
      const payload = await fetchResourcePage(page, limit);

      if (!payload.success) {
        throw new Error(payload.error || 'No se pudieron cargar los bookmarks');
      }

      if (Array.isArray(payload.data)) {
        allBookmarks.push(...payload.data);
      }

      hasMore = Boolean(payload.pagination?.hasMore);
      page += 1;
    }

    return allBookmarks;
  };

  const fetchAllData = async (trySeed = true) => {
    setIsLoading(true);
    try {
      const [bookmarksResult, collectionsResult, tagsResult, spacesResult] = await Promise.allSettled([
        fetchAllBookmarks(),
        fetchCollectionsService(),
        fetchTagsService(),
        fetchSpacesService(),
      ]);

      if (bookmarksResult.status !== 'fulfilled') {
        throw bookmarksResult.reason instanceof Error
          ? bookmarksResult.reason
          : new Error('No se pudieron cargar los bookmarks');
      }

      const bookmarksData = bookmarksResult.value;
      const collectionsRes = collectionsResult.status === 'fulfilled' ? collectionsResult.value : null;
      const tagsRes = tagsResult.status === 'fulfilled' ? tagsResult.value : null;
      const spacesRes = spacesResult.status === 'fulfilled' ? spacesResult.value : null;

      setBookmarks(bookmarksData);
      if (collectionsRes?.success) setCollections(collectionsRes.data || []);
      else setCollections([]);
      if (tagsRes?.success) setTags(tagsRes.data || []);
      else setTags([]);
      if (spacesRes?.success) setSpaces(spacesRes.data || []);
      else setSpaces([]);
      void seedLocalSnapshot({
        resources: bookmarksData,
        collections: collectionsRes?.data || [],
        tags: tagsRes?.data || [],
        spaces: spacesRes?.data || [],
      }).catch((error) => {
        console.error('Error seeding local snapshot:', error);
      });

      void getLocalSyncMeta('online').then(setSyncMeta).catch((error) => {
        console.error('Error reading local sync meta:', error);
      });

      if (selectedSpaceId) {
        await fetchSpaceItems(selectedSpaceId);
      }

      // If no data, try to seed
      if (trySeed && bookmarksData.length === 0) {
        const seedRes = await fetch('/api/seed');
        const seedData = await seedRes.json();
        if (seedData.success && seedData.bookmarksCreated > 0) {
          return fetchAllData(false);
        }
      }
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : typeof error === 'string'
            ? error
            : 'Error desconocido';
      if (/authentication required/i.test(message)) {
        resetWorkspaceState();
        setAuthStatus('unauthenticated');
        setAuthSession((previous) => ({
          authenticated: false,
          user: null,
          config: previous?.config || DEFAULT_AUTH_CONFIG,
        }));
        setIsLoading(false);
        return;
      }
      console.error('Error fetching data:', error);
      toast.error('Error al cargar los datos', {
        description: message.length > 220 ? `${message.slice(0, 220)}...` : message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const bootstrapSession = React.useCallback(async () => {
    setAuthStatus('checking');
    setIsLoading(true);
    try {
      const response = await fetchAuthSession();
      if (!response.success) {
        throw new Error(response.error || 'No se pudo verificar la sesión');
      }

      const nextSession = response.data || {
        authenticated: false,
        user: null,
        config: DEFAULT_AUTH_CONFIG,
      };

      setAuthSession(nextSession);

      if (nextSession.authenticated && nextSession.user) {
        setAuthStatus('authenticated');
        await fetchAllData();
        return;
      }

      resetWorkspaceState();
      setAuthStatus('unauthenticated');
      setIsLoading(false);
    } catch (error) {
      console.error('Error bootstrapping session:', error);
      resetWorkspaceState();
      setAuthSession({
        authenticated: false,
        user: null,
        config: DEFAULT_AUTH_CONFIG,
      });
      setAuthStatus('unauthenticated');
      setIsLoading(false);
      toast.error('No se pudo verificar la sesión');
    }
  }, [resetWorkspaceState]);

  React.useEffect(() => {
    void bootstrapSession();
  }, [bootstrapSession]);


  const handleLoginSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!loginEmail.trim()) {
      toast.error('Ingresa un correo para continuar');
      return;
    }

    if ((authSession?.config || DEFAULT_AUTH_CONFIG).accessCodeRequired && !loginAccessCode.trim()) {
      toast.error('Ingresa el código de acceso para verificar tu identidad');
      return;
    }

    setIsAuthenticating(true);
    try {
      const response = await loginWithEmail({
        email: loginEmail.trim(),
        name: loginName.trim() || undefined,
        accessCode: loginAccessCode.trim() || undefined,
      });

      if (!response.success) {
        throw new Error(response.error || 'No se pudo iniciar sesión');
      }

      toast.success('Sesión iniciada');
      await bootstrapSession();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'No se pudo iniciar sesión';
      toast.error(message);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logoutSession();
    } catch (error) {
      console.error('Error logging out:', error);
    } finally {
      resetWorkspaceState();
      setAuthSession((previous) => ({
        authenticated: false,
        user: null,
        config: previous?.config || DEFAULT_AUTH_CONFIG,
      }));
      setAuthStatus('unauthenticated');
      setIsLoading(false);
      toast.success('Sesión cerrada');
    }
  };

  const handleRunSyncNow = React.useCallback(async (forceFullPull = false, silent = false) => {
    setSyncMeta((previous) => {
      const optimisticStatus = previous.failedCount > 0 || previous.pendingCount > 0 ? 'retrying' : 'syncing';
      return { ...previous, status: optimisticStatus, lastAttemptAt: new Date().toISOString() };
    });
    const nextMeta = await runSyncCycle({ forceFullPull });
    setSyncMeta(nextMeta);

    if (nextMeta.status === 'error') {
      if (!silent) toast.error('Sync local-first falló', { description: nextMeta.lastError || 'Revisa conectividad o sesión.' });
      return;
    }

    if (nextMeta.status === 'offline') {
      if (!silent) toast.warning('Sin conexión: los cambios quedan en cola local');
      return;
    }

    if (nextMeta.status === 'conflict') {
      if (!silent) toast.warning(`Sync completado con ${nextMeta.conflictCount} conflicto(s)`);
      return;
    }

    if (!silent) toast.success('Sync local-first actualizado');
  }, []);


  React.useEffect(() => {
    if (authStatus !== 'authenticated') return;

    void handleRunSyncNow(false, true).catch((error) => {
      console.error('Initial sync cycle failed:', error);
    });

    const interval = window.setInterval(() => {
      void handleRunSyncNow(false, true).catch((error) => {
        console.error('Scheduled sync cycle failed:', error);
      });
    }, 60_000);

    return () => window.clearInterval(interval);
  }, [authStatus, handleRunSyncNow]);

  // Helper: get all descendant collection IDs (including self)
  const getDescendantCollectionIds = React.useCallback(
    (parentId: string): Set<string> => {
      const ids = new Set<string>([parentId]);
      const addChildren = (pid: string) => {
        collections.filter((collection) => collection.parentId === pid).forEach((child) => {
          ids.add(child.id);
          addChildren(child.id);
        });
      };
      addChildren(parentId);
      return ids;
    },
    [collections]
  );

  const filteredBookmarks = React.useMemo(() => {
    let result = [...bookmarks];
    const bookmarkIdsInSpace = new Set(
      spaceItems
        .filter((item) => item.kind === 'bookmark' && item.bookmarkId)
        .map((item) => item.bookmarkId as string)
    );

    switch (selectedView) {
      case 'favorites':
        result = result.filter((bookmark) => bookmark.isFavorite);
        break;
      case 'readLater':
        result = result.filter((bookmark) => bookmark.readLater);
        break;
      case 'archived':
        result = result.filter((bookmark) => bookmark.isArchived);
        break;
      case 'tag':
        if (selectedTagId) {
          result = result.filter((bookmark) => bookmark.tags?.some((tag) => tag.id === selectedTagId));
        }
        break;
      case 'space':
        result = result.filter((bookmark) => bookmarkIdsInSpace.has(bookmark.id));
        break;
      case 'all':
      default:
        if (selectedCollectionId) {
          const descendantIds = getDescendantCollectionIds(selectedCollectionId);
          result = result.filter((bookmark) => bookmark.collectionId && descendantIds.has(bookmark.collectionId));
        }
        result = result.filter((bookmark) => !bookmark.isArchived);
        break;
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (bookmark) =>
          bookmark.title?.toLowerCase().includes(query) ||
          bookmark.description?.toLowerCase().includes(query) ||
          bookmark.url.toLowerCase().includes(query) ||
          bookmark.tags?.some((tag) => tag.name.toLowerCase().includes(query))
      );
    }

    if (facetResourceType !== 'all') {
      result = result.filter((bookmark) => (bookmark.resourceType || 'link') === facetResourceType);
    }

    if (facetStatus === 'active') {
      result = result.filter((bookmark) => !bookmark.isArchived);
    } else if (facetStatus === 'archived') {
      result = result.filter((bookmark) => bookmark.isArchived);
    } else if (facetStatus === 'favorites') {
      result = result.filter((bookmark) => bookmark.isFavorite);
    } else if (facetStatus === 'readLater') {
      result = result.filter((bookmark) => bookmark.readLater);
    }

    if (facetTagId !== 'all') {
      result = result.filter((bookmark) => bookmark.tags?.some((tag) => tag.id === facetTagId));
    }

    if (facetSpaceId !== 'all') {
      const idsInSelectedSpace = new Set(
        spaceItems
          .filter((item) => item.spaceId === facetSpaceId && item.kind === 'bookmark' && item.bookmarkId)
          .map((item) => item.bookmarkId as string)
      );
      result = result.filter((bookmark) => idsInSelectedSpace.has(bookmark.id));
    }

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
  }, [
    bookmarks,
    selectedView,
    selectedCollectionId,
    selectedTagId,
    spaceItems,
    searchQuery,
    sortBy,
    facetResourceType,
    facetStatus,
    facetTagId,
    facetSpaceId,
  ]);
  const deferredFilteredBookmarks = React.useDeferredValue(filteredBookmarks);

  const availableResourceTypes = React.useMemo(() => {
    const values = new Set<string>();
    for (const bookmark of bookmarks) {
      values.add(bookmark.resourceType || 'link');
    }
    return ['all', ...Array.from(values).sort()];
  }, [bookmarks]);

  const topTypeBreakdown = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const resource of filteredBookmarks) {
      const type = resource.resourceType || 'link';
      counts.set(type, (counts.get(type) || 0) + 1);
    }

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([type, count]) => ({
        type,
        label: RESOURCE_TYPE_LABELS[type] || type,
        count,
      }));
  }, [filteredBookmarks]);

  const bookmarkCounts = React.useMemo(
    () => ({
      all: bookmarks.filter((bookmark) => !bookmark.isArchived).length,
      favorites: bookmarks.filter((bookmark) => bookmark.isFavorite).length,
      readLater: bookmarks.filter((bookmark) => bookmark.readLater).length,
      archived: bookmarks.filter((bookmark) => bookmark.isArchived).length,
    }),
    [bookmarks]
  );

  const selectedSpace = React.useMemo(
    () => spaces.find((space) => space.id === selectedSpaceId) || null,
    [spaces, selectedSpaceId]
  );

  const collectionLookup = React.useMemo(
    () => new Map(collections.map((collection) => [collection.id, collection])),
    [collections]
  );

  const getChildCollectionIds = React.useCallback(
    (parentId: string | null) => collections.filter((collection) => collection.parentId === parentId).map((collection) => collection.id),
    [collections]
  );

  const getCollectionPathLabel = React.useCallback(
    (collectionId: string | null) => {
      if (!collectionId) {
        return null;
      }

      const parts: string[] = [];
      let currentId: string | null = collectionId;

      while (currentId) {
        const currentCollection = collectionLookup.get(currentId);
        if (!currentCollection) {
          break;
        }

        parts.unshift(currentCollection.name);
        currentId = currentCollection.parentId;
      }

      return parts.join(' / ');
    },
    [collectionLookup]
  );

  const collectionsWithCounts = React.useMemo<CollectionBrowserEntry[]>(() => {
    const activeBookmarks = bookmarks.filter((bookmark) => !bookmark.isArchived);

    return collections.map((collection) => {
      const descendantIds = getDescendantCollectionIds(collection.id);
      return {
        ...collection,
        bookmarkCount: activeBookmarks.filter((bookmark) => bookmark.collectionId && descendantIds.has(bookmark.collectionId)).length,
        resourceCount: activeBookmarks.filter((bookmark) => bookmark.collectionId === collection.id).length,
      };
    });
  }, [collections, bookmarks, getDescendantCollectionIds]);

  const visibleBoardCollections = React.useMemo(() => {
    if (selectedView === 'space') {
      return [] as CollectionBrowserEntry[];
    }

    if (selectedView === 'all' && selectedCollectionId) {
      const descendantIds = getDescendantCollectionIds(selectedCollectionId);
      return collectionsWithCounts.filter((collection) => descendantIds.has(collection.id));
    }

    if (selectedView === 'all' && !selectedCollectionId && !searchQuery.trim()) {
      return collectionsWithCounts;
    }

    const relevantIds = new Set<string>();

    for (const bookmark of filteredBookmarks) {
      let currentId = bookmark.collectionId;
      while (currentId) {
        relevantIds.add(currentId);
        currentId = collectionLookup.get(currentId)?.parentId || null;
      }
    }

    return collectionsWithCounts.filter((collection) => relevantIds.has(collection.id));
  }, [selectedView, selectedCollectionId, searchQuery, filteredBookmarks, collectionsWithCounts, getDescendantCollectionIds, collectionLookup]);

  const visibleBrowserCollections = React.useMemo(() => {
    if (selectedView !== 'all') {
      return [] as CollectionBrowserEntry[];
    }

    if (searchQuery.trim()) {
      return [] as CollectionBrowserEntry[];
    }

    if (selectedCollectionId) {
      const childIds = new Set(getChildCollectionIds(selectedCollectionId));
      return collectionsWithCounts.filter((collection) => childIds.has(collection.id));
    }

    return collectionsWithCounts.filter((collection) => !collection.parentId);
  }, [selectedView, searchQuery, selectedCollectionId, getChildCollectionIds, collectionsWithCounts]);

  const handleOpenDashboardCollection = React.useCallback((collectionId: string | null) => {
    setSelectedCollectionId(collectionId);
    setSelectedView('all');
    setViewMode('grid');
  }, []);

  // Bookmark handlers
  const handleAddBookmark = async (data: ResourceInput) => {
    try {
      const result = await createResource(data);

      if (result.success && result.data) {
        setBookmarks([result.data, ...bookmarks]);
        toast.success('Bookmark añadido correctamente');
      } else {
        if (result.error?.includes('already exists')) {
          toast.warning('Ya existe un bookmark con esta URL');
        }
        throw new Error(result.error);
      }
    } catch (error) {
      toast.error('Error al añadir el bookmark');
      throw error;
    }
  };

  const handleUpdateBookmark = async (data: ResourceInput) => {
    try {
      if (!editBookmark?.id) {
        throw new Error('No bookmark selected');
      }

      const result = await updateResourceService(editBookmark.id, data);

      if (result.success && result.data) {
        const updatedBookmark = result.data;
        setBookmarks(bookmarks.map((bookmark) => (bookmark.id === editBookmark.id ? updatedBookmark : bookmark)));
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
      const result = await deleteResource(id);

      if (result.success) {
        setBookmarks(bookmarks.filter((bookmark) => bookmark.id !== id));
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
      await updateResourceService(id, { isFavorite });
      setBookmarks(bookmarks.map((bookmark) => (bookmark.id === id ? { ...bookmark, isFavorite } : bookmark)));
      toast.success(isFavorite ? 'Añadido a favoritos' : 'Quitado de favoritos');
    } catch (error) {
      toast.error('Error al actualizar');
    }
  };

  const handleToggleArchive = async (id: string, isArchived: boolean) => {
    try {
      await updateResourceService(id, { isArchived });
      setBookmarks(bookmarks.map((bookmark) => (bookmark.id === id ? { ...bookmark, isArchived } : bookmark)));
      toast.success(isArchived ? 'Archivado' : 'Desarchivado');
    } catch (error) {
      toast.error('Error al actualizar');
    }
  };

  const handleToggleReadLater = async (id: string, readLater: boolean) => {
    try {
      await updateResourceService(id, { readLater });
      setBookmarks(bookmarks.map((bookmark) => (bookmark.id === id ? { ...bookmark, readLater } : bookmark)));
      toast.success(readLater ? 'Añadido a leer después' : 'Quitado de leer después');
    } catch (error) {
      toast.error('Error al actualizar');
    }
  };

  const handleFetchMetadata = async (url: string): Promise<ResourceMetadata | null> => {
    try {
      const result = await fetchMetadataService(url);
      return result.success ? result.data || null : null;
    } catch (error) {
      console.error('Error fetching metadata:', error);
      return null;
    }
  };

  const handleUpdateNotes = async (id: string, notes: string) => {
    try {
      await updateResourceService(id, { notes });
      setBookmarks(bookmarks.map((b) => (b.id === id ? { ...b, notes } : b)));
      // Also update the detail panel bookmark
      setDetailBookmark((prev) => (prev && prev.id === id ? { ...prev, notes } : prev));
    } catch {
      toast.error('Error al guardar notas');
    }
  };

  const handleCheckLinks = async () => {
    if (filteredBookmarks.length === 0) return;

    setIsCheckingLinks(true);
    try {
      const result = await checkResourceLinksService(
        filteredBookmarks.map((bookmark) => bookmark.id).slice(0, 80)
      );

      if (!result.success) {
        throw new Error(result.error || 'Failed to check links');
      }

      const telemetry = result.data;
      if (!telemetry) {
        throw new Error('Missing link check data');
      }

      const updates = new Map<string, { httpStatus: number | null; lastChecked: string }>();
      for (const item of telemetry.updated || []) {
        updates.set(item.id, { httpStatus: item.httpStatus, lastChecked: item.lastChecked });
      }

      setBookmarks((current) =>
        current.map((bookmark) =>
          updates.has(bookmark.id)
            ? {
                ...bookmark,
                httpStatus: updates.get(bookmark.id)!.httpStatus,
                lastChecked: new Date(updates.get(bookmark.id)!.lastChecked),
              }
            : bookmark
        )
      );

      toast.success(
        `Links revisados: ${telemetry.checked}. OK: ${telemetry.ok}, posibles rotos: ${telemetry.broken}`
      );
    } catch (error) {
      console.error('Error checking links:', error);
      toast.error('No se pudieron revisar los enlaces');
    } finally {
      setIsCheckingLinks(false);
    }
  };

  const handleRunAutomation = async () => {
    setIsRunningAutomation(true);
    try {
      const response = await fetch('/api/bookmarks/automation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ids: filteredBookmarks.map((bookmark) => bookmark.id).slice(0, 180),
          apply: true,
        }),
      });
      const result = (await response.json()) as {
        success?: boolean;
        error?: string;
        data?: {
          scanned: number;
          duplicateGroups: number;
          classified: number;
          tagsApplied: number;
        };
      };

      if (!result.success || !result.data) {
        throw new Error(result.error || 'No se pudo ejecutar automatización');
      }

      toast.success(
        `Automatización: ${result.data.scanned} revisados · ${result.data.duplicateGroups} grupos duplicados · ${result.data.classified} clasificados · ${result.data.tagsApplied} tags aplicados`
      );
      await fetchAllData(false);
    } catch (error) {
      console.error('Automation error:', error);
      toast.error('No se pudieron aplicar sugerencias automáticas');
    } finally {
      setIsRunningAutomation(false);
    }
  };

  // Bulk action handlers
  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAll = () => {
    if (selectedIds.size === filteredBookmarks.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredBookmarks.map((b) => b.id)));
    }
  };

  const handleExitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
  };

  const handleBatchAction = async (action: string, value?: string | string[]) => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);

    try {
      const res = await fetch('/api/bookmarks/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids, action, value }),
      });
      const result = await res.json();

      if (!result.success) throw new Error(result.error);

      // Update local state
      switch (action) {
        case 'delete':
          setBookmarks((prev) => prev.filter((b) => !selectedIds.has(b.id)));
          toast.success(`${result.data.affected} bookmarks eliminados`);
          break;
        case 'archive':
          setBookmarks((prev) =>
            prev.map((b) => (selectedIds.has(b.id) ? { ...b, isArchived: true } : b))
          );
          toast.success(`${result.data.affected} bookmarks archivados`);
          break;
        case 'unarchive':
          setBookmarks((prev) =>
            prev.map((b) => (selectedIds.has(b.id) ? { ...b, isArchived: false } : b))
          );
          toast.success(`${result.data.affected} bookmarks desarchivados`);
          break;
        case 'favorite':
          setBookmarks((prev) =>
            prev.map((b) => (selectedIds.has(b.id) ? { ...b, isFavorite: true } : b))
          );
          toast.success(`${result.data.affected} bookmarks marcados como favoritos`);
          break;
        case 'unfavorite':
          setBookmarks((prev) =>
            prev.map((b) => (selectedIds.has(b.id) ? { ...b, isFavorite: false } : b))
          );
          toast.success(`Favorito quitado de ${result.data.affected} bookmarks`);
          break;
        case 'moveToCollection':
          setBookmarks((prev) =>
            prev.map((b) => (selectedIds.has(b.id) ? { ...b, collectionId: value as string || null } : b))
          );
          toast.success(`${result.data.affected} bookmarks movidos`);
          break;
        case 'addTags':
          await fetchAllData(false);
          toast.success(`Tags añadidos a ${result.data.affected} bookmarks`);
          break;
        default:
          await fetchAllData(false);
          toast.success(`Acción completada en ${result.data.affected} bookmarks`);
      }

      handleExitSelectMode();
    } catch (error) {
      console.error('Batch action error:', error);
      toast.error('Error al ejecutar la acción en lote');
    }
  };

  // Collection handlers
  const handleAddCollection = async (name: string, parentId?: string, color?: string) => {
    try {
      const result = await createCollection({ name, parentId, color });

      if (result.success && result.data) {
        setCollections([...collections, result.data]);
        toast.success('Colección creada');
        return true;
      }
      throw new Error(result.error || 'No se pudo crear la colección');
    } catch (error) {
      toast.error('Error al crear la colección');
      return false;
    }
  };

  const handleEditCollection = async (id: string, name: string, color?: string) => {
    try {
      const result = await updateCollectionService(id, { name, color });

      if (result.success && result.data) {
        const updatedCollection = result.data;
        setCollections(collections.map((collection) => (collection.id === id ? updatedCollection : collection)));
        toast.success('Colección actualizada');
        return true;
      }
      throw new Error(result.error || 'No se pudo actualizar la colección');
    } catch (error) {
      toast.error('Error al actualizar la colección');
      return false;
    }
  };

  const handleDeleteCollection = async (id: string) => {
    try {
      const result = await deleteCollection(id);

      if (result.success) {
        setCollections(collections.filter((collection) => collection.id !== id));
        setBookmarks(
          bookmarks.map((bookmark) =>
            bookmark.collectionId === id ? { ...bookmark, collectionId: null } : bookmark
          )
        );
        toast.success('Colección eliminada');
      }
    } catch (error) {
      toast.error('Error al eliminar la colección');
    }
  };

  // Space handlers
  const handleAddSpace = async (name: string) => {
    try {
      const result = await createSpace({ name });

      if (!result.success || !result.data) {
        throw new Error(result.error || 'No se pudo crear el espacio');
      }

      await fetchSpaces();
      setSelectedSpaceId(result.data.id);
      setSelectedView('space');
      setViewMode('board');
      toast.success('Espacio creado');
      return true;
    } catch (error) {
      console.error('Error creating space:', error);
      toast.error(error instanceof Error ? error.message : 'Error al crear el espacio');
      return false;
    }
  };

  const handleEditSpace = async (id: string, name: string) => {
    try {
      const result = await updateSpaceService(id, { name });

      if (!result.success) {
        throw new Error(result.error || 'No se pudo actualizar el espacio');
      }

      await fetchSpaces();
      toast.success('Espacio actualizado');
      return true;
    } catch (error) {
      console.error('Error updating space:', error);
      toast.error(error instanceof Error ? error.message : 'Error al actualizar el espacio');
      return false;
    }
  };

  const handleDeleteSpace = async (id: string) => {
    try {
      const result = await deleteSpace(id);

      if (result.success) {
        setSpaces((current) => current.filter((space) => space.id !== id));
        if (selectedSpaceId === id) {
          setSelectedSpaceId(null);
          setSelectedView('all');
          setSpaceItems([]);
        }
        toast.success('Espacio eliminado');
      }
    } catch (error) {
      toast.error('Error al eliminar el espacio');
    }
  };

  const handleImportBookmarksToSpace = async (bookmarkIds: string[]) => {
    if (!selectedSpaceId || bookmarkIds.length === 0) return;

    try {
      const result = await addSpaceItems({ spaceId: selectedSpaceId, bookmarkIds });

      if (!result.success) {
        throw new Error(result.error || 'No se pudieron importar recursos al espacio');
      }

      if (Array.isArray(result.data) && result.data.length > 0) {
        setSpaceItems((current) => {
          const nextItems = [...current];
          const existingIds = new Set(current.map((item) => item.id));

          for (const item of result.data as SpaceItem[]) {
            if (!existingIds.has(item.id)) {
              nextItems.push(item);
              existingIds.add(item.id);
            }
          }

          return nextItems;
        });
      } else {
        await fetchSpaceItems(selectedSpaceId);
      }

      await fetchSpaces();
      toast.success('Recursos importados al espacio');
    } catch (error) {
      console.error('Error importing resources to space:', error);
      toast.error(error instanceof Error ? error.message : 'No se pudieron importar recursos al espacio');
    }
  };

  const handleAddNoteToSpace = async () => {
    if (!selectedSpaceId) return;

    try {
      const result = await addSpaceItems({ spaceId: selectedSpaceId, kind: 'note' });
      if (!result.success) {
        throw new Error(result.error);
      }
      if (result.data && !Array.isArray(result.data)) {
        setSpaceItems((current) => [...current, result.data as SpaceItem]);
      }
      await fetchSpaces();
    } catch (error) {
      console.error('Error creating note item:', error);
      toast.error('No se pudo crear la nota');
    }
  };

  const handleAddSketchToSpace = async () => {
    if (!selectedSpaceId) return;

    try {
      const result = await addSpaceItems({ spaceId: selectedSpaceId, kind: 'sketch' });
      if (!result.success) {
        throw new Error(result.error);
      }
      if (result.data && !Array.isArray(result.data)) {
        setSpaceItems((current) => [...current, result.data as SpaceItem]);
      }
      await fetchSpaces();
    } catch (error) {
      console.error('Error creating sketch item:', error);
      toast.error('No se pudo crear el lienzo');
    }
  };

  const handleAddTextToSpace = async () => {
    if (!selectedSpaceId) return;

    try {
      const result = await addSpaceItems({ spaceId: selectedSpaceId, kind: 'text' });
      if (!result.success) {
        throw new Error(result.error);
      }
      if (result.data && !Array.isArray(result.data)) {
        setSpaceItems((current) => [...current, result.data as SpaceItem]);
      }
      await fetchSpaces();
    } catch (error) {
      console.error('Error creating text item:', error);
      toast.error('No se pudo crear el bloque de texto');
    }
  };

  const handleUpdateSpaceGraph = async (graph: string) => {
    if (!selectedSpaceId) return;

    try {
      const result = await updateSpaceService(selectedSpaceId, { graph });

      if (!result.success) {
        throw new Error(result.error);
      }

      if (!result.data) {
        throw new Error('No se recibio el espacio actualizado');
      }

      const updatedSpace = result.data;
      setSpaces((current) =>
        current.map((space) => (space.id === selectedSpaceId ? updatedSpace : space))
      );
    } catch (error) {
      console.error('Error updating space graph:', error);
      toast.error('No se pudo guardar el mapa del espacio');
    }
  };

  const handleUpdateSpaceItem = async (id: string, data: Partial<SpaceItem>) => {
    try {
      const result = await updateSpaceItemService(id, data);

      if (!result.success) {
        throw new Error(result.error);
      }

      if (!result.data) {
        throw new Error('No se recibio el item actualizado');
      }

      const updatedItem = result.data;
      setSpaceItems((current) => current.map((item) => (item.id === id ? updatedItem : item)));
    } catch (error) {
      console.error('Error updating space item:', error);
      toast.error('No se pudo actualizar el item del espacio');
    }
  };

  const handleRemoveSpaceItem = async (id: string) => {
    try {
      const result = await deleteSpaceItem(id);
      if (!result.success) {
        throw new Error(result.error);
      }
      setSpaceItems((current) => current.filter((item) => item.id !== id));
      await fetchSpaces();
    } catch (error) {
      console.error('Error removing space item:', error);
      toast.error('No se pudo quitar el recurso del espacio');
    }
  };

  // Import/export handlers
  const handleImport = async (file: File, source: string, createCollections: boolean) => {
    const result = await importResourcesService(file, source, createCollections);

    if (result.success) {
      await fetchAllData();
      return result.data as { imported: number; skipped: number };
    }
    throw new Error(result.error);
  };

  const handleExport = async (
    format: 'html' | 'json' | 'csv',
    includeTags: boolean,
    includeNotes: boolean
  ) => {
    const params = new URLSearchParams({
      format,
      includeTags: String(includeTags),
      includeNotes: String(includeNotes),
    });
    const res = await fetch(`/api/export?${params}`);
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    const contentDisposition = res.headers.get('Content-Disposition');
    const matchedFileName = contentDisposition?.match(/filename="([^"]+)"/i)?.[1];
    anchor.href = url;
    anchor.download = matchedFileName || (format === 'html' ? 'bookmarks.html' : `petlacalli-resources.${format}`);
    anchor.click();
    window.URL.revokeObjectURL(url);
    toast.success('Exportación completada');
  };

  // Navigation handlers
  const handleSelectView = (view: SelectedView, tagId?: string) => {
    setSelectedView(view);
    setSelectedTagId(tagId || null);
    if (view !== 'all' || tagId) {
      setSelectedCollectionId(null);
    }
    if (view !== 'space') {
      setSelectedSpaceId(null);
      setSpaceItems([]);
    }
  };

  const handleSelectCollection = (id: string | null) => {
    setSelectedCollectionId(id);
    setSelectedView('all');
    setSelectedTagId(null);
    setSelectedSpaceId(null);
    setSpaceItems([]);
  };

  const handleSelectSpace = (id: string | null) => {
    setSelectedSpaceId(id);
    setSelectedView('space');
    setSelectedCollectionId(null);
    setSelectedTagId(null);
    setViewMode('board');
  };

  const handleRunShortcutAction = async (actionId: ShortcutActionId) => {
    switch (actionId) {
      case 'openCommandPalette':
        setCommandPaletteOpen(true);
        break;
      case 'focusSearch':
        searchInputRef.current?.focus();
        break;
      case 'newBookmark':
        setEditBookmark(null);
        setAddModalOpen(true);
        break;
      case 'openImportExport':
        setImportExportOpen(true);
        break;
      case 'toggleSidebar':
        setSidebarOpen((prev) => !prev);
        break;
      case 'toggleTheme':
        setDarkMode((prev) => !prev);
        break;
      case 'refreshData':
        await fetchAllData(false);
        break;
      case 'switchToBoard':
        setViewMode('board');
        break;
      default:
        break;
    }
  };

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');

    if (action === 'add') {
      setEditBookmark(null);
      setAddModalOpen(true);
    }

    if (action === 'search') {
      window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    }
  }, []);

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isInput =
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.isContentEditable;

      if (event.key === 'Escape') {
        if (commandPaletteOpen) {
          setCommandPaletteOpen(false);
          return;
        }

        if (shortcutSettingsOpen) {
          setShortcutSettingsOpen(false);
          return;
        }

        if (detailBookmark) {
          setDetailBookmark(null);
          return;
        }

        if (selectMode) {
          handleExitSelectMode();
        }
        return;
      }

      const shortcutEntries = Object.entries(shortcuts) as [ShortcutActionId, string][];
      const matchedShortcut = shortcutEntries.find(([, shortcut]) => matchesShortcut(event, shortcut));

      if (matchedShortcut) {
        const [actionId] = matchedShortcut;
        if (isInput && actionId !== 'openCommandPalette') {
          return;
        }
        event.preventDefault();
        void handleRunShortcutAction(actionId);
        return;
      }

      if (isInput) {
        return;
      }

      if (event.key === '1') {
        setViewMode('grid');
        return;
      }
      if (event.key === '2') {
        setViewMode('list');
        return;
      }
      if (event.key === '3') {
        setViewMode('compact');
        return;
      }
      if (event.key === '4') {
        setViewMode('board');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [commandPaletteOpen, detailBookmark, handleRunShortcutAction, selectMode, shortcutSettingsOpen, shortcuts]);

  const viewTitle = React.useMemo(() => {
    switch (selectedView) {
      case 'favorites':
        return 'Favoritos';
      case 'readLater':
        return 'Leer Después';
      case 'archived':
        return 'Archivados';
      case 'tag': {
        const tag = tags.find((item) => item.id === selectedTagId);
        return tag ? `Etiqueta: ${tag.name}` : 'Etiquetas';
      }
      case 'space': {
        const space = spaces.find((item) => item.id === selectedSpaceId);
        return space ? `Espacio: ${space.name}` : 'Espacio';
      }
      default: {
        const collection = collections.find((item) => item.id === selectedCollectionId);
        return collection?.name || 'Todos los Bookmarks';
      }
    }
  }, [selectedView, selectedTagId, selectedCollectionId, selectedSpaceId, collections, tags, spaces]);

  if (authStatus !== 'authenticated') {
    const runtimeConfig = authSession?.config || DEFAULT_AUTH_CONFIG;

    return (
      <SecretVaultProvider>
        <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(109,93,246,0.12),_transparent_42%),linear-gradient(180deg,#f8fafc_0%,#eef2ff_100%)] px-6 py-10 text-slate-900">
          <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-5xl items-center justify-center">
            <div className="grid w-full gap-8 lg:grid-cols-[1.1fr_420px]">
              <div className="space-y-6">
                <div className="inline-flex items-center gap-3 rounded-full border border-violet-200 bg-white/80 px-4 py-2 text-sm font-medium text-violet-700 shadow-sm backdrop-blur">
                  <ShieldCheck className="h-4 w-4" />
                  Sprint 12 · Acceso explícito y producción
                </div>
                <div className="space-y-4">
                  <h1 className="max-w-2xl text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl">
                    Petlacalli ya no debe depender de sesiones implícitas.
                  </h1>
                  <p className="max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
                    Inicia sesión con tu correo autorizado y código de acceso para abrir tu espacio de recursos, sincronizar tu contexto y operar con aislamiento real por usuario.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    'Captura recursos, secretos y notas con ownership real',
                    'Sincroniza solo el contexto del usuario autenticado',
                    'Verifica identidad con código de acceso fuera de la URL',
                  ].map((item) => (
                    <div key={item} className="rounded-2xl border border-slate-200 bg-white/85 p-4 text-sm text-slate-600 shadow-sm">
                      {item}
                    </div>
                  ))}
                </div>
              </div>

              <Card className="border-slate-200 bg-white/95 shadow-xl shadow-slate-200/70 backdrop-blur">
                <CardHeader>
                  <CardTitle>Acceder al workspace</CardTitle>
                  <CardDescription>
                    {authStatus === 'checking'
                      ? 'Verificando sesión actual...'
                      : runtimeConfig.accessCodeRequired
                        ? 'Usa el correo autorizado y tu código de acceso.'
                        : 'Usa el correo autorizado para abrir tu espacio.'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5">
                  <form className="space-y-4" onSubmit={handleLoginSubmit}>
                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700" htmlFor="login-email">
                        Correo
                      </label>
                      <Input
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        placeholder="tu@equipo.com"
                        value={loginEmail}
                        onChange={(event) => setLoginEmail(event.target.value)}
                        disabled={isAuthenticating || authStatus === 'checking'}
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-medium text-slate-700" htmlFor="login-name">
                        Nombre opcional
                      </label>
                      <Input
                        id="login-name"
                        placeholder="Tu nombre"
                        value={loginName}
                        onChange={(event) => setLoginName(event.target.value)}
                        disabled={isAuthenticating || authStatus === 'checking'}
                      />
                    </div>

                    {runtimeConfig.accessCodeRequired && (
                      <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-700" htmlFor="login-access-code">
                          Código de acceso
                        </label>
                        <Input
                          id="login-access-code"
                          type="password"
                          autoComplete="one-time-code"
                          placeholder="Código entregado por el administrador"
                          value={loginAccessCode}
                          onChange={(event) => setLoginAccessCode(event.target.value)}
                          disabled={isAuthenticating || authStatus === 'checking'}
                        />
                        <p className="text-xs text-slate-500">
                          El código se valida en servidor; no se guarda en la sesión ni se expone en la URL.
                        </p>
                      </div>
                    )}

                    <Button
                      type="submit"
                      className="w-full bg-linear-to-r from-violet-600 to-cyan-600 text-white hover:from-violet-700 hover:to-cyan-700"
                      disabled={isAuthenticating || authStatus === 'checking'}
                    >
                      {isAuthenticating ? 'Abriendo sesión...' : 'Continuar'}
                    </Button>
                  </form>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-sm text-slate-600">
                    <p className="font-medium text-slate-800">Estado del entorno</p>
                    <ul className="mt-2 space-y-1">
                      <li>Allowlist por correo: {runtimeConfig.allowlistConfigured ? 'activa' : 'no configurada'}</li>
                      <li>Autoregistro: {runtimeConfig.selfSignupEnabled ? 'permitido' : 'restringido'}</li>
                      <li>Código de acceso: {runtimeConfig.accessCodeRequired ? 'obligatorio' : 'no requerido'}</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </SecretVaultProvider>
    );
  }

  return (
    <SecretVaultProvider>
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:screen-shell dark:text-white">
      {/* PWA Install Banner */}
      {showInstallBanner && (
        <div className="fixed left-4 right-4 top-4 z-50 rounded-2xl border border-slate-200 bg-white/95 px-4 py-3 text-center text-sm text-slate-700 shadow-lg shadow-slate-200/70 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/90 dark:text-slate-200 dark:shadow-black/25">
          <span className="flex items-center justify-center gap-2 flex-wrap">
            <Sparkles className="w-4 h-4" />
            <span>BookmarkVault - {installHint}</span>
            <button
              onClick={() => void handleInstallApp()}
              className="ml-2 underline hover:no-underline font-medium"
            >
              {installPrompt ? 'Instalar' : 'Ver como hacerlo'}
            </button>
          </span>
        </div>
      )}

      <DndContext sensors={dndSensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className={`flex h-screen ${showInstallBanner ? 'pt-8' : ''}`}>
        {/* Sidebar */}
        <AnimatePresence mode="wait">
          {sidebarOpen && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 320, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="shrink-0 overflow-hidden h-full"
            >
              <Sidebar
                collections={collectionsWithCounts}
                spaces={spaces}
                tags={tags}
                selectedCollectionId={selectedCollectionId}
                selectedView={selectedView}
                selectedTagId={selectedTagId}
                selectedSpaceId={selectedSpaceId}
                onSelectCollection={handleSelectCollection}
                onSelectView={handleSelectView}
                onSelectSpace={handleSelectSpace}
                onAddCollection={handleAddCollection}
                onEditCollection={handleEditCollection}
                onDeleteCollection={handleDeleteCollection}
                onAddSpace={handleAddSpace}
                onEditSpace={handleEditSpace}
                onDeleteSpace={handleDeleteSpace}
                bookmarkCounts={bookmarkCounts}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main content */}
        <div className={`flex flex-1 flex-col overflow-hidden transition-[padding] duration-200 ${detailBookmark ? 'pr-[min(56vw,720px)]' : ''}`}>
          {/* Header */}
          <header className="flex items-center gap-4 border-b border-slate-200 bg-white/90 p-4 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/75">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="text-slate-700 hover:bg-slate-100 dark:text-white dark:hover:bg-white/10"
              title={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
              aria-label={sidebarOpen ? 'Ocultar barra lateral' : 'Mostrar barra lateral'}
            >
              {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>

            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-linear-to-br from-violet-500 to-cyan-500 flex items-center justify-center">
                <BookmarkIcon className="w-5 h-5 text-white" />
              </div>
              <h1 className="hidden text-lg font-bold text-slate-900 dark:text-white sm:block">BookmarkVault</h1>
            </div>

            <div className="flex-1 max-w-xl">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  ref={searchInputRef}
                  placeholder="Buscar recursos, etiquetas, colecciones o secretos..."
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  className="pl-10 border-slate-300 bg-white text-slate-900 placeholder:text-slate-400 focus:border-violet-500 dark:border-white/10 dark:bg-white/10 dark:text-white dark:placeholder:text-gray-400"
                />
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleRunSyncNow(true)}
                className={`hidden items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition md:flex ${
                  syncMeta.status === 'offline'
                    ? 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                    : syncMeta.status === 'error' || syncMeta.failedCount > 0
                      ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200'
                      : syncMeta.status === 'conflict' || syncMeta.conflictCount > 0
                        ? 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-200'
                }`}
                title={syncMeta.lastSyncAt ? `Último sync: ${new Date(syncMeta.lastSyncAt).toLocaleString()}` : 'Ejecutar sync local-first'}
                aria-label="Ejecutar sync local-first"
              >
                {syncMeta.status === 'offline' ? <CloudOff className="h-3.5 w-3.5" /> : <Cloud className="h-3.5 w-3.5" />}
                <span>
                  {syncMeta.status === 'syncing'
                    ? 'Syncing'
                    : syncMeta.status === 'retrying'
                      ? 'Retrying'
                      : syncMeta.status === 'offline'
                        ? 'Offline'
                        : syncMeta.status === 'error'
                          ? 'Sync error'
                          : syncMeta.status === 'conflict'
                            ? 'Conflicto'
                            : 'Online'}
                </span>
                {(syncMeta.pendingCount > 0 || syncMeta.failedCount > 0) && (
                  <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] dark:bg-black/20">
                    {syncMeta.pendingCount + syncMeta.failedCount}
                  </span>
                )}
              </button>
              <Button
                variant="ghost"
                onClick={() => setCommandPaletteOpen(true)}
                className="hidden md:flex items-center gap-2 border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                <span>Comandos</span>
                <span className="rounded border border-white/10 px-1.5 py-0.5 text-[11px] text-slate-400">
                  {isMacPlatform ? 'Cmd' : 'Ctrl'} K
                </span>
              </Button>
              <Button
                variant="ghost"
                onClick={() => void handleOpenFloating()}
                className="hidden md:flex items-center gap-2 border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10"
              >
                Flotante
              </Button>

              <VaultHardeningDialog />

              {authSession?.user && (
                <div className="hidden items-center gap-3 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-600 md:flex dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
                  <span className="max-w-[180px] truncate">{authSession.user.email}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => void handleLogout()}
                    className="h-auto px-2 py-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
                    title="Cerrar sesión"
                    aria-label="Cerrar sesión"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                  </Button>
                </div>
              )}

              {syncConflicts.length > 0 && (
                <Button
                  variant="ghost"
                  onClick={() => {
                    const first = syncConflicts[0];
                    toast.warning(
                      `Conflictos sync: ${syncConflicts.length}. ${first.entityType}:${first.entityId} (${first.reason})`
                    );
                  }}
                  className="hidden md:flex items-center gap-2 border border-amber-300/40 bg-amber-50 text-amber-700 hover:bg-amber-100 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200 dark:hover:bg-amber-500/20"
                >
                  Conflictos ({syncConflicts.length})
                </Button>
              )}

              <Button
                variant="ghost"
                size="icon"
                onClick={() => setDarkMode(!darkMode)}
                className="text-slate-700 hover:bg-slate-100 dark:text-white dark:hover:bg-white/10"
                title={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                aria-label={darkMode ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              >
                {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => void fetchAllData()}
                className="text-slate-700 hover:bg-slate-100 dark:text-white dark:hover:bg-white/10"
                title="Recargar recursos"
                aria-label="Recargar recursos"
              >
                <RefreshCw className="w-5 h-5" />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={handleCheckLinks}
                disabled={isCheckingLinks || filteredBookmarks.length === 0}
                className="text-slate-700 hover:bg-slate-100 dark:text-white dark:hover:bg-white/10"
                title="Verificar enlaces"
                aria-label="Verificar enlaces"
              >
                <Network className={`w-5 h-5 ${isCheckingLinks ? 'animate-pulse' : ''}`} />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => void handleRunAutomation()}
                disabled={isRunningAutomation || filteredBookmarks.length === 0}
                className="text-slate-700 hover:bg-slate-100 dark:text-white dark:hover:bg-white/10"
                title="Aplicar sugerencias automáticas"
                aria-label="Aplicar sugerencias automáticas"
              >
                <Sparkles className={`w-5 h-5 ${isRunningAutomation ? 'animate-pulse' : ''}`} />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => setImportExportOpen(true)}
                className="text-slate-700 hover:bg-slate-100 dark:text-white dark:hover:bg-white/10"
                title="Importar o exportar recursos"
                aria-label="Importar o exportar recursos"
              >
                <Upload className="w-5 h-5" />
              </Button>

              {swUpdateReady && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void handleApplyPwaUpdate()}
                  className="text-cyan-200 border border-cyan-400/30 bg-cyan-500/10 hover:bg-cyan-500/20"
                >
                  Actualizar app
                </Button>
              )}

              <Button
                onClick={() => {
                  setEditBookmark(null);
                  setAddModalOpen(true);
                }}
                className="bg-linear-to-r from-violet-600 to-cyan-600 hover:from-violet-700 hover:to-cyan-700 text-white"
              >
                <Plus className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Añadir</span>
              </Button>
            </div>
          </header>

          {/* Toolbar */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-white/75 p-4 dark:border-white/10 dark:bg-slate-950/55">
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-semibold">{viewTitle}</h2>
              {!selectMode && selectedView !== 'space' && filteredBookmarks.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectMode(true)}
                  className="text-slate-500 hover:bg-slate-100 hover:text-slate-900 text-xs dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/10"
                >
                  <CheckSquare className="w-3.5 h-3.5 mr-1" />
                  Seleccionar
                </Button>
              )}
            </div>

            {/* Batch action bar */}
            {selectMode && (
              <div className="flex items-center gap-2 flex-1 mx-4">
                <Button variant="ghost" size="sm" onClick={handleSelectAll} className="text-xs text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white">
                  {selectedIds.size === filteredBookmarks.length ? 'Deseleccionar todo' : 'Seleccionar todo'}
                </Button>
                <span className="text-xs text-violet-600 dark:text-violet-400 font-medium">
                  {selectedIds.size} seleccionados
                </span>
                <div className="flex items-center gap-1 ml-auto">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={selectedIds.size === 0}
                    onClick={() => void handleBatchAction('favorite')}
                    className="text-xs text-slate-500 hover:text-yellow-600 dark:text-gray-400 dark:hover:text-yellow-400"
                    title="Marcar favoritos"
                  >
                    <Star className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={selectedIds.size === 0}
                    onClick={() => void handleBatchAction(selectedView === 'archived' ? 'unarchive' : 'archive')}
                    className="text-xs text-slate-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400"
                    title={selectedView === 'archived' ? 'Desarchivar' : 'Archivar'}
                  >
                    <Archive className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={selectedIds.size === 0}
                    onClick={() => {
                      if (confirm(`¿Eliminar ${selectedIds.size} bookmarks?`)) {
                        void handleBatchAction('delete');
                      }
                    }}
                    className="text-xs text-slate-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400"
                    title="Eliminar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleExitSelectMode}
                    className="text-xs text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-3">
              <span className="text-sm text-slate-500 dark:text-gray-400">
                {selectedView === 'space'
                  ? `${spaceItems.length} items`
                  : visibleBrowserCollections.length > 0
                    ? `${visibleBrowserCollections.length} carpetas · ${filteredBookmarks.length} bookmarks`
                    : `${filteredBookmarks.length} bookmarks`}
              </span>

              <Select value={sortBy} onValueChange={(value) => setSortBy(value as typeof sortBy)}>
                <SelectTrigger className="w-32 border-slate-300 bg-white text-slate-900 dark:border-white/10 dark:bg-white/10 dark:text-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="createdAt">Fecha</SelectItem>
                  <SelectItem value="title">Título</SelectItem>
                  <SelectItem value="site">Sitio</SelectItem>
                </SelectContent>
              </Select>

              <div className="flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900">
                {[
                  { mode: 'dashboard' as const, icon: PanelsTopLeft, label: 'Dashboard' },
                  { mode: 'grid' as const, icon: Grid3X3, label: 'Grid' },
                  { mode: 'list' as const, icon: List, label: 'Lista' },
                  { mode: 'compact' as const, icon: Layout, label: 'Compacto' },
                  { mode: 'board' as const, icon: Network, label: 'Board' },
                ].map(({ mode, icon: Icon, label }) => (
                  <button
                    key={mode}
                    onClick={() => setViewMode(mode)}
                    title={label}
                    className={`flex items-center gap-1 px-2.5 py-2 transition-colors ${
                      viewMode === mode
                        ? 'bg-violet-500 text-white'
                        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden lg:inline text-xs">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-white/10 dark:bg-slate-950/40">
            <Select value={facetResourceType} onValueChange={setFacetResourceType}>
              <SelectTrigger className="w-40 border-slate-300 bg-white text-slate-900 dark:border-white/10 dark:bg-white/10 dark:text-white">
                <SelectValue placeholder="Tipo" />
              </SelectTrigger>
              <SelectContent>
                {availableResourceTypes.map((typeValue) => (
                  <SelectItem key={typeValue} value={typeValue}>
                    {typeValue === 'all'
                      ? 'Tipo: Todos'
                      : `Tipo: ${RESOURCE_TYPE_LABELS[typeValue] || typeValue}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={facetStatus} onValueChange={(value) => setFacetStatus(value as FacetStatus)}>
              <SelectTrigger className="w-44 border-slate-300 bg-white text-slate-900 dark:border-white/10 dark:bg-white/10 dark:text-white">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Estado: Todos</SelectItem>
                <SelectItem value="active">Estado: Activos</SelectItem>
                <SelectItem value="archived">Estado: Archivados</SelectItem>
                <SelectItem value="favorites">Estado: Favoritos</SelectItem>
                <SelectItem value="readLater">Estado: Leer después</SelectItem>
              </SelectContent>
            </Select>

            <Select value={facetTagId} onValueChange={setFacetTagId}>
              <SelectTrigger className="w-44 border-slate-300 bg-white text-slate-900 dark:border-white/10 dark:bg-white/10 dark:text-white">
                <SelectValue placeholder="Tag" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tag: Todas</SelectItem>
                {tags.map((tag) => (
                  <SelectItem key={tag.id} value={tag.id}>
                    Tag: {tag.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={facetSpaceId} onValueChange={setFacetSpaceId}>
              <SelectTrigger className="w-44 border-slate-300 bg-white text-slate-900 dark:border-white/10 dark:bg-white/10 dark:text-white">
                <SelectValue placeholder="Espacio" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Espacio: Todos</SelectItem>
                {spaces.map((space) => (
                  <SelectItem key={space.id} value={space.id}>
                    Espacio: {space.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setFacetResourceType('all');
                setFacetStatus('all');
                setFacetTagId('all');
                setFacetSpaceId('all');
              }}
              className="text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-300 dark:hover:text-white dark:hover:bg-white/10"
            >
              Limpiar filtros
            </Button>

            {topTypeBreakdown.length > 0 && (
              <div className="ml-auto hidden items-center gap-2 xl:flex">
                {topTypeBreakdown.map((entry) => (
                  <button
                    key={entry.type}
                    type="button"
                    onClick={() => setFacetResourceType(entry.type)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                      facetResourceType === entry.type
                        ? 'border-violet-300 bg-violet-100 text-violet-700 dark:border-violet-400/40 dark:bg-violet-500/20 dark:text-violet-100'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                    }`}
                  >
                    {entry.label} ({entry.count})
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Content */}
          {viewMode === 'dashboard' ? (
            <ResourceDashboard
              resources={deferredFilteredBookmarks}
              collections={collections}
              tags={tags}
              onOpenResource={(resource) => setDetailBookmark(resource)}
              onOpenCollection={handleOpenDashboardCollection}
            />
          ) : viewMode === 'board' && selectedView === 'space' ? (
            selectedSpace ? (
              <SpaceCanvasView
                space={selectedSpace}
                items={spaceItems}
                bookmarks={bookmarks.filter((bookmark) => !bookmark.isArchived)}
                onImportBookmarks={handleImportBookmarksToSpace}
                onAddNote={handleAddNoteToSpace}
                onAddSketch={handleAddSketchToSpace}
                onAddText={handleAddTextToSpace}
                onUpdateGraph={handleUpdateSpaceGraph}
                onUpdateItem={handleUpdateSpaceItem}
                onRemoveItem={handleRemoveSpaceItem}
              />
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-500 dark:text-gray-400">
                Selecciona o crea un espacio para empezar a organizar recursos.
              </div>
            )
          ) : viewMode === 'board' ? (
            <BoardView
              bookmarks={deferredFilteredBookmarks}
              collections={visibleBoardCollections}
              onEditBookmark={(bookmark) => {
                setEditBookmark(bookmark);
                setAddModalOpen(true);
              }}
              onDeleteBookmark={handleDeleteBookmark}
              onToggleFavorite={handleToggleFavorite}
            />
          ) : (
            <ScrollArea className="flex-1 scrollbar-thin">
              <div className="p-4">
                {isLoading ? (
                  <div
                    className={`grid gap-4 ${
                      viewMode === 'grid'
                        ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4'
                        : 'grid-cols-1'
                    }`}
                  >
                    {Array.from({ length: 8 }).map((_, index) => (
                      <div key={index} className="space-y-3">
                        <Skeleton className="h-28 w-full bg-slate-200 dark:bg-white/10" />
                        <Skeleton className="h-3 w-3/4 bg-slate-200 dark:bg-white/10" />
                        <Skeleton className="h-3 w-1/2 bg-slate-200 dark:bg-white/10" />
                      </div>
                    ))}
                  </div>
                ) : deferredFilteredBookmarks.length === 0 && visibleBrowserCollections.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex flex-col items-center justify-center py-20 text-center"
                  >
                    <div className="w-20 h-20 rounded-2xl bg-linear-to-br from-violet-500/20 to-cyan-500/20 flex items-center justify-center mb-5">
                      <BookmarkIcon className="w-10 h-10 text-violet-400" />
                    </div>
                    <h3 className="mb-2 text-lg font-semibold text-slate-900 dark:text-white">No hay recursos</h3>
                    <p className="mb-5 max-w-sm text-sm text-slate-500 dark:text-gray-400">
                      {searchQuery
                        ? 'No se encontraron resultados para tu búsqueda'
                        : 'Comienza añadiendo tu primer bookmark o importa tu colección'}
                    </p>
                    <div className="flex gap-3">
                      <Button
                        onClick={() => setAddModalOpen(true)}
                        size="sm"
                        className="bg-linear-to-r from-violet-600 to-cyan-600 hover:from-violet-700 hover:to-cyan-700 text-white"
                      >
                        <Plus className="w-4 h-4 mr-2" />
                        Añadir
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setImportExportOpen(true)}
                        className="border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-white/20 dark:text-white dark:hover:bg-white/10"
                      >
                        <Upload className="w-4 h-4 mr-2" />
                        Importar
                      </Button>
                    </div>
                  </motion.div>
                ) : (
                  <div className="space-y-6">
                    {visibleBrowserCollections.length > 0 ? (
                      <section className="space-y-3">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            {selectedCollectionId ? 'Subcarpetas' : 'Carpetas'}
                          </h3>
                          {selectedCollectionId ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleSelectCollection(collectionLookup.get(selectedCollectionId)?.parentId || null)}
                              className="text-xs text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/10"
                            >
                              Subir nivel
                            </Button>
                          ) : null}
                        </div>

                        <div className="grid gap-3 grid-cols-1 md:grid-cols-2 xl:grid-cols-3">
                          {visibleBrowserCollections.map((collection) => (
                            <button
                              key={collection.id}
                              type="button"
                              onClick={() => handleSelectCollection(collection.id)}
                              className="rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all hover:border-violet-300 hover:shadow-md dark:border-white/10 dark:bg-slate-900/80 dark:hover:border-violet-500/40 dark:hover:bg-white/10"
                            >
                              <div className="flex items-start gap-3">
                                <div className="mt-0.5 rounded-xl p-2" style={{ backgroundColor: `${collection.color || '#8b5cf6'}22` }}>
                                  <FolderOpen className="w-5 h-5" style={{ color: collection.color || '#8b5cf6' }} />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{collection.name}</p>
                                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{collection.description || 'Abrir carpeta y navegar recursos o subcarpetas.'}</p>
                                  <div className="mt-3 flex flex-wrap gap-2">
                                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">{collection.resourceCount} directos</span>
                                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">{collection.bookmarkCount} totales</span>
                                    <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">{getChildCollectionIds(collection.id).length} subcarpetas</span>
                                  </div>
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      </section>
                    ) : null}

                    {deferredFilteredBookmarks.length > 0 ? (
                      <section className="space-y-3">
                        {selectedCollectionId || selectedView === 'tag' || selectedView === 'favorites' || selectedView === 'readLater' || selectedView === 'archived' ? (
                          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Recursos</h3>
                        ) : null}

                        <motion.div
                          layout
                          className={`grid gap-3 ${
                            viewMode === 'grid'
                              ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
                              : 'grid-cols-1'
                          }`}
                        >
                          <AnimatePresence>
                            {deferredFilteredBookmarks.map((bookmark) => (
                              <BookmarkCard
                                key={bookmark.id}
                                bookmark={bookmark}
                                collectionLabel={getCollectionPathLabel(bookmark.collectionId) || undefined}
                                viewMode={viewMode}
                                selectMode={selectMode}
                                isSelected={selectedIds.has(bookmark.id)}
                                onSelect={handleToggleSelect}
                                onClick={(b) => setDetailBookmark(b)}
                                onEdit={(item) => {
                                  setEditBookmark(item);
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
                      </section>
                    ) : null}
                  </div>
                )}
              </div>
            </ScrollArea>
          )}
        </div>

        {/* Detail panel */}
        {detailBookmark && (
          <BookmarkDetailPanel
            bookmark={detailBookmark}
            collections={collections}
            onClose={() => setDetailBookmark(null)}
            onEdit={(b) => {
              setEditBookmark(b);
              setAddModalOpen(true);
              setDetailBookmark(null);
            }}
            onDelete={(id) => {
              handleDeleteBookmark(id);
              setDetailBookmark(null);
            }}
            onToggleFavorite={(id, isFavorite) => {
              handleToggleFavorite(id, isFavorite);
              setDetailBookmark((prev) => prev && prev.id === id ? { ...prev, isFavorite } : prev);
            }}
            onToggleArchive={(id, isArchived) => {
              handleToggleArchive(id, isArchived);
              setDetailBookmark((prev) => prev && prev.id === id ? { ...prev, isArchived } : prev);
            }}
            onToggleReadLater={(id, readLater) => {
              handleToggleReadLater(id, readLater);
              setDetailBookmark((prev) => prev && prev.id === id ? { ...prev, readLater } : prev);
            }}
            onUpdateNotes={handleUpdateNotes}
            onMoveToCollection={async (id, collectionId) => {
              try {
                await fetch('/api/bookmarks', {
                  method: 'PUT',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ id, collectionId }),
                });
                setBookmarks((prev) =>
                  prev.map((b) => (b.id === id ? { ...b, collectionId } : b))
                );
                const col = collections.find((c) => c.id === collectionId);
                setDetailBookmark((prev) =>
                  prev && prev.id === id
                    ? { ...prev, collectionId, collection: col || null }
                    : prev
                );
                toast.success(collectionId ? `Movido a ${col?.name}` : 'Quitado de colección');
              } catch {
                toast.error('Error al mover bookmark');
              }
            }}
          />
        )}
      </div>

      {/* Add/Edit Bookmark modal */}
      <AddBookmarkModal
        open={addModalOpen}
        onOpenChange={(open) => {
          setAddModalOpen(open);
          if (!open) setEditBookmark(null);
        }}
        onSubmit={editBookmark ? handleUpdateBookmark : handleAddBookmark}
        onFetchMetadata={handleFetchMetadata}
        collections={collections}
        allTags={tags}
        existingUrls={bookmarks.map((b) => b.url)}
        editBookmark={editBookmark}
      />

      {/* Import/Export modal */}
      <ImportExportModal
        open={importExportOpen}
        onOpenChange={setImportExportOpen}
        onImport={handleImport}
        onExport={handleExport}
      />

      <ClientPerformanceMonitor />

      <AppCommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        onRunAction={(actionId) => {
          setCommandPaletteOpen(false);
          void handleRunShortcutAction(actionId);
        }}
        onOpenShortcutsSettings={() => {
          setCommandPaletteOpen(false);
          setShortcutSettingsOpen(true);
        }}
        shortcuts={shortcuts}
        isMac={isMacPlatform}
      />

      <ShortcutSettingsDialog
        open={shortcutSettingsOpen}
        onOpenChange={setShortcutSettingsOpen}
        onReset={resetShortcuts}
        onSave={(nextShortcuts: ShortcutMap) => {
          setAllShortcuts(sanitizeShortcutMap(nextShortcuts));
        }}
        shortcuts={shortcuts}
        isMac={isMacPlatform}
      />

      {/* Drag overlay */}
      <DragOverlay>
        {draggedBookmark && (
          <div className="max-w-xs rounded-lg border border-violet-300 bg-white px-3 py-2 shadow-2xl shadow-violet-500/20 dark:border-violet-500/50 dark:bg-slate-800">
            <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{draggedBookmark.title || draggedBookmark.url}</p>
            <p className="truncate text-[10px] text-slate-500 dark:text-gray-400">{draggedBookmark.url}</p>
          </div>
        )}
      </DragOverlay>
      </DndContext>
    </div>
    </SecretVaultProvider>
  );
}
