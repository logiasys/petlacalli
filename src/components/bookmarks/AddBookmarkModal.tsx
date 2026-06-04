'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, Sparkles, Link2, Tag, FolderOpen, FileText, Star, Clock, Folder, ChevronRight, AlertTriangle, Video, Code2, Music, Image, Share2, Wrench, Globe, Lock, Database, UserRound, GitBranch } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import type { Collection, Resource, ResourceInput, ResourceKind, ResourceMetadata, ResourceProperties } from '@/types';
import { useSecretVault } from '@/components/vault/SecretVaultProvider';
import { getResourcePropertyFields, inferResourceProperties } from '@/modules/resources/properties';

interface AddBookmarkModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: ResourceInput) => Promise<void>;
  onFetchMetadata: (url: string) => Promise<ResourceMetadata | null>;
  collections: Collection[];
  allTags?: Array<{ id: string; name: string; color: string | null }>;
  existingUrls?: string[];
  editBookmark?: Resource | null;
}

const RESOURCE_TYPE_OPTIONS = [
  { value: 'link', icon: Globe, label: 'Enlace' },
  { value: 'article', icon: FileText, label: 'Artículo' },
  { value: 'video', icon: Video, label: 'Video' },
  { value: 'repo', icon: GitBranch, label: 'Repo' },
  { value: 'code', icon: Code2, label: 'Código' },
  { value: 'document', icon: FileText, label: 'Documento' },
  { value: 'image', icon: Image, label: 'Imagen' },
  { value: 'audio', icon: Music, label: 'Audio' },
  { value: 'social', icon: Share2, label: 'Social' },
  { value: 'tool', icon: Wrench, label: 'Herramienta' },
  { value: 'dataset', icon: Database, label: 'Dataset' },
  { value: 'person', icon: UserRound, label: 'Persona' },
  { value: 'secret', icon: Lock, label: 'Secreto' },
] as const;

// Helper function to build collection tree and flatten it with depth info
function flattenCollectionTree(collections: Collection[]): Array<Collection & { depth: number; path: string }> {
  const result: Array<Collection & { depth: number; path: string }> = [];
  
  // Create a map for quick lookup
  const collectionMap = new Map<string, Collection>();
  collections.forEach(c => collectionMap.set(c.id, c));
  
  // Get children for a parent
  const getChildren = (parentId: string | null): Collection[] => {
    return collections.filter(c => c.parentId === parentId);
  };
  
  // Recursive function to process collections
  const processCollection = (collection: Collection, depth: number, parentPath: string) => {
    const path = parentPath ? `${parentPath} / ${collection.name}` : collection.name;
    result.push({ ...collection, depth, path });
    
    const children = getChildren(collection.id);
    children.forEach(child => processCollection(child, depth + 1, path));
  };
  
  // Start with root collections (no parent)
  const rootCollections = getChildren(null);
  rootCollections.forEach(collection => processCollection(collection, 0, ''));
  
  return result;
}

export function AddBookmarkModal({
  open,
  onOpenChange,
  onSubmit,
  onFetchMetadata,
  collections,
  allTags = [],
  existingUrls = [],
  editBookmark,
}: AddBookmarkModalProps) {
  const vault = useSecretVault();
  const [url, setUrl] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [collectionId, setCollectionId] = React.useState('');
  const [tags, setTags] = React.useState<string[]>([]);
  const [tagInput, setTagInput] = React.useState('');
  const [isFavorite, setIsFavorite] = React.useState(false);
  const [readLater, setReadLater] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isFetchingMetadata, setIsFetchingMetadata] = React.useState(false);
  const [duplicateWarning, setDuplicateWarning] = React.useState(false);
  const [showTagSuggestions, setShowTagSuggestions] = React.useState(false);
  const [resourceType, setResourceType] = React.useState<ResourceKind>('link');
  const [resourceProperties, setResourceProperties] = React.useState<ResourceProperties>({});
  const [aiSuggested, setAiSuggested] = React.useState(false);
  const tagInputRef = React.useRef<HTMLInputElement>(null);

  // Flatten collections with depth info for display
  const flattenedCollections = React.useMemo(() => {
    return flattenCollectionTree(collections);
  }, [collections]);

  const selectedCollection = React.useMemo(() => {
    return flattenedCollections.find((collection) => collection.id === collectionId) || null;
  }, [collectionId, flattenedCollections]);

  const activeResourceType = React.useMemo(
    () => RESOURCE_TYPE_OPTIONS.find((option) => option.value === resourceType) || RESOURCE_TYPE_OPTIONS[0],
    [resourceType]
  );
  const captureComplete = resourceType === 'secret' ? Boolean(title.trim() || notes.trim()) : Boolean(url.trim());
  const classifyComplete = Boolean(resourceType);
  const organizeComplete = Boolean(collectionId) || tags.length > 0;

  // Filter tag suggestions based on input
  const tagSuggestions = React.useMemo(() => {
    if (!tagInput.trim()) return allTags.filter((t) => !tags.includes(t.name)).slice(0, 8);
    const q = tagInput.trim().toLowerCase();
    return allTags
      .filter((t) => t.name.toLowerCase().includes(q) && !tags.includes(t.name))
      .slice(0, 8);
  }, [tagInput, allTags, tags]);

  // Check for duplicate URL
  React.useEffect(() => {
    if (resourceType === 'secret' || !url || editBookmark) {
      setDuplicateWarning(false);
      return;
    }
    const normalizedUrl = url.trim().toLowerCase().replace(/\/$/, '');
    const isDupe = existingUrls.some(
      (u) => u.toLowerCase().replace(/\/$/, '') === normalizedUrl
    );
    setDuplicateWarning(isDupe);
  }, [url, existingUrls, editBookmark, resourceType]);

  // Populate form when editing
  React.useEffect(() => {
    if (editBookmark) {
      setUrl(editBookmark.url);
      setTitle(editBookmark.title || '');
      setDescription(editBookmark.description || '');
      setCollectionId(editBookmark.collectionId || '');
      setTags(editBookmark.tags?.map((t) => t.name) || []);
      setIsFavorite(editBookmark.isFavorite);
      setReadLater(editBookmark.readLater);
      setResourceType(editBookmark.resourceType || 'link');
      setResourceProperties((editBookmark.properties || {}) as ResourceProperties);
    } else {
      resetForm();
    }
  }, [editBookmark]);

  React.useEffect(() => {
    if (!editBookmark) return;

    let active = true;

    const syncNotes = async () => {
      if (editBookmark.resourceType === 'secret') {
        if (!vault.isUnlocked) {
          if (active) {
            setNotes('');
          }
          return;
        }

        const decrypted = await vault.decryptSecret(editBookmark.notes);
        if (active) {
          setNotes(decrypted || '');
        }
        return;
      }

      if (active) {
        setNotes(editBookmark.notes || '');
      }
    };

    void syncNotes();

    return () => {
      active = false;
    };
  }, [editBookmark, vault.decryptSecret, vault.isUnlocked]);

  const resetForm = () => {
    setUrl('');
    setTitle('');
    setDescription('');
    setNotes('');
    setCollectionId('');
    setTags([]);
    setTagInput('');
    setIsFavorite(false);
    setReadLater(false);
    setResourceType('link');
    setResourceProperties({});
    setAiSuggested(false);
  };

  // Smart suggestion: match metadata against collections and tags
  const suggestCollectionAndTags = (metadata: { title?: string | null; description?: string | null; siteName?: string | null; keywords?: string[]; resourceType?: string }) => {
    const text = [
      metadata.title || '',
      metadata.description || '',
      metadata.siteName || '',
      ...(metadata.keywords || []),
    ].join(' ').toLowerCase();

    // Score collections by keyword overlap
    let bestCollectionId = '';
    let bestScore = 0;
    for (const collection of collections) {
      let score = 0;
      const words = collection.name.toLowerCase().split(/[\s&/,]+/).filter(w => w.length > 2);
      for (const word of words) {
        if (text.includes(word)) score += word.length;
      }
      if (collection.description) {
        const descWords = collection.description.toLowerCase().split(/[\s&/,]+/).filter(w => w.length > 2);
        for (const word of descWords) {
          if (text.includes(word)) score += word.length * 0.5;
        }
      }
      if (score > bestScore) {
        bestScore = score;
        bestCollectionId = collection.id;
      }
    }

    // Suggest tags by matching existing tags against content
    const suggestedTags: string[] = [];
    for (const tag of allTags) {
      const tagName = tag.name.toLowerCase();
      if (text.includes(tagName) && !tags.includes(tag.name)) {
        suggestedTags.push(tag.name);
      }
    }
    // Also match keywords against existing tags
    for (const keyword of (metadata.keywords || [])) {
      const match = allTags.find(t => t.name.toLowerCase() === keyword.toLowerCase());
      if (match && !tags.includes(match.name) && !suggestedTags.includes(match.name)) {
        suggestedTags.push(match.name);
      }
    }

    return { collectionId: bestScore >= 3 ? bestCollectionId : '', tags: suggestedTags.slice(0, 5) };
  };

  const handleFetchMetadata = async () => {
    if (resourceType === 'secret' || !url) return;

    setIsFetchingMetadata(true);
    try {
      const metadata = await onFetchMetadata(url);
      if (metadata) {
        setTitle(metadata.title || title);
        setDescription(metadata.description || description);

        // Set resource type
        if (metadata.resourceType) {
          setResourceType(metadata.resourceType);
        }

        if (metadata.properties) {
          setResourceProperties((prev) => ({
            ...metadata.properties,
            ...prev,
          }));
        }

        // Auto-suggest collection and tags
        const suggestions = suggestCollectionAndTags(metadata);
        if (!collectionId && suggestions.collectionId) {
          setCollectionId(suggestions.collectionId);
        }
        if (suggestions.tags.length > 0) {
          setTags(prev => [...new Set([...prev, ...suggestions.tags])]);
        }
        setAiSuggested(true);
      }
    } catch (error) {
      console.error('Failed to fetch metadata:', error);
    } finally {
      setIsFetchingMetadata(false);
    }
  };

  const handleUrlBlur = () => {
    if (resourceType !== 'secret' && url && !title) {
      handleFetchMetadata();
    }
  };

  const handleAddTag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      const newTag = tagInput.trim().toLowerCase();
      if (!tags.includes(newTag)) {
        setTags([...tags, newTag]);
      }
      setTagInput('');
      setShowTagSuggestions(false);
    }
    if (e.key === 'Escape') {
      setShowTagSuggestions(false);
    }
  };

  const handleSelectTagSuggestion = (tagName: string) => {
    if (!tags.includes(tagName)) {
      setTags([...tags, tagName]);
    }
    setTagInput('');
    setShowTagSuggestions(false);
    tagInputRef.current?.focus();
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const resourcePropertyFields = React.useMemo(
    () => getResourcePropertyFields(resourceType),
    [resourceType]
  );

  const handleResourcePropertyChange = (key: string, value: string) => {
    setResourceProperties((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const safeUrl = resourceType === 'secret'
      ? (url.trim() || `secret://${(title || 'secret').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`)
      : url.trim();
    if (!safeUrl) return;

    setIsLoading(true);
    try {
      let nextNotes: string | undefined = notes || undefined;
      if (resourceType === 'secret') {
        const unlocked = await vault.requireUnlocked({
          mode: editBookmark ? 'unlock' : 'setup',
          reason: 'guardar un secreto cifrado',
        });
        if (!unlocked) {
          return;
        }
        nextNotes = await vault.encryptSecret(notes);
      }

      const inferredProperties = inferResourceProperties(resourceType, safeUrl, title, description) || {};
      const nextProperties = Object.fromEntries(
        resourcePropertyFields
          .map((field) => [field.key, resourceProperties[field.key]?.trim() || inferredProperties[field.key]?.trim() || ''] as const)
          .filter(([, value]) => Boolean(value))
      );

      await onSubmit({
        url: safeUrl,
        title: title || undefined,
        description: description || undefined,
        notes: nextNotes,
        properties: Object.keys(nextProperties).length > 0 ? nextProperties : undefined,
        collectionId: collectionId || undefined,
        tags: tags.length > 0 ? tags : undefined,
        isFavorite,
        readLater,
        resourceType,
      });
      resetForm();
      onOpenChange(false);
    } catch (error) {
      console.error('Failed to save bookmark:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(98vw,84rem)] max-h-[94vh] overflow-hidden border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-white/10 dark:bg-slate-950 dark:text-white sm:max-w-6xl xl:max-w-[84rem]">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          className="flex max-h-[94vh] flex-col"
        >
          <DialogHeader className="pb-4">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/15 bg-violet-500/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.22em] text-violet-700 dark:text-violet-200">
                  {editBookmark ? 'Edición guiada' : 'Captura avanzada'}
                </div>
                <DialogTitle className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
                  {editBookmark ? 'Editar recurso' : 'Añadir recurso'}
                </DialogTitle>
                <DialogDescription className="max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                  {editBookmark
                    ? 'Ajusta clasificación, propiedades y contenido sin perder contexto.'
                    : 'Captura un recurso con su tipo, colección, etiquetas y estado rápido en una sola vista.'}
                </DialogDescription>
              </div>
              <div className="grid min-w-[18rem] gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500 shadow-sm dark:border-white/10 dark:bg-slate-900 dark:text-slate-300">
                <div className="flex items-center justify-between gap-3">
                  <span className="uppercase tracking-[0.18em] text-slate-400">Tipo activo</span>
                  <span className="font-medium text-slate-900 dark:text-white">{activeResourceType.label}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="uppercase tracking-[0.18em] text-slate-400">Colección</span>
                  <span className="max-w-[10rem] truncate font-medium text-slate-900 dark:text-white" title={selectedCollection?.path || 'Sin colección'}>
                    {selectedCollection?.path || 'Sin colección'}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="uppercase tracking-[0.18em] text-slate-400">Bóveda</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {resourceType === 'secret' ? (vault.isUnlocked ? 'Desbloqueada' : 'Bloqueada') : 'No aplica'}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-2 grid gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm dark:border-white/10 dark:bg-slate-900 sm:grid-cols-3">
              {[
                { label: 'Capturar', complete: captureComplete, hint: 'Fuente y contenido base' },
                { label: 'Clasificar', complete: classifyComplete, hint: 'Tipo y propiedades' },
                { label: 'Organizar', complete: organizeComplete, hint: 'Colección y etiquetas' },
              ].map((step, index) => (
                <div
                  key={step.label}
                  className={`rounded-xl border px-3 py-2 ${
                    step.complete
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200'
                      : 'border-slate-200 bg-slate-50 text-slate-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-semibold uppercase tracking-[0.18em]">Paso {index + 1}</span>
                    <span className="text-[11px] font-semibold">{step.complete ? 'Completo' : 'Pendiente'}</span>
                  </div>
                  <p className="mt-1 text-sm font-medium">{step.label}</p>
                  <p className="text-[11px] opacity-80">{step.hint}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge variant="secondary" className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-white">
                {resourceType === 'secret' ? 'Secreto cifrado local' : 'Recurso navegable'}
              </Badge>
              <Badge variant="secondary" className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-white">
                {selectedCollection ? selectedCollection.path : 'Sin colección'}
              </Badge>
              <Badge variant="secondary" className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-white">
                {tags.length > 0 ? `${tags.length} etiquetas` : 'Sin etiquetas'}
              </Badge>
              <Badge variant="secondary" className="bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-white">
                {isFavorite ? 'Favorito' : 'No favorito'}
              </Badge>
            </div>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="min-h-0 flex flex-1 flex-col">
            <ScrollArea className="min-h-0 flex-1 pr-2">
              <div className="space-y-5 pb-4 pr-1">
                <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(360px,0.8fr)]">
                  <div className="space-y-5">
                    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            Fuente principal
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            URL o identificador interno del recurso.
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-slate-500 dark:bg-white/10 dark:text-slate-300">
                          Paso 1
                        </span>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Input
                          id="url"
                          placeholder={resourceType === 'secret' ? 'secret://ssh-prod-01' : 'https://ejemplo.com'}
                          value={url}
                          onChange={(e) => setUrl(e.target.value)}
                          onBlur={handleUrlBlur}
                          className="flex-1 bg-white dark:bg-white/5"
                          required={resourceType !== 'secret'}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={handleFetchMetadata}
                          disabled={resourceType === 'secret' || !url || isFetchingMetadata}
                          className="border-slate-300 bg-white text-slate-900 hover:bg-slate-100 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
                          title="Autocompletar metadata"
                          aria-label="Autocompletar metadata"
                        >
                          {isFetchingMetadata ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                        </Button>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2 text-[11px]">
                        {duplicateWarning && (
                          <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            <span>Ya existe un recurso con esta URL</span>
                          </div>
                        )}
                        {aiSuggested && (
                          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-emerald-700 dark:text-emerald-300">
                            <Sparkles className="h-3.5 w-3.5" />
                            <span>Se sugirieron tipo, colección y etiquetas</span>
                          </div>
                        )}
                      </div>
                    </section>

                    <div className="grid gap-5 md:grid-cols-2">
                      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
                        <Label htmlFor="title" className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                          Título
                        </Label>
                        <Input
                          id="title"
                          placeholder="Título del recurso"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                          className="mt-3 bg-white dark:bg-white/5"
                        />
                      </section>

                      <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
                        <Label htmlFor="description" className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                          Descripción
                        </Label>
                        <Textarea
                          id="description"
                          placeholder="Breve descripción..."
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          rows={4}
                          className="mt-3 min-h-[120px] bg-white dark:bg-white/5"
                        />
                      </section>
                    </div>

                    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
                      <Label htmlFor="notes" className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                        <FileText className="h-4 w-4" />
                        {resourceType === 'secret' ? 'Contenido secreto' : 'Notas personales'}
                      </Label>
                      <Textarea
                        id="notes"
                        placeholder={resourceType === 'secret' ? 'SSH key, PAT, token, password...' : 'Tus notas privadas...'}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        rows={10}
                        disabled={resourceType === 'secret' && editBookmark?.resourceType === 'secret' && !vault.isUnlocked}
                        className="mt-3 min-h-[250px] bg-white font-mono dark:bg-white/5"
                      />
                      <div className="mt-3 space-y-2 text-[11px]">
                        {resourceType === 'secret' ? (
                          <>
                            <p className="text-amber-600 dark:text-amber-300">
                              Se guarda cifrado localmente y se oculta por defecto en el detalle.
                            </p>
                            {editBookmark?.resourceType === 'secret' && !vault.isUnlocked && (
                              <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-amber-700 dark:text-amber-200">
                                Desbloquea la bóveda para ver o editar el contenido secreto existente.
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="text-slate-500 dark:text-slate-400">
                            Usa este campo para contexto, resumen o tareas posteriores.
                          </p>
                        )}
                      </div>
                    </section>
                  </div>

                  <div className="space-y-5">
                    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            Clasificación
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Selecciona el tipo real del recurso.
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-slate-500 dark:bg-white/10 dark:text-slate-300">
                          Paso 2
                        </span>
                      </div>
                      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                        {RESOURCE_TYPE_OPTIONS.map(({ value, icon: Icon, label }) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setResourceType(value)}
                            className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition-all ${
                              resourceType === value
                                ? 'border-violet-500/50 bg-violet-500/10 text-violet-700 shadow-sm dark:text-violet-200'
                                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white dark:border-white/10 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10'
                            }`}
                          >
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </section>

                    {resourcePropertyFields.length > 0 && (
                      <section className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            Propiedades del recurso
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Los campos cambian según el tipo seleccionado.
                          </p>
                        </div>
                        <div className="mt-3 grid gap-3">
                          {resourcePropertyFields.map((field) => (
                            <div key={field.key} className="space-y-1.5">
                              <Label htmlFor={`resource-property-${field.key}`} className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                {field.label}
                              </Label>
                              <Input
                                id={`resource-property-${field.key}`}
                                value={resourceProperties[field.key] || ''}
                                onChange={(event) => handleResourcePropertyChange(field.key, event.target.value)}
                                placeholder={field.placeholder}
                                className="bg-white dark:bg-white/5"
                              />
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    <section className="rounded-2xl border border-slate-200/80 bg-white/70 p-4 shadow-sm backdrop-blur dark:border-white/10 dark:bg-white/5">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            Organización
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Colección y etiquetas para recuperar el recurso rápido.
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-slate-500 dark:bg-white/10 dark:text-slate-300">
                          Paso 3
                        </span>
                      </div>
                      <div className="mt-3 space-y-4">
                        <div className="space-y-2">
                          <Label htmlFor="collection" className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            <FolderOpen className="h-4 w-4" />
                            Colección
                          </Label>
                          <Select value={collectionId || 'none'} onValueChange={(v) => setCollectionId(v === 'none' ? '' : v)}>
                            <SelectTrigger className="bg-white dark:bg-slate-950">
                              <SelectValue placeholder="Sin colección" />
                            </SelectTrigger>
                            <SelectContent className="max-h-[320px]">
                              <SelectItem value="none">
                                <span className="text-gray-500">Sin colección</span>
                              </SelectItem>
                              {flattenedCollections.map((collection) => (
                                <SelectItem key={collection.id} value={collection.id}>
                                  <div className="flex items-center gap-2">
                                    <span className="flex items-center" style={{ paddingLeft: `${collection.depth * 16}px` }}>
                                      {collection.depth > 0 && <ChevronRight className="mr-1 h-3 w-3 text-gray-400" />}
                                      <Folder className="mr-1.5 h-3.5 w-3.5" style={{ color: collection.color || '#8b5cf6' }} />
                                    </span>
                                    <span>{collection.name}</span>
                                    {collection.depth > 0 && (
                                      <span className="max-w-[120px] truncate text-[10px] text-gray-400">
                                        ({collection.path.split(' / ').slice(0, -1).join(' → ')})
                                      </span>
                                    )}
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor="tags" className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                            <Tag className="h-4 w-4" />
                            Etiquetas
                          </Label>
                          <div className="mb-2 flex flex-wrap gap-2">
                            <AnimatePresence>
                              {tags.map((tag) => (
                                <motion.div
                                  key={tag}
                                  initial={{ opacity: 0, scale: 0.8 }}
                                  animate={{ opacity: 1, scale: 1 }}
                                  exit={{ opacity: 0, scale: 0.8 }}
                                >
                                  <Badge variant="secondary" className="gap-1 bg-slate-100 text-slate-900 dark:bg-white/10 dark:text-white">
                                    {tag}
                                    <button type="button" onClick={() => handleRemoveTag(tag)} className="ml-1 hover:text-red-500">
                                      <X className="h-3 w-3" />
                                    </button>
                                  </Badge>
                                </motion.div>
                              ))}
                            </AnimatePresence>
                          </div>
                          <Input
                            id="tags"
                            ref={tagInputRef}
                            placeholder="Escribe y presiona Enter..."
                            value={tagInput}
                            onChange={(e) => {
                              setTagInput(e.target.value);
                              setShowTagSuggestions(true);
                            }}
                            onFocus={() => setShowTagSuggestions(true)}
                            onBlur={() => {
                              setTimeout(() => setShowTagSuggestions(false), 200);
                            }}
                            onKeyDown={handleAddTag}
                            className="bg-white dark:bg-white/5"
                          />
                          {showTagSuggestions && tagSuggestions.length > 0 && (
                            <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-white/10 dark:bg-slate-950">
                              {tagSuggestions.map((suggestion) => (
                                <button
                                  key={suggestion.id}
                                  type="button"
                                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-white/10"
                                  onMouseDown={(e) => e.preventDefault()}
                                  onClick={() => handleSelectTagSuggestion(suggestion.name)}
                                >
                                  {suggestion.color && (
                                    <span className="h-2 w-2 flex-shrink-0 rounded-full" style={{ background: suggestion.color }} />
                                  )}
                                  <span className="text-slate-700 dark:text-slate-300">{suggestion.name}</span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </section>

                    <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900/80">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">
                        Acciones rápidas
                      </p>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                          <Switch id="favorite" checked={isFavorite} onCheckedChange={setIsFavorite} />
                          <Label htmlFor="favorite" className="flex cursor-pointer items-center gap-1 text-sm">
                            <Star className="h-4 w-4" />
                            Favorito
                          </Label>
                        </div>
                        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-white/5">
                          <Switch id="readLater" checked={readLater} onCheckedChange={setReadLater} />
                          <Label htmlFor="readLater" className="flex cursor-pointer items-center gap-1 text-sm">
                            <Clock className="h-4 w-4" />
                            Leer después
                          </Label>
                        </div>
                      </div>
                    </section>
                  </div>
                </div>
              </div>
            </ScrollArea>

            <DialogFooter className="mt-4 items-start gap-3 border-t border-slate-200/80 pt-4 dark:border-white/10 sm:items-center sm:justify-between">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {resourceType === 'secret'
                  ? 'Los secretos se cifran localmente antes de persistirse.'
                  : 'Usa metadata para autocompletar y clasificar más rápido.'}
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={isLoading || (!url && resourceType !== 'secret') || (resourceType === 'secret' && editBookmark?.resourceType === 'secret' && !vault.isUnlocked)}
                  className="bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
                >
                  {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  {editBookmark ? 'Guardar cambios' : 'Añadir recurso'}
                </Button>
              </div>
            </DialogFooter>
          </form>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
