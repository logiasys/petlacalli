'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ExternalLink,
  Star,
  Archive,
  Clock,
  Edit2,
  Copy,
  Trash2,
  Globe,
  Tag,
  FileText,
  Highlighter,
  Calendar,
  Link2,
  Folder,
  Plus,
  AlertTriangle,
  Video,
  Code2,
  Music,
  Image as ImageIcon,
  Wrench,
  UserRound,
  Database,
  Blocks,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import type { Collection, Highlight as HighlightType, Resource } from '@/types';
import { useSecretVault } from '@/components/vault/SecretVaultProvider';
import { getResourcePropertySummary } from '@/modules/resources/properties';

const resourceTypeLabels: Record<string, string> = {
  link: 'Enlace',
  article: 'Artículo',
  video: 'Video',
  document: 'Documento',
  image: 'Imagen',
  audio: 'Audio',
  code: 'Código',
  social: 'Social',
  tool: 'Herramienta',
  note: 'Nota',
  space: 'Espacio',
  repo: 'Repositorio',
  dataset: 'Dataset',
  person: 'Persona',
  secret: 'Secreto',
};

function getResourceTypeLabel(resourceType: string | null | undefined) {
  if (!resourceType) return 'Enlace';
  return resourceTypeLabels[resourceType] || resourceType;
}

function ResourceTypeBadgeIcon({ resourceType }: { resourceType: string | null | undefined }) {
  switch (resourceType) {
    case 'video':
      return <Video className="mr-1.5 h-3 w-3" />;
    case 'repo':
    case 'code':
      return <Code2 className="mr-1.5 h-3 w-3" />;
    case 'audio':
      return <Music className="mr-1.5 h-3 w-3" />;
    case 'image':
      return <ImageIcon className="mr-1.5 h-3 w-3" />;
    case 'tool':
      return <Wrench className="mr-1.5 h-3 w-3" />;
    case 'person':
      return <UserRound className="mr-1.5 h-3 w-3" />;
    case 'dataset':
      return <Database className="mr-1.5 h-3 w-3" />;
    default:
      return <Blocks className="mr-1.5 h-3 w-3" />;
  }
}

type RepoContext = {
  provider: 'github' | 'gitlab' | 'bitbucket' | 'other';
  owner: string | null;
  repo: string | null;
  issuesUrl: string | null;
  pullsUrl: string | null;
};

type VideoContext = {
  provider: 'youtube' | 'vimeo' | 'twitch' | 'other';
  videoId: string | null;
};

type DocumentContext = {
  fileName: string | null;
  extension: string | null;
};

function parseRepoContext(url: string): RepoContext {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace('www.', '').toLowerCase();
    const parts = parsed.pathname.split('/').filter(Boolean);
    const owner = parts[0] || null;
    const repo = parts[1] || null;

    if (!owner || !repo) {
      return { provider: 'other', owner: null, repo: null, issuesUrl: null, pullsUrl: null };
    }

    if (host.includes('github.com')) {
      return {
        provider: 'github',
        owner,
        repo,
        issuesUrl: `${parsed.origin}/${owner}/${repo}/issues`,
        pullsUrl: `${parsed.origin}/${owner}/${repo}/pulls`,
      };
    }

    if (host.includes('gitlab.com')) {
      return {
        provider: 'gitlab',
        owner,
        repo,
        issuesUrl: `${parsed.origin}/${owner}/${repo}/-/issues`,
        pullsUrl: `${parsed.origin}/${owner}/${repo}/-/merge_requests`,
      };
    }

    if (host.includes('bitbucket.org')) {
      return {
        provider: 'bitbucket',
        owner,
        repo,
        issuesUrl: `${parsed.origin}/${owner}/${repo}/issues`,
        pullsUrl: `${parsed.origin}/${owner}/${repo}/pull-requests`,
      };
    }

    return { provider: 'other', owner, repo, issuesUrl: null, pullsUrl: null };
  } catch {
    return { provider: 'other', owner: null, repo: null, issuesUrl: null, pullsUrl: null };
  }
}

function parseVideoContext(url: string): VideoContext {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace('www.', '').toLowerCase();

    if (host.includes('youtube.com')) {
      const id = parsed.searchParams.get('v');
      return { provider: 'youtube', videoId: id };
    }

    if (host.includes('youtu.be')) {
      const id = parsed.pathname.split('/').filter(Boolean)[0] || null;
      return { provider: 'youtube', videoId: id };
    }

    if (host.includes('vimeo.com')) {
      const id = parsed.pathname.split('/').filter(Boolean)[0] || null;
      return { provider: 'vimeo', videoId: id };
    }

    if (host.includes('twitch.tv')) {
      return { provider: 'twitch', videoId: null };
    }

    return { provider: 'other', videoId: null };
  } catch {
    return { provider: 'other', videoId: null };
  }
}

function parseDocumentContext(url: string): DocumentContext {
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split('/').filter(Boolean);
    const fileName = parts.length > 0 ? parts[parts.length - 1] : null;
    const extension = fileName?.includes('.') ? fileName.split('.').pop()?.toLowerCase() || null : null;
    return { fileName, extension };
  } catch {
    return { fileName: null, extension: null };
  }
}

interface BookmarkDetailPanelProps {
  bookmark: Resource | null;
  collections?: Collection[];
  onClose: () => void;
  onEdit: (bookmark: Resource) => void;
  onDelete: (id: string) => void;
  onToggleFavorite: (id: string, isFavorite: boolean) => void;
  onToggleArchive: (id: string, isArchived: boolean) => void;
  onToggleReadLater: (id: string, readLater: boolean) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onMoveToCollection?: (id: string, collectionId: string | null) => void;
}

export function BookmarkDetailPanel({
  bookmark,
  collections = [],
  onClose,
  onEdit,
  onDelete,
  onToggleFavorite,
  onToggleArchive,
  onToggleReadLater,
  onUpdateNotes,
  onMoveToCollection,
}: BookmarkDetailPanelProps) {
  const vault = useSecretVault();
  const [isEditingNotes, setIsEditingNotes] = React.useState(false);
  const [notesValue, setNotesValue] = React.useState('');
  const [highlights, setHighlights] = React.useState<HighlightType[]>([]);
  const [newHighlightText, setNewHighlightText] = React.useState('');
  const [showAddHighlight, setShowAddHighlight] = React.useState(false);
  const [selectionMenu, setSelectionMenu] = React.useState<{ x: number; y: number; text: string } | null>(null);
  const [showSecretValue, setShowSecretValue] = React.useState(false);

  React.useEffect(() => {
    if (bookmark) {
      if (bookmark.resourceType === 'secret' && vault.isUnlocked) {
        void vault.decryptSecret(bookmark.notes).then((value) => {
          setNotesValue(value || '');
        });
      } else if (bookmark.resourceType === 'secret') {
        setNotesValue('');
      } else {
        setNotesValue(bookmark.notes || '');
      }
      setHighlights(bookmark.highlights || []);
      setIsEditingNotes(false);
      setShowAddHighlight(false);
      setShowSecretValue(false);
    }
  }, [bookmark, vault.decryptSecret, vault.isUnlocked]);

  const fetchHighlights = React.useCallback(async (bookmarkId: string) => {
    try {
      const res = await fetch(`/api/highlights?bookmarkId=${bookmarkId}`);
      const data = await res.json();
      if (data.success) {
        setHighlights(data.data);
      }
    } catch {
      // Highlights may not load; that's ok
    }
  }, []);

  // Fetch highlights when bookmark changes
  React.useEffect(() => {
    if (!bookmark) return;
    void fetchHighlights(bookmark.id);
  }, [bookmark?.id, fetchHighlights]);

  const handleSaveNotes = async () => {
    if (!bookmark) return;
    if (bookmark.resourceType === 'secret' && !vault.isUnlocked) {
      toast.error('Desbloquea la bóveda para guardar este secreto');
      return;
    }
    const nextNotes = bookmark.resourceType === 'secret'
      ? await vault.encryptSecret(notesValue)
      : notesValue;
    onUpdateNotes(bookmark.id, nextNotes);
    setIsEditingNotes(false);
    toast.success('Notas guardadas');
  };

  const handleAddHighlight = async () => {
    if (!bookmark || !newHighlightText.trim()) return;
    try {
      const res = await fetch('/api/highlights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookmarkId: bookmark.id,
          text: newHighlightText.trim(),
          color: '#FFEB3B',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setHighlights((prev) => [...prev, data.data]);
        setNewHighlightText('');
        setShowAddHighlight(false);
        toast.success('Highlight añadido');
      }
    } catch {
      toast.error('Error al añadir highlight');
    }
  };

  const handleAddSelectedHighlight = async () => {
    if (!bookmark || !selectionMenu?.text.trim()) return;
    try {
      const res = await fetch('/api/highlights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookmarkId: bookmark.id,
          text: selectionMenu.text.trim(),
          color: '#FFEB3B',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setHighlights((prev) => [data.data, ...prev]);
        toast.success('Highlight añadido');
      }
    } catch {
      toast.error('Error al añadir highlight');
    } finally {
      setSelectionMenu(null);
    }
  };

  const handleDeleteHighlight = async (id: string) => {
    try {
      const res = await fetch(`/api/highlights?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setHighlights((prev) => prev.filter((h) => h.id !== id));
        toast.success('Highlight eliminado');
      }
    } catch {
      toast.error('Error al eliminar highlight');
    }
  };

  const handleCopyUrl = () => {
    if (!bookmark) return;
    navigator.clipboard.writeText(bookmark.url);
    toast.success('URL copiada');
  };

  const handleCopySecret = async () => {
    if (!bookmark?.notes) return;
    const value = bookmark.resourceType === 'secret'
      ? await vault.decryptSecret(bookmark.notes)
      : bookmark.notes;
    if (!value) return;
    await navigator.clipboard.writeText(value);
    toast.success('Secreto copiado');
  };

  const handleContextMenu = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!bookmark) return;
    const selectedText = window.getSelection()?.toString().trim() || '';
    if (!selectedText) return;
    event.preventDefault();
    setSelectionMenu({
      x: Math.max(12, Math.min(event.clientX + 12, window.innerWidth - 276)),
      y: Math.max(12, Math.min(event.clientY + 12, window.innerHeight - 180)),
      text: selectedText,
    });
  };

  React.useEffect(() => {
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectionMenu(null);
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const domain = React.useMemo(() => {
    if (!bookmark) return '';
    try {
      return new URL(bookmark.url).hostname.replace('www.', '');
    } catch {
      return bookmark.url;
    }
  }, [bookmark]);

  const repoContext = React.useMemo(() => parseRepoContext(bookmark?.url || ''), [bookmark?.url]);
  const videoContext = React.useMemo(() => parseVideoContext(bookmark?.url || ''), [bookmark?.url]);
  const documentContext = React.useMemo(() => parseDocumentContext(bookmark?.url || ''), [bookmark?.url]);
  const isSecretResource = bookmark?.resourceType === 'secret';
  const propertySummary = getResourcePropertySummary(bookmark?.resourceType || 'link', bookmark?.properties);

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('es-MX', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (!bookmark) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ x: 400, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 400, opacity: 0 }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-y-0 right-0 z-40 flex h-full w-[min(62vw,760px)] min-w-[360px] max-w-[760px] flex-col overflow-hidden border-l border-slate-200 bg-white/95 text-slate-900 backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/96 dark:text-white"
      onContextMenu={handleContextMenu}
    >
        {/* Header */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-4 dark:border-white/10 dark:bg-slate-950/95">
          <div>
            <p className="text-[10px] uppercase tracking-[0.2em] text-slate-500 dark:text-slate-500">Detalle del recurso</p>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-200">Resource Vault</h3>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-7 w-7 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-gray-400 dark:hover:bg-white/10 dark:hover:text-white"
            title="Cerrar panel"
            aria-label="Cerrar panel"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>

        <ScrollArea className="flex-1">
          <div className="space-y-6 p-5">
            {/* Preview Image */}
            {bookmark.image && (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-slate-900">
                <img
                  src={bookmark.image}
                  alt={bookmark.title || ''}
                  className="h-44 w-full object-cover"
                />
              </div>
            )}

            {/* Title & Domain */}
            <div className="space-y-3">
              <h2 className="text-xl font-semibold leading-tight text-slate-900 dark:text-white">
                {bookmark.title || bookmark.url}
              </h2>
              <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                {bookmark.favicon ? (
                  <img src={bookmark.favicon} alt="" className="w-4 h-4 rounded" />
                ) : (
                  <Globe className="w-4 h-4" />
                )}
                <span className="truncate">{domain}</span>
                {bookmark.httpStatus && bookmark.httpStatus >= 400 && (
                  <span className="flex items-center gap-1 text-xs text-red-500 dark:text-red-400">
                    <AlertTriangle className="w-3 h-3" />
                    HTTP {bookmark.httpStatus}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary" className="border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-white/10 dark:bg-cyan-500/15 dark:text-cyan-200">
                  <ResourceTypeBadgeIcon resourceType={bookmark.resourceType} />
                  {getResourceTypeLabel(bookmark.resourceType)}
                </Badge>
                {bookmark.isArchived && (
                  <Badge variant="secondary" className="border-slate-200 bg-slate-100 text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-slate-300">Archivado</Badge>
                )}
                {bookmark.readLater && (
                  <Badge variant="secondary" className="border-blue-200 bg-blue-50 text-blue-700 dark:border-white/10 dark:bg-blue-500/15 dark:text-blue-200">Leer después</Badge>
                )}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Button
                size="sm"
                variant="secondary"
                className="h-8 justify-start text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                onClick={() => {
                  if (isSecretResource) return;
                  window.open(bookmark.url, '_blank');
                }}
                disabled={isSecretResource}
              >
                <ExternalLink className="w-3.5 h-3.5 mr-1.5" />
                {isSecretResource ? 'Vault' : 'Abrir'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className={`h-8 justify-start text-xs border ${bookmark.isFavorite ? 'border-yellow-200 bg-yellow-50 text-yellow-700 dark:border-yellow-500/30 dark:bg-yellow-500/20 dark:text-yellow-300' : 'border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-white'} hover:bg-slate-100 dark:hover:bg-white/15`}
                onClick={() => onToggleFavorite(bookmark.id, !bookmark.isFavorite)}
              >
                <Star className={`w-3.5 h-3.5 mr-1.5 ${bookmark.isFavorite ? 'fill-current' : ''}`} />
                {bookmark.isFavorite ? 'Favorito' : 'Marcar'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className={`h-8 justify-start text-xs border ${bookmark.readLater ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/20 dark:text-blue-300' : 'border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-white'} hover:bg-slate-100 dark:hover:bg-white/15`}
                onClick={() => onToggleReadLater(bookmark.id, !bookmark.readLater)}
              >
                <Clock className={`w-3.5 h-3.5 mr-1.5`} />
                {bookmark.readLater ? 'En cola' : 'Leer'}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="h-8 justify-start text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                onClick={handleCopyUrl}
              >
                <Copy className="w-3.5 h-3.5 mr-1.5" />
                URL
              </Button>
            </div>

            {/* Description */}
            {bookmark.description && (
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5">
                <h4 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Descripción</h4>
                <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{bookmark.description}</p>
              </div>
            )}

            {(bookmark.resourceType === 'repo' ||
              bookmark.resourceType === 'video' ||
              bookmark.resourceType === 'document' ||
              bookmark.resourceType === 'note') && (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5">
                <h4 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Vista enriquecida</h4>

                {bookmark.resourceType === 'repo' && (
                  <div className="space-y-3 text-xs text-slate-700 dark:text-slate-300">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge className="border border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-0 dark:bg-cyan-500/15 dark:text-cyan-200">
                        {repoContext.provider.toUpperCase()}
                      </Badge>
                      {repoContext.owner && repoContext.repo ? (
                        <span>{repoContext.owner}/{repoContext.repo}</span>
                      ) : (
                        <span>Repositorio detectado sin owner/repo explícito</span>
                      )}
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {repoContext.issuesUrl && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-8 text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                          onClick={() => window.open(repoContext.issuesUrl!, '_blank')}
                        >
                          Issues
                        </Button>
                      )}
                      {repoContext.pullsUrl && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="h-8 text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                          onClick={() => window.open(repoContext.pullsUrl!, '_blank')}
                        >
                          PRs/MRs
                        </Button>
                      )}
                    </div>
                  </div>
                )}

                {bookmark.resourceType === 'video' && (
                  <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge className="border border-amber-200 bg-amber-50 text-amber-700 dark:border-0 dark:bg-amber-500/15 dark:text-amber-200">
                        {videoContext.provider.toUpperCase()}
                      </Badge>
                      {videoContext.videoId ? <span>ID: {videoContext.videoId}</span> : null}
                    </div>
                    <p className="text-slate-500 dark:text-slate-400">
                      Recomendado: guardar resumen y timestamp clave en notas/highlights para consulta rápida.
                    </p>
                  </div>
                )}

                {bookmark.resourceType === 'document' && (
                  <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    <div className="flex flex-wrap items-center gap-2">
                      {documentContext.fileName ? <span>{documentContext.fileName}</span> : <span>Documento sin nombre de archivo</span>}
                      {documentContext.extension ? (
                        <Badge className="border border-violet-200 bg-violet-50 text-violet-700 dark:border-0 dark:bg-violet-500/15 dark:text-violet-200">
                          {documentContext.extension.toUpperCase()}
                        </Badge>
                      ) : null}
                    </div>
                    <p className="text-slate-500 dark:text-slate-400">
                      Recomendado: registrar versión, fuente y licencia en notas para trazabilidad.
                    </p>
                  </div>
                )}

                {bookmark.resourceType === 'note' && (
                  <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    <p className="text-slate-500 dark:text-slate-400">
                      Este recurso es de tipo nota. Usa la sección de notas para consolidar decisiones, pendientes y enlaces relacionados.
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-8 text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                      onClick={() => setIsEditingNotes(true)}
                    >
                      Editar nota
                    </Button>
                  </div>
                )}
              </div>
            )}

            <Separator className="bg-slate-200 dark:bg-white/10" />

            {/* Tags */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5">
              <h4 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                <Tag className="w-3.5 h-3.5" />
                Etiquetas
              </h4>
              {bookmark.tags && bookmark.tags.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {bookmark.tags.map((tag) => (
                    <Badge
                      key={tag.id}
                      variant="secondary"
                      className="border-violet-200 bg-violet-50 px-2 py-0.5 text-xs text-violet-700 hover:bg-violet-100 dark:border-white/10 dark:bg-violet-500/15 dark:text-violet-200 dark:hover:bg-violet-500/25"
                    >
                      {tag.name}
                    </Badge>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Sin etiquetas</p>
              )}
            </div>

            {/* Collection */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5">
              <h4 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                <Folder className="w-3.5 h-3.5" />
                Colección
              </h4>
              {collections.length > 0 ? (
                <Select
                  value={bookmark.collectionId || 'none'}
                  onValueChange={(val) => {
                    const newCollectionId = val === 'none' ? null : val;
                    onMoveToCollection?.(bookmark.id, newCollectionId);
                  }}
                >
                  <SelectTrigger className="h-9 border-slate-300 bg-white text-xs text-slate-900 dark:border-white/10 dark:bg-slate-950/70 dark:text-white">
                    <SelectValue placeholder="Sin colección" />
                  </SelectTrigger>
                  <SelectContent className="border-slate-200 bg-white dark:border-white/10 dark:bg-slate-800">
                    <SelectItem value="none">
                      <span className="text-gray-400">Sin colección</span>
                    </SelectItem>
                    {collections.map((col) => (
                      <SelectItem key={col.id} value={col.id}>
                        <span className="flex items-center gap-2">
                          <Folder className="w-3 h-3" style={{ color: col.color || '#8b5cf6' }} />
                          {col.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : bookmark.collection ? (
                <Badge variant="secondary" className="border-cyan-200 bg-cyan-50 text-xs text-cyan-700 dark:border-white/10 dark:bg-cyan-500/15 dark:text-cyan-200">
                  {bookmark.collection.name}
                </Badge>
              ) : (
                <p className="text-xs text-gray-500">Sin colección</p>
              )}
            </div>

            <Separator className="bg-slate-200 dark:bg-white/10" />

            {/* Notes */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5">
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                  <FileText className="w-3.5 h-3.5" />
                  {isSecretResource ? 'Bóveda secreta' : 'Notas personales'}
                </h4>
              <div className="flex items-center gap-2">
                {isSecretResource && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      if (!vault.isUnlocked) {
                        const unlocked = await vault.requireUnlocked({
                          mode: 'unlock',
                          reason: 'ver el contenido secreto',
                        });
                        if (unlocked) {
                          setShowSecretValue(true);
                        }
                        return;
                      }
                      setShowSecretValue((current) => !current);
                    }}
                    className="h-7 text-[10px] text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white"
                  >
                    {showSecretValue ? <EyeOff className="w-3 h-3 mr-1" /> : <Eye className="w-3 h-3 mr-1" />}
                    {vault.isUnlocked ? (showSecretValue ? 'Ocultar' : 'Mostrar') : 'Desbloquear'}
                  </Button>
                )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsEditingNotes(!isEditingNotes)}
                    disabled={isSecretResource && !vault.isUnlocked}
                    className="h-7 text-[10px] text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white"
                  >
                    <Edit2 className="w-3 h-3 mr-1" />
                    {isEditingNotes ? 'Cancelar' : isSecretResource ? 'Editar secreto' : 'Editar'}
                  </Button>
                </div>
              </div>
              {isEditingNotes ? (
                <div className="space-y-2">
                  <Textarea
                    value={notesValue}
                    onChange={(e) => setNotesValue(e.target.value)}
                    placeholder={isSecretResource ? 'SSH key, PAT, token, password...' : 'Escribe notas sobre este bookmark...'}
                    rows={4}
                    className="border-slate-300 bg-white text-sm text-slate-900 dark:border-white/10 dark:bg-slate-950/70 dark:text-white"
                  />
                  <Button
                    size="sm"
                    onClick={handleSaveNotes}
                    disabled={isSecretResource && !vault.isUnlocked}
                    className="h-8 text-xs bg-violet-600 text-white hover:bg-violet-700"
                  >
                    {isSecretResource ? 'Guardar secreto' : 'Guardar notas'}
                  </Button>
                </div>
              ) : isSecretResource ? (
                <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-white/5">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-amber-300">
                    <Lock className="h-3.5 w-3.5" />
                    Vault
                  </div>
                  {!vault.isUnlocked ? (
                    <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-100">
                      La bóveda está bloqueada. Desbloquéala para ver o copiar este secreto.
                    </p>
                  ) : (
                    <p className="whitespace-pre-wrap break-words font-mono text-sm text-slate-700 dark:text-slate-200">
                      {showSecretValue ? (notesValue || 'Sin secreto guardado') : '••••••••••••••••••'}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-8 text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                      onClick={handleCopySecret}
                      disabled={!vault.isUnlocked}
                    >
                      <Copy className="w-3.5 h-3.5 mr-1.5" />
                      Copiar secreto
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                  {bookmark.notes || <span className="italic text-slate-500 dark:text-gray-500">Sin notas</span>}
                </p>
              )}
            </div>

            <Separator className="bg-slate-200 dark:bg-white/10" />

            {/* Highlights */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5">
              <div className="flex items-center justify-between">
                <h4 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                  <Highlighter className="w-3.5 h-3.5" />
                  Highlights ({highlights.length})
                </h4>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowAddHighlight(!showAddHighlight)}
                  className="h-7 text-[10px] text-slate-500 hover:text-slate-900 dark:text-gray-400 dark:hover:text-white"
                >
                  <Plus className="w-3 h-3 mr-1" />
                  Añadir
                </Button>
              </div>

              {showAddHighlight && (
                <div className="space-y-2 rounded-2xl border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-500/20 dark:bg-yellow-500/5">
                  <Textarea
                    value={newHighlightText}
                    onChange={(e) => setNewHighlightText(e.target.value)}
                    placeholder="Pega o escribe el texto destacado..."
                    rows={3}
                    className="border-slate-300 bg-white text-sm text-slate-900 dark:border-white/10 dark:bg-slate-950/70 dark:text-white"
                  />
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      onClick={handleAddHighlight}
                      disabled={!newHighlightText.trim()}
                      className="h-8 text-xs bg-yellow-600 text-white hover:bg-yellow-700"
                    >
                      Guardar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => { setShowAddHighlight(false); setNewHighlightText(''); }}
                      className="h-8 text-xs text-slate-500 dark:text-gray-400"
                    >
                      Cancelar
                    </Button>
                  </div>
                </div>
              )}

              {highlights.length > 0 ? (
                <div className="space-y-2">
                  {highlights.map((highlight) => (
                    <div
                      key={highlight.id}
                      className="group/highlight rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-slate-950/60"
                      style={{ borderLeftColor: highlight.color || '#FFEB3B' }}
                    >
                      <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">"{highlight.text}"</p>
                      {highlight.note && (
                        <p className="mt-1 text-xs italic text-slate-500 dark:text-slate-500">— {highlight.note}</p>
                      )}
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[10px] text-slate-500">
                          {formatDate(highlight.createdAt)}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteHighlight(highlight.id)}
                          className="h-6 w-6 p-0 text-slate-500 opacity-0 transition-opacity hover:text-red-500 dark:hover:text-red-400 group-hover/highlight:opacity-100"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">Sin highlights aún</p>
              )}
            </div>

            <Separator className="bg-slate-200 dark:bg-white/10" />

            {/* Metadata */}
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5">
              <h4 className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                <Calendar className="w-3.5 h-3.5" />
                Info
              </h4>
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <div className="flex items-center gap-2">
                  <Link2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">{bookmark.url}</span>
                </div>
                <div>Tipo: {getResourceTypeLabel(bookmark.resourceType)}</div>
                <div>Creado: {formatDate(bookmark.createdAt)}</div>
                <div>Actualizado: {formatDate(bookmark.updatedAt)}</div>
                {bookmark.lastChecked && (
                  <div>Último check: {formatDate(bookmark.lastChecked)}</div>
                )}
                {bookmark.httpStatus && (
                  <div className={bookmark.httpStatus >= 400 ? 'text-red-400' : 'text-green-400'}>
                    HTTP Status: {bookmark.httpStatus}
                  </div>
                )}
                {bookmark.siteName && <div>Sitio: {bookmark.siteName}</div>}
                {propertySummary.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <div className="text-[10px] uppercase tracking-[0.16em] text-slate-500">Propiedades</div>
                    <div className="flex flex-wrap gap-1.5">
                      {propertySummary.map((property) => (
                        <Badge key={property.label} variant="secondary" className="border-slate-200 bg-slate-100 text-[10px] text-slate-700 dark:border-white/10 dark:bg-white/10 dark:text-gray-200">
                          {property.label}: {property.value}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
                {bookmark.image && <div>Vista previa: disponible</div>}
                <div>Favorito: {bookmark.isFavorite ? 'sí' : 'no'}</div>
                <div>Leer después: {bookmark.readLater ? 'sí' : 'no'}</div>
              </div>
            </div>

            {(bookmark.resourceType === 'video' ||
              bookmark.resourceType === 'repo' ||
              bookmark.resourceType === 'code' ||
              bookmark.resourceType === 'article' ||
              bookmark.resourceType === 'tool' ||
              bookmark.resourceType === 'dataset' ||
              bookmark.resourceType === 'secret') && (
              <>
                <Separator className="bg-slate-200 dark:bg-white/10" />

                <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/5">
                  <h4 className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Lectura rápida</h4>
                  <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-700 dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-300">
                    {bookmark.resourceType === 'video' && 'Este recurso se clasifica como video. Úsalo para contenido audiovisual, tutoriales o conferencias.'}
                    {bookmark.resourceType === 'repo' && 'Este recurso se clasifica como repositorio. Conviene complementar con notas técnicas, stack y estado de evaluación.'}
                    {bookmark.resourceType === 'code' && 'Este recurso se clasifica como código. Es útil para snippets, referencias técnicas y documentación de implementación.'}
                    {bookmark.resourceType === 'article' && 'Este recurso se clasifica como artículo. Prioriza resumen, highlights y notas si es material de lectura.'}
                    {bookmark.resourceType === 'tool' && 'Este recurso se clasifica como herramienta. Conviene guardar contexto de uso, pricing y caso de adopción.'}
                    {bookmark.resourceType === 'dataset' && 'Este recurso se clasifica como dataset. Conviene documentar procedencia, licencia y frecuencia de actualización.'}
                    {bookmark.resourceType === 'secret' && 'Este recurso se clasifica como secreto. El contenido está oculto por defecto; usa mostrar/copiar para trabajar con llaves, PATs o tokens.'}
                  </div>
                </div>
              </>
            )}

            {/* Danger zone */}
            <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-500/10 dark:bg-red-500/5">
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-8 flex-1 text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                  onClick={() => onEdit(bookmark)}
                >
                  <Edit2 className="w-3.5 h-3.5 mr-1.5" />
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-8 flex-1 text-xs border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                  onClick={() => onToggleArchive(bookmark.id, !bookmark.isArchived)}
                >
                  <Archive className="w-3.5 h-3.5 mr-1.5" />
                  {bookmark.isArchived ? 'Desarchivar' : 'Archivar'}
                </Button>
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="h-8 w-full text-xs bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20"
                onClick={() => {
                  if (confirm('¿Eliminar este bookmark?')) {
                    onDelete(bookmark.id);
                    onClose();
                  }
                }}
              >
                <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                Eliminar
              </Button>
            </div>
          </div>
        </ScrollArea>

        {selectionMenu && (
          <div
            className="fixed z-[60] w-72 rounded-2xl border border-slate-200 bg-white/95 p-3 text-slate-900 shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-950/95 dark:text-white"
            style={{ left: selectionMenu.x, top: selectionMenu.y }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-2">
              <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Selección detectada</p>
              <p className="mt-1 line-clamp-4 text-xs text-slate-700 dark:text-slate-200">{selectionMenu.text}</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" className="h-7 flex-1 bg-yellow-600 text-white hover:bg-yellow-700" onClick={() => void handleAddSelectedHighlight()}>
                Agregar highlight
              </Button>
              <Button size="sm" variant="ghost" className="h-7 px-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white" onClick={() => setSelectionMenu(null)}>
                Cerrar
              </Button>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
