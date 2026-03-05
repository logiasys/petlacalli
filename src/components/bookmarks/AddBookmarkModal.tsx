'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Loader2, Sparkles, Link2, Tag, FolderOpen, FileText, Star, Clock, Folder, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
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
import type { Bookmark, Collection } from '@/types';

interface AddBookmarkModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: {
    url: string;
    title?: string;
    description?: string;
    notes?: string;
    collectionId?: string;
    tags?: string[];
    isFavorite?: boolean;
    readLater?: boolean;
  }) => Promise<void>;
  onFetchMetadata: (url: string) => Promise<any>;
  collections: Collection[];
  editBookmark?: Bookmark | null;
}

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
  editBookmark,
}: AddBookmarkModalProps) {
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

  // Flatten collections with depth info for display
  const flattenedCollections = React.useMemo(() => {
    return flattenCollectionTree(collections);
  }, [collections]);

  // Populate form when editing
  React.useEffect(() => {
    if (editBookmark) {
      setUrl(editBookmark.url);
      setTitle(editBookmark.title || '');
      setDescription(editBookmark.description || '');
      setNotes(editBookmark.notes || '');
      setCollectionId(editBookmark.collectionId || '');
      setTags(editBookmark.tags?.map((t) => t.name) || []);
      setIsFavorite(editBookmark.isFavorite);
      setReadLater(editBookmark.readLater);
    } else {
      resetForm();
    }
  }, [editBookmark]);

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
  };

  const handleFetchMetadata = async () => {
    if (!url) return;

    setIsFetchingMetadata(true);
    try {
      const metadata = await onFetchMetadata(url);
      if (metadata) {
        setTitle(metadata.title || title);
        setDescription(metadata.description || description);
      }
    } catch (error) {
      console.error('Failed to fetch metadata:', error);
    } finally {
      setIsFetchingMetadata(false);
    }
  };

  const handleUrlBlur = () => {
    if (url && !title) {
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
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setIsLoading(true);
    try {
      await onSubmit({
        url,
        title: title || undefined,
        description: description || undefined,
        notes: notes || undefined,
        collectionId: collectionId || undefined,
        tags: tags.length > 0 ? tags : undefined,
        isFavorite,
        readLater,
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
      <DialogContent className="sm:max-w-[500px] border-0 bg-gradient-to-br from-white/95 to-white/90 dark:from-gray-900/95 dark:to-gray-900/90 backdrop-blur-xl shadow-2xl">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
        >
          <DialogHeader>
            <DialogTitle className="text-xl font-bold bg-gradient-to-r from-violet-600 to-cyan-600 bg-clip-text text-transparent">
              {editBookmark ? 'Editar Bookmark' : 'Añadir Bookmark'}
            </DialogTitle>
            <DialogDescription>
              {editBookmark
                ? 'Modifica los detalles de tu bookmark'
                : 'Guarda una nueva página en tu colección'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 mt-4">
            {/* URL */}
            <div className="space-y-2">
              <Label htmlFor="url" className="flex items-center gap-2">
                <Link2 className="w-4 h-4" />
                URL
              </Label>
              <div className="flex gap-2">
                <Input
                  id="url"
                  placeholder="https://ejemplo.com"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  onBlur={handleUrlBlur}
                  className="flex-1"
                  required
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={handleFetchMetadata}
                  disabled={!url || isFetchingMetadata}
                >
                  {isFetchingMetadata ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>

            {/* Title */}
            <div className="space-y-2">
              <Label htmlFor="title">Título</Label>
              <Input
                id="title"
                placeholder="Título de la página"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description">Descripción</Label>
              <Textarea
                id="description"
                placeholder="Breve descripción..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
              />
            </div>

            {/* Collection */}
            <div className="space-y-2">
              <Label htmlFor="collection" className="flex items-center gap-2">
                <FolderOpen className="w-4 h-4" />
                Colección
              </Label>
              <Select 
                value={collectionId || "none"} 
                onValueChange={(v) => setCollectionId(v === "none" ? "" : v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Sin colección" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  <SelectItem value="none">
                    <span className="text-gray-500">Sin colección</span>
                  </SelectItem>
                  {flattenedCollections.map((collection) => (
                    <SelectItem key={collection.id} value={collection.id}>
                      <div className="flex items-center gap-2">
                        <span 
                          className="flex items-center"
                          style={{ 
                            paddingLeft: `${collection.depth * 16}px`,
                          }}
                        >
                          {collection.depth > 0 && (
                            <ChevronRight className="w-3 h-3 text-gray-400 mr-1" />
                          )}
                          <Folder 
                            className="w-3.5 h-3.5 mr-1.5" 
                            style={{ color: collection.color || '#8b5cf6' }} 
                          />
                        </span>
                        <span>{collection.name}</span>
                        {collection.depth > 0 && (
                          <span className="text-[10px] text-gray-400 truncate max-w-[120px]">
                            ({collection.path.split(' / ').slice(0, -1).join(' → ')})
                          </span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Tags */}
            <div className="space-y-2">
              <Label htmlFor="tags" className="flex items-center gap-2">
                <Tag className="w-4 h-4" />
                Etiquetas
              </Label>
              <div className="flex flex-wrap gap-2 mb-2">
                <AnimatePresence>
                  {tags.map((tag) => (
                    <motion.div
                      key={tag}
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.8 }}
                    >
                      <Badge variant="secondary" className="gap-1">
                        {tag}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(tag)}
                          className="ml-1 hover:text-red-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </Badge>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
              <Input
                id="tags"
                placeholder="Escribe y presiona Enter..."
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
              />
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <Label htmlFor="notes" className="flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Notas personales
              </Label>
              <Textarea
                id="notes"
                placeholder="Tus notas privadas..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
              />
            </div>

            {/* Quick Options */}
            <div className="flex items-center gap-6 py-2">
              <div className="flex items-center gap-2">
                <Switch
                  id="favorite"
                  checked={isFavorite}
                  onCheckedChange={setIsFavorite}
                />
                <Label htmlFor="favorite" className="flex items-center gap-1 cursor-pointer">
                  <Star className="w-4 h-4" />
                  Favorito
                </Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  id="readLater"
                  checked={readLater}
                  onCheckedChange={setReadLater}
                />
                <Label htmlFor="readLater" className="flex items-center gap-1 cursor-pointer">
                  <Clock className="w-4 h-4" />
                  Leer después
                </Label>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={isLoading || !url}
                className="bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-700 hover:to-cyan-700 text-white"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : null}
                {editBookmark ? 'Guardar cambios' : 'Añadir bookmark'}
              </Button>
            </DialogFooter>
          </form>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
}
