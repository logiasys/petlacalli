'use client';

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDroppable } from '@dnd-kit/core';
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
  PanelsTopLeft,
  Zap,
  BookmarkPlus,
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
import type { Collection, Tag as TagType, Space as SpaceType } from '@/types';

function CollectionDropTarget({ id, children }: { id: string; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: `collection-drop-${id}` });
  return (
    <div ref={setNodeRef} className={`transition-colors duration-150 rounded-lg ${isOver ? 'bg-violet-500/20 ring-1 ring-violet-500/50' : ''}`}>
      {children}
    </div>
  );
}

interface SidebarProps {
  collections: Collection[];
  spaces: SpaceType[];
  tags: TagType[];
  selectedCollectionId: string | null;
  selectedView: 'all' | 'favorites' | 'readLater' | 'archived' | 'tag' | 'space';
  selectedTagId: string | null;
  selectedSpaceId: string | null;
  onSelectCollection: (id: string | null) => void;
  onSelectView: (view: 'all' | 'favorites' | 'readLater' | 'archived' | 'tag' | 'space', tagId?: string) => void;
  onSelectSpace: (id: string | null) => void;
  onAddCollection: (name: string, parentId?: string, color?: string) => void;
  onEditCollection: (id: string, name: string, color?: string) => void;
  onDeleteCollection: (id: string) => void;
  onAddSpace: (name: string) => Promise<boolean>;
  onEditSpace: (id: string, name: string) => Promise<boolean>;
  onDeleteSpace: (id: string) => void;
  bookmarkCounts: {
    all: number;
    favorites: number;
    readLater: number;
    archived: number;
  };
}

export function Sidebar({
  collections,
  spaces,
  tags,
  selectedCollectionId,
  selectedView,
  selectedTagId,
  selectedSpaceId,
  onSelectCollection,
  onSelectView,
  onSelectSpace,
  onAddCollection,
  onEditCollection,
  onDeleteCollection,
  onAddSpace,
  onEditSpace,
  onDeleteSpace,
  bookmarkCounts,
}: SidebarProps) {
  const [expandedCollections, setExpandedCollections] = React.useState<Set<string>>(new Set());
  const [isAddCollectionOpen, setIsAddCollectionOpen] = React.useState(false);
  const [newCollectionName, setNewCollectionName] = React.useState('');
  const [newCollectionParentId, setNewCollectionParentId] = React.useState<string>('');
  const [editCollectionId, setEditCollectionId] = React.useState<string | null>(null);
  const [editCollectionName, setEditCollectionName] = React.useState('');
  const [newCollectionColor, setNewCollectionColor] = React.useState('#8b5cf6');
  const [editCollectionColor, setEditCollectionColor] = React.useState('#8b5cf6');
  const [isAddSpaceOpen, setIsAddSpaceOpen] = React.useState(false);
  const [newSpaceName, setNewSpaceName] = React.useState('');
  const [editSpaceId, setEditSpaceId] = React.useState<string | null>(null);
  const [editSpaceName, setEditSpaceName] = React.useState('');
  const [isCreatingSpace, setIsCreatingSpace] = React.useState(false);
  const [isSavingSpaceEdit, setIsSavingSpaceEdit] = React.useState(false);
  const [tagsExpanded, setTagsExpanded] = React.useState(false);

  const COLLECTION_COLORS = [
    '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444',
    '#ec4899', '#6366f1', '#14b8a6', '#f97316', '#84cc16',
    '#a855f7', '#0ea5e9', '#22c55e', '#eab308', '#f43f5e',
  ];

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
      onAddCollection(newCollectionName.trim(), newCollectionParentId || undefined, newCollectionColor);
      setNewCollectionName('');
      setNewCollectionParentId('');
      setNewCollectionColor('#8b5cf6');
      setIsAddCollectionOpen(false);
    }
  };

  const handleEditCollection = () => {
    if (editCollectionId && editCollectionName.trim()) {
      onEditCollection(editCollectionId, editCollectionName.trim(), editCollectionColor);
      setEditCollectionId(null);
      setEditCollectionName('');
      setEditCollectionColor('#8b5cf6');
    }
  };

  const handleAddSpace = async () => {
    if (newSpaceName.trim()) {
      setIsCreatingSpace(true);
      try {
        const created = await onAddSpace(newSpaceName.trim());
        if (created) {
          setNewSpaceName('');
          setIsAddSpaceOpen(false);
        }
      } finally {
        setIsCreatingSpace(false);
      }
    }
  };

  const handleEditSpace = async () => {
    if (editSpaceId && editSpaceName.trim()) {
      setIsSavingSpaceEdit(true);
      try {
        const updated = await onEditSpace(editSpaceId, editSpaceName.trim());
        if (updated) {
          setEditSpaceId(null);
          setEditSpaceName('');
        }
      } finally {
        setIsSavingSpaceEdit(false);
      }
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
        <CollectionDropTarget id={collection.id}>
        <motion.div
          initial={{ opacity: 0, x: -10 }}
          animate={{ opacity: 1, x: 0 }}
          className={`group flex items-center gap-1 py-2 px-3 rounded-lg cursor-pointer transition-all duration-200 ${
            isSelected
              ? 'bg-violet-500/30 text-white'
              : 'text-gray-300 hover:bg-white/10 hover:text-white'
          }`}
          style={{ paddingLeft: `${depth * 16 + 12}px` }}
          onClick={() => {
            onSelectCollection(collection.id);
            if (hasChildren && !isExpanded) {
              toggleCollection(collection.id);
            }
          }}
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
              className="w-4 h-4 shrink-0"
              style={{ color: collection.color || '#8b5cf6' }}
            />
          ) : (
            <Folder
              className="w-4 h-4 shrink-0"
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
                  setEditCollectionColor(collection.color || '#8b5cf6');
                }}
              >
                <Edit2 className="w-4 h-4 mr-2" />
                Editar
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
        </CollectionDropTarget>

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
    <div className="h-full flex flex-col bg-slate-900 border-r border-white/10 min-h-0">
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

      <ScrollArea className="flex-1 min-h-0">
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

          {/* Context Spaces */}
          <div className="mb-4">
            <div className="flex items-center justify-between px-3 py-2">
              <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider flex items-center gap-2">
                <PanelsTopLeft className="w-3.5 h-3.5" />
                Espacios
              </h3>
              <button
                onClick={() => setIsAddSpaceOpen(true)}
                className="p-1 rounded hover:bg-white/10 text-gray-400 hover:text-white"
                title="Nuevo espacio"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-0.5">
              {spaces.map((space) => {
                const isSelected = selectedView === 'space' && selectedSpaceId === space.id;
                return (
                  <div
                    key={space.id}
                    onClick={() => onSelectSpace(space.id)}
                    className={`group flex items-center gap-2 py-2 px-3 rounded-lg cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-cyan-500/20 text-cyan-100'
                        : 'text-gray-300 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <PanelsTopLeft className="w-4 h-4 text-cyan-400" />
                    <span className="flex-1 text-sm truncate">{space.name}</span>
                    {typeof space.itemCount === 'number' && (
                      <Badge
                        variant="secondary"
                        className="text-[10px] px-1.5 py-0 h-4 bg-white/10 text-gray-300 border-0"
                      >
                        {space.itemCount}
                      </Badge>
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          onClick={(event) => event.stopPropagation()}
                          className="opacity-0 group-hover:opacity-100 p-1 hover:bg-white/20 rounded transition-opacity"
                        >
                          <MoreHorizontal className="w-3.5 h-3.5" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem
                          onClick={() => {
                            setEditSpaceId(space.id);
                            setEditSpaceName(space.name);
                          }}
                        >
                          <Edit2 className="w-4 h-4 mr-2" />
                          Renombrar
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          onClick={() => onDeleteSpace(space.id)}
                          className="text-red-600 focus:text-red-600"
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Eliminar
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                );
              })}
            </div>
            {spaces.length === 0 && (
              <p className="text-xs text-gray-500 px-3 py-2">
                Crea un espacio para agrupar recursos por contexto y ordenarlos en el pizarrón.
              </p>
            )}
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div>
              <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider px-3 py-2 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Tag className="w-3.5 h-3.5" />
                  Etiquetas
                </span>
                {tags.length > 0 && (
                  <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 bg-white/10 text-gray-400 border-0">
                    {tags.length}
                  </Badge>
                )}
              </h3>
              <div className="flex flex-wrap gap-1 px-2">
                {(tagsExpanded ? tags : tags.slice(0, 15)).map((tag) => (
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
              </div>
              {tags.length > 15 && (
                <button
                  onClick={() => setTagsExpanded(!tagsExpanded)}
                  className="w-full text-center text-xs text-violet-400 hover:text-violet-300 py-2 transition-colors"
                >
                  {tagsExpanded ? 'Ver menos' : `Ver todas (${tags.length})`}
                </button>
              )}
            </div>
          )}

          {/* Bookmarklet / Productividad */}
          <div className="mt-4 pt-3 border-t border-white/5 space-y-2">
            <div className="flex items-center gap-2 px-1">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Productividad</span>
            </div>
            <a
              href={`javascript:void(window.open('${typeof window !== 'undefined' ? window.location.origin : ''}/quick-add?url='+encodeURIComponent(location.href)+'&title='+encodeURIComponent(document.title),'bv','width=420,height=520'))`}
              className="flex items-center gap-2 py-2 px-3 rounded-lg text-gray-300 hover:bg-white/10 hover:text-white transition-all text-sm cursor-grab"
              onClick={(e) => e.preventDefault()}
              draggable
              title="Arrastra este botón a tu barra de marcadores"
            >
              <BookmarkPlus className="w-4 h-4 text-violet-400" />
              <span>Bookmarklet</span>
              <Badge variant="secondary" className="ml-auto text-[8px] bg-amber-500/20 text-amber-300 border-0">
                Arrastra
              </Badge>
            </a>
            <p className="text-[10px] text-gray-500 px-3">Arrastra &quot;Bookmarklet&quot; a tu barra de favoritos para guardar enlaces rápidamente.</p>
          </div>
        </div>
      </ScrollArea>

      {/* Add Collection Dialog */}
      <Dialog open={isAddCollectionOpen} onOpenChange={(open) => {
        setIsAddCollectionOpen(open);
        if (!open) {
          setNewCollectionName('');
          setNewCollectionParentId('');
          setNewCollectionColor('#8b5cf6');
        }
      }}>
        <DialogContent className="sm:max-w-100 bg-slate-900 border-white/10 text-white">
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
            <div className="space-y-2">
              <Label className="text-gray-300">Color</Label>
              <div className="flex flex-wrap gap-1.5">
                {COLLECTION_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setNewCollectionColor(c)}
                    className={`w-6 h-6 rounded-full transition-all ${newCollectionColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110' : 'hover:scale-110'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="ghost" 
              onClick={() => {
                setIsAddCollectionOpen(false);
                setNewCollectionName('');
                setNewCollectionParentId('');
                setNewCollectionColor('#8b5cf6');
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
        <DialogContent className="sm:max-w-100 bg-slate-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Editar Colección</DialogTitle>
          </DialogHeader>
          <div className="py-4 space-y-4">
            <div className="space-y-2">
              <Label className="text-gray-300">Nombre</Label>
              <Input
                placeholder="Nombre de la colección"
                value={editCollectionName}
                onChange={(e) => setEditCollectionName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleEditCollection()}
                className="bg-white/10 border-white/10 text-white placeholder:text-gray-500"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-gray-300">Color</Label>
              <div className="flex flex-wrap gap-1.5">
                {COLLECTION_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setEditCollectionColor(c)}
                    className={`w-6 h-6 rounded-full transition-all ${editCollectionColor === c ? 'ring-2 ring-white ring-offset-2 ring-offset-slate-900 scale-110' : 'hover:scale-110'}`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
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

      {/* Add Space Dialog */}
      <Dialog open={isAddSpaceOpen} onOpenChange={(open) => {
        if (isCreatingSpace) {
          return;
        }

        setIsAddSpaceOpen(open);
      }}>
        <DialogContent className="sm:max-w-100 bg-slate-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <PanelsTopLeft className="w-5 h-5 text-cyan-400" />
              Nuevo Espacio
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              Crea un espacio contextual para organizar recursos en modo pizarrón.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="Nombre del espacio"
              value={newSpaceName}
              onChange={(event) => setNewSpaceName(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && handleAddSpace()}
              className="bg-white/10 border-white/10 text-white placeholder:text-gray-500"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsAddSpaceOpen(false)} className="text-gray-300">
              Cancelar
            </Button>
            <Button
              onClick={() => void handleAddSpace()}
              disabled={!newSpaceName.trim() || isCreatingSpace}
              className="bg-cyan-600 hover:bg-cyan-700"
            >
              <Plus className="w-4 h-4 mr-1" />
              {isCreatingSpace ? 'Creando...' : 'Crear'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Space Dialog */}
      <Dialog open={!!editSpaceId} onOpenChange={() => setEditSpaceId(null)}>
        <DialogContent className="sm:max-w-100 bg-slate-900 border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Renombrar Espacio</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <Input
              placeholder="Nombre del espacio"
              value={editSpaceName}
              onChange={(event) => setEditSpaceName(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && handleEditSpace()}
              className="bg-white/10 border-white/10 text-white placeholder:text-gray-500"
            />
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setEditSpaceId(null)} className="text-gray-300">
              Cancelar
            </Button>
            <Button onClick={() => void handleEditSpace()} disabled={!editSpaceName.trim() || isSavingSpaceEdit} className="bg-cyan-600 hover:bg-cyan-700">
              {isSavingSpaceEdit ? 'Guardando...' : 'Guardar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
