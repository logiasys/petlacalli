'use client';

import * as React from 'react';
import { Archive, CheckCircle2, Clock3, Globe, LayoutGrid, Loader2, Lock, MoveRight, PencilLine, Star, Tag, Trash2, Wand2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { createResource, fetchCollections, fetchMetadata, fetchResourcePage, updateResource, deleteResource } from '@/modules/resources/client';
import { addSpaceItems, fetchSpaces } from '@/modules/spaces/client';
import { SecretVaultProvider, useSecretVault } from '@/components/vault/SecretVaultProvider';
import { VaultHardeningDialog } from '@/components/vault/VaultHardeningDialog';
import { SyncStatusPill } from '@/components/sync/SyncStatusPill';

type CollectionOption = {
  id: string;
  name: string;
};

const RESOURCE_KIND_LABELS: Record<string, string> = {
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
  repo: 'Repo',
  dataset: 'Dataset',
  person: 'Persona',
  secret: 'Secreto',
};

function getResourceKindLabel(resourceType: string | null | undefined) {
  if (!resourceType) return 'Recurso';
  return RESOURCE_KIND_LABELS[resourceType] || resourceType;
}

function normalizeClipboardUrl(rawText: string) {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    parsed.hash = '';
    if ((parsed.protocol === 'https:' && parsed.port === '443') || (parsed.protocol === 'http:' && parsed.port === '80')) {
      parsed.port = '';
    }
    if (parsed.pathname.length > 1) {
      parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    }
    parsed.searchParams.sort();
    return parsed.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

export default function FloatingPage() {
  return (
    <SecretVaultProvider>
      <FloatingPageContent />
    </SecretVaultProvider>
  );
}

function detectSecretClipboard(rawText: string) {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const patterns: Array<{ regex: RegExp; label: string; tags: string[] }> = [
    { regex: /^ssh-(rsa|ed25519|dss|ecdsa)\s+/i, label: 'SSH Key', tags: ['secret', 'ssh'] },
    { regex: /^-----BEGIN [A-Z0-9 ]+-----/i, label: 'Private Key', tags: ['secret', 'key'] },
    { regex: /^(ghp_|github_pat_|gho_|ghu_|ghs_|ghr_)/i, label: 'GitHub PAT', tags: ['secret', 'github'] },
    { regex: /^(xox[pbars]-)/i, label: 'Slack Token', tags: ['secret', 'slack'] },
    { regex: /^(sk-[a-z0-9]{16,}|rk_[a-z0-9]{16,}|pk_[a-z0-9]{16,})/i, label: 'API Key', tags: ['secret', 'api'] },
    { regex: /(^|[\s_-])(password|passphrase|api[\s_-]?key|secret[\s_-]?key|token)([\s_-]|$)/i, label: 'Secret', tags: ['secret'] },
  ];

  return patterns.find((pattern) => pattern.regex.test(trimmed)) || null;
}

function suggestCollectionId(
  url: string,
  title: string,
  keywords: string[],
  collections: CollectionOption[],
  currentCollectionId: string
) {
  if (currentCollectionId !== 'none') {
    return currentCollectionId;
  }

  try {
    const parsed = new URL(url);
    const haystack = [parsed.hostname, parsed.pathname, title, ...keywords].join(' ').toLowerCase();
    let bestMatch: { id: string; score: number } | null = null;

    for (const collection of collections) {
      const normalizedName = collection.name.toLowerCase();
      let score = 0;

      if (haystack.includes(normalizedName)) {
        score += 3;
      }

      const tokens = normalizedName.split(/[^a-z0-9áéíóúñü]+/i).filter(Boolean);
      for (const token of tokens) {
        if (haystack.includes(token)) {
          score += token.length > 3 ? 2 : 1;
        }
      }

      const hostToken = parsed.hostname.replace(/^www\./, '').toLowerCase();
      if (hostToken.includes(normalizedName.replace(/\s+/g, ''))) {
        score += 2;
      }

      if (!bestMatch || score > bestMatch.score) {
        bestMatch = { id: collection.id, score };
      }
    }

    return bestMatch && bestMatch.score >= 2 ? bestMatch.id : null;
  } catch {
    return null;
  }
}

function FloatingPageContent() {
  const vault = useSecretVault();
  const [url, setUrl] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [tags, setTags] = React.useState('');
  const [collectionId, setCollectionId] = React.useState('none');
  const [spaceId, setSpaceId] = React.useState('none');
  const [collections, setCollections] = React.useState<CollectionOption[]>([]);
  const [spaces, setSpaces] = React.useState<Array<{ id: string; name: string }>>([]);
  const [items, setItems] = React.useState<Array<{
    id: string;
    title: string | null;
    url: string;
    resourceType: string | null;
    readLater: boolean;
    isFavorite: boolean;
    isArchived: boolean;
    collectionId: string | null;
    tags: string[];
  }>>([]);
  const [loading, setLoading] = React.useState(false);
  const [metadataLoading, setMetadataLoading] = React.useState(false);
  const [secretMode, setSecretMode] = React.useState(false);
  const [secretValue, setSecretValue] = React.useState('');
  const [clipboardHint, setClipboardHint] = React.useState('Listo para detectar URLs del portapapeles');
  const [favoriteDraft, setFavoriteDraft] = React.useState(false);
  const [readLaterDraft, setReadLaterDraft] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editTitle, setEditTitle] = React.useState('');
  const [editTags, setEditTags] = React.useState('');
  const [editCollectionId, setEditCollectionId] = React.useState('none');
  const [editReadLater, setEditReadLater] = React.useState(false);
  const [editFavorite, setEditFavorite] = React.useState(false);
  const lastClipboardValueRef = React.useRef('');

  const loadRecent = React.useCallback(async () => {
    const payload = await fetchResourcePage(1, 8);
    if (payload.success && payload.data) {
      setItems(
        payload.data.map((item) => ({
          id: item.id,
          title: item.title,
          url: item.url,
          resourceType: item.resourceType,
          readLater: item.readLater,
          isFavorite: item.isFavorite,
          isArchived: item.isArchived,
          collectionId: item.collectionId,
          tags: item.tags?.map((tag) => tag.name) || [],
        }))
      );
    }
  }, []);

  React.useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  React.useEffect(() => {
    void (async () => {
      const payload = await fetchCollections(false);
      if (payload.success && payload.data) {
        setCollections(payload.data.map((collection) => ({ id: collection.id, name: collection.name })));
      }
    })();
  }, []);

  React.useEffect(() => {
    void (async () => {
      const payload = await fetchSpaces();
      if (payload.success && payload.data) {
        setSpaces(payload.data.map((space) => ({ id: space.id, name: space.name })));
      }
    })();
  }, []);

  React.useEffect(() => {
    const savedCollectionId = window.localStorage.getItem('petlacalli.floating.collectionId');
    const savedSpaceId = window.localStorage.getItem('petlacalli.floating.spaceId');
    if (savedCollectionId) {
      setCollectionId(savedCollectionId);
    }
    if (savedSpaceId) {
      setSpaceId(savedSpaceId);
    }
  }, []);

  React.useEffect(() => {
    window.localStorage.setItem('petlacalli.floating.collectionId', collectionId);
  }, [collectionId]);

  React.useEffect(() => {
    window.localStorage.setItem('petlacalli.floating.spaceId', spaceId);
  }, [spaceId]);

  const activeCollection = React.useMemo(
    () => collections.find((collection) => collection.id === collectionId) || null,
    [collectionId, collections]
  );

  const activeSpace = React.useMemo(
    () => spaces.find((space) => space.id === spaceId) || null,
    [spaceId, spaces]
  );

  const draftStatusLabel = secretMode ? 'Secreto' : 'Recurso';
  const draftStatusTone = secretMode
    ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
    : 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200';

  const applyMetadataToDraft = React.useCallback(
    async (inputUrl: string) => {
      const normalizedUrl = normalizeClipboardUrl(inputUrl);
      if (!normalizedUrl) return false;

      setSecretMode(false);
      setSecretValue('');
      setUrl(normalizedUrl);
      setMetadataLoading(true);
      try {
        const payload = await fetchMetadata(normalizedUrl);
        if (payload.success && payload.data) {
          if (!title.trim() && payload.data.title) {
            setTitle(payload.data.title);
          }
          if (!tags.trim() && payload.data.keywords.length > 0) {
            setTags(payload.data.keywords.slice(0, 4).join(', '));
          }

          const suggestedCollectionId = suggestCollectionId(
            normalizedUrl,
            payload.data.title || '',
            payload.data.keywords,
            collections,
            collectionId
          );

          if (suggestedCollectionId && suggestedCollectionId !== collectionId) {
            setCollectionId(suggestedCollectionId);
          }
          setClipboardHint('URL detectada y metadata aplicada');
        }
        return true;
      } finally {
        setMetadataLoading(false);
      }
    },
    [collectionId, collections, tags, title]
  );

  const handleFetchMetadata = async () => {
    if (!url.trim() || secretMode) return;
    setMetadataLoading(true);
    try {
      await applyMetadataToDraft(url.trim());
    } finally {
      setMetadataLoading(false);
    }
  };

  React.useEffect(() => {
    const readClipboard = async () => {
      try {
        const clipboardText = await navigator.clipboard.readText();
        const normalizedClipboard = normalizeClipboardUrl(clipboardText);
        if (normalizedClipboard) {
          if (normalizedClipboard === lastClipboardValueRef.current) {
            return;
          }

          lastClipboardValueRef.current = normalizedClipboard;
          await applyMetadataToDraft(normalizedClipboard);
          return;
        }

        const secretCandidate = detectSecretClipboard(clipboardText);
        if (!secretCandidate || clipboardText === lastClipboardValueRef.current) {
          return;
        }

        lastClipboardValueRef.current = clipboardText;
        setSecretMode(true);
        setSecretValue(clipboardText.trim());
        setUrl(`secret://${secretCandidate.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`);
        if (!title.trim()) {
          setTitle(secretCandidate.label);
        }
        if (!tags.trim()) {
          setTags(secretCandidate.tags.join(', '));
        }
        setClipboardHint(`Se detectó un secreto: ${secretCandidate.label}`);
      } catch {
        // Clipboard access can fail without permission or user gesture.
      }
    };

    const handleFocus = () => {
      void readClipboard();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      const key = event.key.toLowerCase();
      if (key === 'c' || key === 'v') {
        window.setTimeout(() => {
          void readClipboard();
        }, 120);
      }
    };

    void readClipboard();
    window.addEventListener('focus', handleFocus);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [applyMetadataToDraft]);

  const handleCreate = async () => {
    if (!url.trim() && !secretMode) return;
    setLoading(true);
    try {
      let nextNotes: string | undefined = secretMode ? secretValue || '' : undefined;
      if (secretMode) {
        const unlocked = await vault.requireUnlocked({
          mode: vault.isConfigured ? 'unlock' : 'setup',
          reason: 'guardar un secreto cifrado',
        });
        if (!unlocked) {
          return;
        }
        nextNotes = await vault.encryptSecret(secretValue || '');
      }

      const created = await createResource({
        url: url.trim() || `secret://${(title || 'secret').trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`,
        title: title.trim() || undefined,
        tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
        collectionId: collectionId === 'none' ? undefined : collectionId,
        isFavorite: favoriteDraft,
        readLater: readLaterDraft,
        resourceType: secretMode ? 'secret' : undefined,
        notes: nextNotes,
      });
      if (spaceId !== 'none' && created.success && created.data) {
        await addSpaceItems({ spaceId, bookmarkId: created.data.id });
      }
      setUrl('');
      setTitle('');
      setTags('');
      setSecretMode(false);
      setSecretValue('');
      setFavoriteDraft(false);
      setReadLaterDraft(false);
      await loadRecent();
    } finally {
      setLoading(false);
    }
  };

  const toggleReadLater = async (id: string, readLater: boolean) => {
    await updateResource(id, { readLater: !readLater });
    await loadRecent();
  };

  const toggleFavorite = async (id: string, isFavorite: boolean) => {
    await updateResource(id, { isFavorite: !isFavorite });
    await loadRecent();
  };

  const toggleArchive = async (id: string, isArchived: boolean) => {
    await updateResource(id, { isArchived: !isArchived });
    await loadRecent();
  };

  const moveItemToCollection = async (id: string, nextCollectionId: string) => {
    await updateResource(id, { collectionId: nextCollectionId === 'none' ? undefined : nextCollectionId });
    await loadRecent();
  };

  const removeItem = async (id: string, title: string | null) => {
    const confirmed = window.confirm(`Eliminar ${title || 'este recurso'}?`);
    if (!confirmed) return;
    await deleteResource(id);
    await loadRecent();
  };

  const addItemToSpace = async (id: string) => {
    if (spaceId === 'none') return;
    await addSpaceItems({
      spaceId,
      bookmarkId: id,
    });
  };

  const beginEdit = (item: { id: string; title: string | null; tags: string[]; collectionId: string | null; readLater: boolean; isFavorite: boolean }) => {
    setEditingId(item.id);
    setEditTitle(item.title || '');
    setEditTags(item.tags.join(', '));
    setEditCollectionId(item.collectionId || 'none');
    setEditReadLater(item.readLater);
    setEditFavorite(item.isFavorite);
  };

  const saveEdit = async (id: string) => {
    await updateResource(id, {
      title: editTitle.trim() || undefined,
      tags: editTags.split(',').map((tag) => tag.trim()).filter(Boolean),
      collectionId: editCollectionId === 'none' ? undefined : editCollectionId,
      readLater: editReadLater,
      isFavorite: editFavorite,
    });
    setEditingId(null);
    setEditTitle('');
    setEditTags('');
    setEditCollectionId('none');
    setEditReadLater(false);
    setEditFavorite(false);
    await loadRecent();
  };

  return (
    <main className="screen-shell min-h-screen p-3 text-slate-100">
      <div className="mx-auto flex min-h-[calc(100vh-1.5rem)] w-full max-w-[560px] flex-col gap-3">
        <header className="screen-panel p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <p className="text-[10px] uppercase tracking-[0.32em] text-cyan-300">Petlacalli</p>
              <h1 className="text-lg font-semibold text-white">Captura rápida</h1>
              <p className="max-w-md text-xs leading-5 text-slate-400">{clipboardHint}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Badge className={`border px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] ${draftStatusTone}`}>
                {draftStatusLabel}
              </Badge>
              <SyncStatusPill />
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge variant="secondary" className="gap-1 bg-white/10 text-slate-100">
              <LayoutGrid className="h-3.5 w-3.5" />
              {activeCollection ? activeCollection.name : 'Sin colección'}
            </Badge>
            <Badge variant="secondary" className="gap-1 bg-white/10 text-slate-100">
              <MoveRight className="h-3.5 w-3.5" />
              {activeSpace ? activeSpace.name : 'Sin espacio'}
            </Badge>
            <Badge variant="secondary" className="gap-1 bg-white/10 text-slate-100">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {metadataLoading ? 'Analizando metadata' : 'Listo para pegar'}
            </Badge>
            <VaultHardeningDialog triggerClassName="h-7 border border-white/10 bg-white/10 px-2.5 text-[11px] text-slate-100 hover:bg-white/15" />
          </div>
        </header>

        <section className="screen-panel p-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">Captura</p>
              <h2 className="mt-1 text-base font-semibold text-white">Recurso, estado y destino</h2>
              <p className="mt-1 text-xs text-slate-400">Un solo flujo para guardar, clasificar y dejar listo el recurso.</p>
            </div>
            <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-slate-300">
              Paso 1-3
            </span>
          </div>

          <div className="mt-4 space-y-3">
            <div className="space-y-2">
              <Label htmlFor="floating-url" className="text-[11px] font-medium text-slate-300">
                URL
              </Label>
              <div className="flex gap-2">
                <Input
                  id="floating-url"
                  className="border-white/10 bg-slate-950 text-xs text-slate-100 placeholder:text-slate-500"
                  placeholder="https://ejemplo.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => void handleFetchMetadata()}
                  disabled={metadataLoading || !url.trim() || secretMode}
                  className="border-white/10 bg-white/5 text-slate-100 hover:bg-white/10"
                  title="Analizar metadata"
                  aria-label="Analizar metadata"
                >
                  {metadataLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="floating-title" className="text-[11px] font-medium text-slate-300">
                Título
              </Label>
              <Input
                id="floating-title"
                className="border-white/10 bg-slate-950 text-xs text-slate-100 placeholder:text-slate-500"
                placeholder="Título (opcional)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="floating-collection" className="text-[11px] font-medium text-slate-300">
                  Colección
                </Label>
                <Select value={collectionId} onValueChange={(value) => setCollectionId(value)}>
                  <SelectTrigger id="floating-collection" className="border-white/10 bg-slate-950 text-xs text-slate-100">
                    <SelectValue placeholder="Sin colección" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin colección</SelectItem>
                    {collections.map((collection) => (
                      <SelectItem key={collection.id} value={collection.id}>
                        {collection.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="floating-space" className="text-[11px] font-medium text-slate-300">
                  Espacio
                </Label>
                <Select value={spaceId} onValueChange={(value) => setSpaceId(value)}>
                  <SelectTrigger id="floating-space" className="border-white/10 bg-slate-950 text-xs text-slate-100">
                    <SelectValue placeholder="Sin espacio" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Sin espacio</SelectItem>
                    {spaces.map((space) => (
                      <SelectItem key={space.id} value={space.id}>
                        {space.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setSecretMode(false);
                  setSecretValue('');
                  setClipboardHint('Modo recurso activado');
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                  !secretMode
                    ? 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Globe className="h-4 w-4" />
                Recurso
              </button>
              <button
                type="button"
                onClick={() => {
                  setSecretMode(true);
                  setClipboardHint('Modo secreto activado');
                }}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                  secretMode
                    ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Lock className="h-4 w-4" />
                Secreto
              </button>
            </div>

            {secretMode && (
              <div className="space-y-2">
                <Label htmlFor="floating-secret" className="text-[11px] font-medium text-slate-300">
                  Secreto
                </Label>
                <Textarea
                  id="floating-secret"
                  className="min-h-[112px] border-white/10 bg-slate-950 font-mono text-xs text-slate-100 placeholder:text-slate-500"
                  placeholder="Pega tu SSH key, PAT, token o password"
                  value={secretValue}
                  onChange={(e) => setSecretValue(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="floating-tags" className="text-[11px] font-medium text-slate-300">
                Etiquetas
              </Label>
              <Input
                id="floating-tags"
                className="border-white/10 bg-slate-950 text-xs text-slate-100 placeholder:text-slate-500"
                placeholder="tags: ia, lectura"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
              />
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setFavoriteDraft((current) => !current)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                  favoriteDraft
                    ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Star className="h-4 w-4" />
                Favorito
              </button>
              <button
                type="button"
                onClick={() => setReadLaterDraft((current) => !current)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                  readLaterDraft
                    ? 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200'
                    : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Clock3 className="h-4 w-4" />
                Leer después
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-[11px] text-slate-400">
              <Archive className="h-3.5 w-3.5 shrink-0" />
              <span>{secretMode ? 'El contenido se cifrará localmente antes de guardarse.' : 'Si la URL es válida, se aplicará metadata automáticamente.'}</span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleFetchMetadata()}
                disabled={metadataLoading || !url.trim() || secretMode}
                className="border-white/10 bg-white/5 text-slate-100 hover:bg-white/10"
              >
                {metadataLoading ? <Wand2 className="mr-2 h-4 w-4 animate-spin" /> : <Wand2 className="mr-2 h-4 w-4" />}
                Metadata
              </Button>
              <Button
                type="button"
                onClick={() => void handleCreate()}
                disabled={loading}
                className="bg-linear-to-r from-cyan-600 to-violet-600 text-white hover:from-cyan-500 hover:to-violet-500"
              >
                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                Guardar
              </Button>
            </div>
          </div>
        </section>

        <section className="screen-panel flex min-h-0 flex-1 flex-col p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] uppercase tracking-[0.28em] text-slate-400">Recientes</p>
              <h2 className="mt-1 text-base font-semibold text-white">Últimos recursos capturados</h2>
            </div>
            <Badge variant="secondary" className="bg-white/10 text-slate-100">
              {items.length}
            </Badge>
          </div>

          <div className="mt-3 min-h-0 space-y-2 overflow-y-auto pr-1">
            {items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/5 p-4 text-sm text-slate-400">
                No hay recursos recientes todavía. Guarda uno desde aquí o pega una URL para empezar.
              </div>
            ) : items.map((item) => (
              <div key={item.id} className="rounded-2xl border border-white/10 bg-slate-950/90 p-3 transition-colors hover:border-cyan-400/20 hover:bg-slate-900/90">
                {editingId === item.id ? (
                  <div className="space-y-2">
                    <Input
                      className="border-white/10 bg-slate-900 text-xs text-slate-100 placeholder:text-slate-500"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder="Título"
                    />
                    <Input
                      className="border-white/10 bg-slate-900 text-xs text-slate-100 placeholder:text-slate-500"
                      value={editTags}
                      onChange={(e) => setEditTags(e.target.value)}
                      placeholder="tags: ia, lectura"
                    />
                    <Select value={editCollectionId} onValueChange={(value) => setEditCollectionId(value)}>
                      <SelectTrigger className="border-white/10 bg-slate-900 text-xs text-slate-100">
                        <SelectValue placeholder="Sin colección" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sin colección</SelectItem>
                        {collections.map((collection) => (
                          <SelectItem key={collection.id} value={collection.id}>
                            {collection.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setEditFavorite((current) => !current)}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                          editFavorite
                            ? 'border-amber-400/30 bg-amber-400/10 text-amber-200'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <Star className="h-4 w-4" />
                        Favorito
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditReadLater((current) => !current)}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                          editReadLater
                            ? 'border-cyan-400/30 bg-cyan-400/10 text-cyan-200'
                            : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                        }`}
                      >
                        <Clock3 className="h-4 w-4" />
                        Leer después
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium text-white">{item.title || item.url}</p>
                          <Badge variant="secondary" className="bg-white/10 text-[10px] uppercase tracking-[0.16em] text-slate-200">
                            {getResourceKindLabel(item.resourceType)}
                          </Badge>
                        </div>
                        <p className="truncate text-[11px] text-slate-400">{item.url}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => beginEdit(item)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-slate-300 transition-colors hover:bg-white/10"
                      >
                        <PencilLine className="h-3.5 w-3.5" />
                        Editar
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {item.isFavorite ? <Badge className="bg-amber-400/15 text-amber-200">Favorito</Badge> : null}
                      {item.readLater ? <Badge className="bg-cyan-400/15 text-cyan-200">Leer después</Badge> : null}
                      {item.isArchived ? <Badge className="bg-slate-500/20 text-slate-200">Archivado</Badge> : null}
                      {item.collectionId ? (
                        <Badge variant="secondary" className="bg-white/10 text-slate-100">
                          {collections.find((collection) => collection.id === item.collectionId)?.name || 'Colección'}
                        </Badge>
                      ) : null}
                    </div>

                    {item.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {item.tags.slice(0, 4).map((tag) => (
                          <span key={tag} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-1 text-[10px] text-slate-300">
                            <Tag className="h-3 w-3" />
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </>
                )}

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void toggleFavorite(item.id, item.isFavorite)}
                    className="h-8 px-2.5 text-[11px] text-amber-200 hover:bg-amber-400/10 hover:text-amber-100"
                  >
                    <Star className="mr-1 h-3.5 w-3.5" />
                    {item.isFavorite ? 'Quitar favorito' : 'Favorito'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void toggleReadLater(item.id, item.readLater)}
                    className="h-8 px-2.5 text-[11px] text-cyan-200 hover:bg-cyan-400/10 hover:text-cyan-100"
                  >
                    <Clock3 className="mr-1 h-3.5 w-3.5" />
                    {item.readLater ? 'Quitar leer' : 'Leer después'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void toggleArchive(item.id, item.isArchived)}
                    className="h-8 px-2.5 text-[11px] text-slate-300 hover:bg-white/10 hover:text-white"
                  >
                    <Archive className="mr-1 h-3.5 w-3.5" />
                    {item.isArchived ? 'Desarchivar' : 'Archivar'}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => void removeItem(item.id, item.title)}
                    className="h-8 px-2.5 text-[11px] text-rose-200 hover:bg-rose-400/10 hover:text-rose-100"
                  >
                    <Trash2 className="mr-1 h-3.5 w-3.5" />
                    Eliminar
                  </Button>
                  {spaceId !== 'none' && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => void addItemToSpace(item.id)}
                      className="h-8 px-2.5 text-[11px] text-emerald-200 hover:bg-emerald-400/10 hover:text-emerald-100"
                    >
                      <MoveRight className="mr-1 h-3.5 w-3.5" />
                      Enviar al espacio
                    </Button>
                  )}
                </div>

                {editingId === item.id ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void saveEdit(item.id)}
                      className="bg-linear-to-r from-cyan-600 to-violet-600 text-white hover:from-cyan-500 hover:to-violet-500"
                    >
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      Guardar
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditingId(null)}
                      className="text-slate-300 hover:bg-white/10 hover:text-white"
                    >
                      Cancelar
                    </Button>
                  </div>
                ) : (
                  <div className="mt-3">
                    <Select
                      value={item.collectionId || 'none'}
                      onValueChange={(value) => void moveItemToCollection(item.id, value)}
                    >
                      <SelectTrigger className="border-white/10 bg-slate-900 text-[11px] text-slate-100">
                        <SelectValue placeholder="Sin colección" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Sin colección</SelectItem>
                        {collections.map((collection) => (
                          <SelectItem key={collection.id} value={collection.id}>
                            {collection.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
