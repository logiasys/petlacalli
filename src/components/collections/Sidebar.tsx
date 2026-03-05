'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  FolderPlus,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  Star,
  Clock,
  Archive,
  Tag,
  Hash,
  Plus,
  MoreHorizontal,
  Edit2,
  Trash2,
  FolderTree,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { Collection, Tag as TagType } from '@/types';

interface SidebarProps {
  collections: Collection[];
  tags: TagType[];
  selectedCollectionId: string | null;
  selectedView: 'all' | 'favorites' | 'readLater' | 'archived' | 'tag';
  selectedTagId: string | null;
  onSelectCollection: (id: string | null) => void;
  onSelectView: (view: 'all' | 'favorites' | 'readLater' | 'archived' | 'tag', tagId?: string) => void;
  onAddCollection: (name: string, parentId?: string) => void;
  onEditCollection: (id: string, name: string) => void;
  onDeleteCollection: (id: string) => void;
  bookmarkCounts: {
    all: number;
    favorites: number;
    readLater: number;
    archived: number;
  };
}

export function Sidebar({
  collections,
  tags,
  selectedCollectionId,
  selectedView,
  selectedTagId,
  onSelectCollection,
  onSelectView,
  onAddCollection,
  onEditCollection,
  onDeleteCollection,
  bookmarkCounts,
}: SidebarProps) {
  const [expandedCollections, setExpandedCollections] = React.useState<Set<string>>(new Set());
  const [isAddCollectionOpen, setIsAddCollectionOpen] = React.useState(false);
  const [newCollectionName, setNewCollectionName] = React.useState('');
  const [newCollectionParentId, setNewCollectionParentId] = React.useState<string>('');
  const [editCollectionId, setEditCollectionId] = React.useState<string | null>(null);
  const [editCollectionName, setEditCollectionName] = React.useState('');

  const toggleCollection = (id: string) => {
    const newExpanded = new Set(expandedCollections);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedCollections(newExpanded);
  };

  const handleAddCollection = () => {
    if (newCollectionName.trim()) {
      onAddCollection(newCollectionName.trim(), newCollectionParentId || undefined);
      setNewCollectionName('');
      setNewCollectionParentId('');
      setIsAddCollectionOpen(false);
    }
  };

  const handleEditCollection = () => {
    if (editCollectionId && editCollectionName.trim()) {
      onEditCollection(editCollectionId, editCollectionName.trim());
      setEditCollectionId(null);
      setEditCollectionName('');
    }
  };

  // Get root collections (no parent)
  const rootCollections = collections.filter((c) => !c.parentId);
  // Get child collections for a parent
  const getChildCollections = (parentId: string) =>
    collections.filter((c) => c.parentId === parentId);

  // Get collection path (for breadcrumbs)
  const getCollectionPath = (collectionId: string): Collection[] => {
    const path: Collection[] = [];
    let current = collections.find((c) => c.id === collectionId);
    while (current) {
      path.unshift(current);
      current = current.parentId ? collections.find((c) => c.id === current!.parentId) : undefined;
    }
    return path;
  };

  // Get all descendant IDs for a collection (for preventing circular references)
  const getDescendantIds = (collectionId: string): Set<string> => {
    const descendants = new Set<string>();
    const addChildren = (parentId: string) => {
      const children = getChildCollections(parentId);
      children.forEach((child) => {
        descendants.add(child.id);
        addChildren(child.id);
      });
    };
    addChildren(collectionId);
    return descendants;
  };

  // Get available parent collections (excluding self and descendants)
  const getAvailableParents = (excludeId?: string): Collection[] => {
    if (!excludeId) return collections;
    const excludeIds = getDescendantIds(excludeId);
    excludeIds.add(excludeId);
    return collections.filter((c) => !excludeIds.has(c.id));
  };

  // Format collection name with depth indicator
  const formatCollectionOption = (collection: Collection, depth: number = 0): string => {
    const prefix = '　'.repeat(depth); // Full-width space for indentation
    return `${prefix}${depth > 0 ? '└ ' : ''}${collection.name}`;
  };

  // Render collection options for Select (flattened tree)
  const renderCollectionOptions = (parentId: string | null = null, depth = 0, excludeId?: string): React.ReactNode => {
    const children = collections.filter((c) => c.parentId === parentId && c.id !== excludeId);
    return children.map((collection) => (
      <React.Fragment key={collection.id}>
        <SelectItem value={collection.id}>
          <span className="flex items-center gap-2">
            {depth > 0 && <span className="text-gray-500">{'─'.repeat(depth)}</span>}
            <Folder className="w-3 h-3" style={{ color: collection.color || '#8b5cf6' }} />
            {collection.name}
          </span>
        </SelectItem>
        {renderCollectionOptions(collection.id, depth + 1, excludeId)}
      </React.Fragment>
    ));
  };

  const renderCollection = (collection: Collection, depth = 0) => {
    const children = getChildCollections(collection.id);
    const hasChildren = children.length > 0;
    const isExpanded = expandedCollections.has(collection.id);
    const isSelected = selectedCollectionId === collection.id && selectedView === 'all';

    return (
      <div key={collection.id}>
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className={`group flex items-center gap-1 py-2 px-3 rounded-lg cursor-pointer transition-all duration-200 ${
            isSelected
              ? 'bg-violet-500/30 text-white'
              : 'text-gray-300 hover:bg-white/10 hover:text-white'
          }`}
          style={{ paddingLeft: `${depth * 16 + 12}px` }}
          onClick={() => onSelectCollection(collection.id)}
        >
          {hasChildren ? (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleCollection(collection.id);
              }}
              className="p-0.5 hover:bg-white/20 rounded"
            >
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>
          ) : (
            <span className="w-4" />
          )}

          {isSelected ? (
            <FolderOpen
              className="w-4 h-4 flex-shrink-0"
              style={{ color: collection.color || '#8b5cf6' }}
            />
          ) : (
            <Folder
              className="w-4 h-4 flex-shrink-0"
              style={{ color: collection.color || '#8b5cf6' }}
            />
          )}
          <span className="flex-1 text-sm truncate">{collection.name}</span>

          {collection.bookmarkCount !== undefined && collection.bookmarkCount > 0 && (
            <Badge 
              variant="secondary" 
              className="text-[10px] px-1.5 py-0 h-4 bg-white/10 text-gray-300 border-0"
            >
              {collection.bookmarkCount}
            </Badge>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                onClick={(e) => e.stopPropagation()}
                className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white/20 rounded transition-opacity"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                onClick={() => {
                  setNewCollectionParentId(collection.id);
                  setIsAddCollectionOpen(true);
                }}
              >
                <FolderPlus className="w-4 h-4 mr-2" />
                Añadir subcarpeta
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setEditCollectionId(collection.id);
                  setEditCollectionName(collection.name);
                }}
              >
                <Edit2 className="w-4 h-4 mr-2" />
                Renombrar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() => onDeleteCollection(collection.id)}
                className="text-red-600 focus:text-red-600"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </motion.div>

        <AnimatePresence>
          {isExpanded && hasChildren && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {children.map((child) => renderCollection(child, depth + 1))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-slate-900 border-r border-white/10">
      {/* Header */}
      <div className="p-4 border-b border-white/10">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-xs text-gray-400 uppercase tracking-wider">
            Navegación
          </h2>
          <Button
            variant="ghost"
            size="sm"
            className="h-7 w-7 p-0 text-gray-400 hover:text-white hover:bg-white/10"
            onClick={() => {
              setNewCollectionParentId('');
              setIsAddCollectionOpen(true);
            }}
          >
            <FolderPlus className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {/* Quick Views */}
          <div className="space-y-0.5 mb-4">
            <motion.div
              onClick={() => onSelectView('all')}
              className={`flex items-center gap-2 py-2 px-3 rounded-lg cursor-pointer transition-all ${
                selectedView === 'all' && !selectedCollectionId
                  ? 'bg-violet-500/30 text-white'
                  : 'text-gray-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Hash className="w-4 h-4 text-violet-400" />
              <span className="text-sm font-medium">Todos</span>
              <Badge variant="secondary" className="ml-auto text-[10px] bg-white/10 text-gray-300 border-0">
                {bookmarkCounts.all}
              </Badge>
            </motion.div>

            <motion.div
              onClick={() => onSelectView('favorites')}
              className={`flex items-center gap-2 py-2 px-3 rounded-lg cursor-pointer transition-all ${
                selectedView === 'favorites'
                  ? 'bg-yellow-500/30 text-white'
                  : 'text-gray-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Star className="w-4 h-4 text-yellow-400" />
              <span className="text-sm font-medium">Favoritos</span>
              <Badge variant="secondary" className="ml-auto text-[10px] bg-white/10 text-gray-300 border-0">
                {bookmarkCounts.favorites}
              </Badge>
            </motion.div>

            <motion.div
              onClick={() => onSelectView('readLater')}
              className={`flex items-center gap-2 py-2 px-3 rounded-lg cursor-pointer transition-all ${
                selectedView === 'readLater'
                  ? 'bg-blue-500/30 text-white'
                  : 'text-gray-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Clock className="w-4 h-4 text-blue-400" />
              <span className="text-sm font-medium">Leer después</span>
              <Badge variant="secondary" className="ml-auto text-[10px] bg-white/10 text-gray-300 border-0">
                {bookmarkCounts.readLater}
              </Badge>
            </motion.div>

            <motion.div
              onClick={() => onSelectView('archived')}
              className={`flex items-center gap-2 py-2 px-3 rounded-lg cursor-pointer transition-all ${
                selectedView === 'archived'
                  ? 'bg-gray-500/30 text-white'
                  : 'text-gray-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Archive className="w-4 h-4 text-gray-400" />
              <span className="text-sm font-medium">Archivados</span>
              <Badge variant="secondary" className="ml-auto text-[10px] bg-white/10 text-gray-300 border-0">
                {bookmarkCounts.archived}
              </Badge>
            </motion.div>
          </div>

          {/* Collections */}
          <div className="mb-4">
            <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider px-3 py-2 flex items-center gap-2">
              <FolderTree className="w-3.5 h-3.5" />
              Colecciones
            </h3>
            <div className="space-y-0.5">
              {rootCollections.map((collection) => renderCollection(collection))}
            </div>
            {rootCollections.length === 0 && (
              <p className="text-xs text-gray-500 text-center py-4">
                No hay colecciones. Crea una para organizar tus bookmarks.
              </p>
            )}
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider px-3 py-2">
                Etiquetas
              </h3>
              <div className="flex flex-wrap gap-1 px-2">
                {tags.slice(0, 15).map((tag) => (
                  <motion.button
                    key={tag.id}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => onSelectView('tag', tag.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs transition-all ${
                      selectedTagId === tag.id
                        ? 'bg-violet-500 text-white'
                        : 'bg-white/10 text-gray-300 hover:bg-white/20'
                    }`}
                  >
                    <Tag className="w-3 h-3" />
                    {tag.name}
                  </motion.button>
                ))}
                {tags.length > 15 && (
                  <span className="text-xs text-gray-500 px-2 py-1">
                    +{tags.length - 15} más
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Add Collection Dialog */}
      <Dialog open={isAddCollectionOpen} onOpenChange={(open) => {
        setIsAddCollectionOpen(open);
        if (!open) {
          setNewCollectionName('');
          setNewCollectionParentId('');
        }
      }}>
        <DialogContent className="sm:max-w-[400px] bg-slate-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderPlus className="w-5 h-5 text-violet-400" />
              Nueva Colección
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              Crea una nueva colección para organizar tus bookmarks
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="collectionName" className="text-gray-300">Nombre</Label>
              <Input
                id="collectionName"
                placeholder="Nombre de la colección"
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAddCollection()}
                className="bg-white/10 border-white/10 text-white placeholder:text-gray-500"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="parentCollection" className="text-gray-300">
                Carpeta padre (opcional)
              </Label>
              <Select
                value={newCollectionParentId || "none"}
                onValueChange={(v) => setNewCollectionParentId(v === "none" ? "" : v)}
              >
                <SelectTrigger className="bg-white/10 border-white/10 text-white">
                  <SelectValue placeholder="Sin carpeta padre (nivel raíz)" />
                </SelectTrigger>
                <SelectContent className="bg-slate-800 border-white/10">
                  <SelectItem value="none">
                    <span className="text-gray-400">Raíz (sin padre)</span>
                  </SelectItem>
                  {collections.map((collection) => (
                    <SelectItem key={collection.id} value={collection.id}>
                      <span className="flex items-center gap-2">
                        <Folder className="w-3 h-3" style={{ color: collection.color || '#8b5cf6' }} />
                        {collection.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {newCollectionParentId && (
                <p className="text-xs text-gray-500 flex items-center gap-1">
                  <Folder className="w-3 h-3" />
                  Se creará dentro de: {collections.find(c => c.id === newCollectionParentId)?.name}
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="ghost" 
              onClick={() => {
                setIsAddCollectionOpen(false);
                setNewCollectionName('');
                setNewCollectionParentId('');
              }}
              className="text-gray-300 hover:text-white"
            >
              Cancelar
            </Button>
            <Button 
              onClick={handleAddCollection}
              disabled={!newCollectionName.trim()}
              className="bg-violet-600 hover:bg-violet-700"
            >
              <Plus className="w-4 h-4 mr-1" />
              Crear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Collection Dialog */}
      <Dialog open={!!editCollectionId} onOpenChange={() => setEditCollectionId(null)}>
        <DialogContent className="sm:max-w-[400px] bg-slate-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Renombrar Colección</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="Nombre de la colección"
              value={editCollectionName}
              onChange={(e) => setEditCollectionName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleEditCollection()}
              className="bg-white/10 border-white/10 text-white placeholder:text-gray-500"
            />
          </div>
          <DialogFooter>
            <Button 
              variant="ghost" 
              onClick={() => setEditCollectionId(null)}
              className="text-gray-300 hover:text-white"
            >
              Cancelar
            </Button>
            <Button 
              onClick={handleEditCollection}
              className="bg-violet-600 hover:bg-violet-700"
            >
              Guardar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
