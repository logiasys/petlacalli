'use client';

import * as React from 'react';
import { useCallback, useMemo, useState } from 'react';
import {
  ReactFlow,
  Node,
  Edge,
  Controls,
  Background,
  MiniMap,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  BackgroundVariant,
  Panel,
  NodeTypes,
  Handle,
  Position,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { motion } from 'framer-motion';
import {
  ExternalLink,
  Star,
  Bookmark,
  Folder,
  Plus,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import type { Bookmark, Collection } from '@/types';

interface BoardViewProps {
  bookmarks: Bookmark[];
  collections: Collection[];
  onEditBookmark?: (bookmark: Bookmark) => void;
  onDeleteBookmark?: (id: string) => void;
  onToggleFavorite?: (id: string, isFavorite: boolean) => void;
}

// Custom Bookmark Node
function BookmarkNode({ data }: { data: { bookmark: Bookmark; onEdit?: (b: Bookmark) => void; onDelete?: (id: string) => void; onToggleFavorite?: (id: string, isFavorite: boolean) => void } }) {
  const { bookmark, onEdit, onDelete, onToggleFavorite } = data;
  const [imageError, setImageError] = useState(false);

  const domain = useMemo(() => {
    try {
      return new URL(bookmark.url).hostname.replace('www.', '');
    } catch {
      return bookmark.url;
    }
  }, [bookmark.url]);

  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="group relative bg-slate-900/95 backdrop-blur-xl rounded-xl border border-white/10 shadow-2xl overflow-hidden cursor-grab active:cursor-grabbing hover:border-violet-500/50 transition-all duration-300"
          style={{ width: 260 }}
        >
          <Handle type="target" position={Position.Top} className="!bg-violet-500 !w-2 !h-2" />
          
          {/* Preview Image */}
          <div className="relative h-24 bg-gradient-to-br from-slate-800 to-slate-700 overflow-hidden">
            {bookmark.image && !imageError ? (
              <img
                src={bookmark.image}
                alt={bookmark.title || 'Bookmark'}
                className="w-full h-full object-cover"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-violet-500/30 to-cyan-500/30 flex items-center justify-center">
                  <Bookmark className="w-5 h-5 text-violet-400" />
                </div>
              </div>
            )}
            
            {/* Favorite Badge */}
            {bookmark.isFavorite && (
              <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-yellow-400/90 flex items-center justify-center">
                <Star className="w-3 h-3 text-yellow-900 fill-current" />
              </div>
            )}
          </div>

          {/* Content */}
          <div className="p-3 space-y-1.5">
            <div className="flex items-center gap-1.5">
              {bookmark.favicon ? (
                <img src={bookmark.favicon} alt="" className="w-3.5 h-3.5 rounded" />
              ) : (
                <div className="w-3.5 h-3.5 rounded bg-gradient-to-br from-violet-500/50 to-cyan-500/50" />
              )}
              <span className="text-[10px] text-gray-400 truncate">{domain}</span>
            </div>

            <h3 className="font-medium text-sm text-white line-clamp-2 leading-tight">
              {bookmark.title || bookmark.url}
            </h3>

            {bookmark.description && (
              <p className="text-[10px] text-gray-400 line-clamp-2">
                {bookmark.description}
              </p>
            )}

            {bookmark.tags && bookmark.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {bookmark.tags.slice(0, 2).map((tag) => (
                  <Badge
                    key={tag.id}
                    variant="secondary"
                    className="text-[9px] px-1 py-0 h-3.5 bg-violet-500/20 text-violet-300"
                  >
                    {tag.name}
                  </Badge>
                ))}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-1 pt-1 border-t border-white/5">
              <Button
                size="sm"
                variant="ghost"
                className="h-5 px-1.5 text-[10px] text-gray-400 hover:text-white hover:bg-white/10"
                onClick={(e) => {
                  e.stopPropagation();
                  window.open(bookmark.url, '_blank');
                }}
              >
                <ExternalLink className="w-2.5 h-2.5 mr-0.5" />
                Abrir
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-5 w-5 p-0 text-gray-400 hover:text-yellow-400 hover:bg-white/10"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite?.(bookmark.id, !bookmark.isFavorite);
                }}
              >
                <Star className={`w-3 h-3 ${bookmark.isFavorite ? 'fill-yellow-400 text-yellow-400' : ''}`} />
              </Button>
            </div>
          </div>

          <Handle type="source" position={Position.Bottom} className="!bg-cyan-500 !w-2 !h-2" />
        </motion.div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => onEdit?.(bookmark)}>
          Editar
        </ContextMenuItem>
        <ContextMenuItem onClick={() => onToggleFavorite?.(bookmark.id, !bookmark.isFavorite)}>
          {bookmark.isFavorite ? 'Quitar favorito' : 'Marcar favorito'}
        </ContextMenuItem>
        <ContextMenuItem 
          onClick={() => onDelete?.(bookmark.id)}
          className="text-red-500 focus:text-red-500"
        >
          Eliminar
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

// Collection Node
function CollectionNode({ data }: { data: { collection: Collection; bookmarkCount: number } }) {
  const { collection, bookmarkCount } = data;
  
  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="bg-slate-800/95 backdrop-blur-xl rounded-xl border border-white/10 shadow-2xl p-3 min-w-[180px]"
      style={{ borderColor: collection.color || undefined }}
    >
      <Handle type="target" position={Position.Top} className="!bg-violet-500 !w-2 !h-2" />
      
      <div className="flex items-center gap-2 mb-1.5">
        <Folder className="w-4 h-4" style={{ color: collection.color || '#8b5cf6' }} />
        <h3 className="font-semibold text-sm text-white">{collection.name}</h3>
      </div>
      
      {collection.description && (
        <p className="text-[10px] text-gray-400 mb-1.5">{collection.description}</p>
      )}
      
      <div className="flex items-center gap-2">
        <Badge variant="secondary" className="text-[10px] bg-white/10 text-gray-300">
          {bookmarkCount} bookmarks
        </Badge>
      </div>
      
      <Handle type="source" position={Position.Bottom} className="!bg-cyan-500 !w-2 !h-2" />
    </motion.div>
  );
}

const nodeTypes: NodeTypes = {
  bookmark: BookmarkNode,
  collection: CollectionNode,
};

export function BoardView({
  bookmarks,
  collections,
  onEditBookmark,
  onDeleteBookmark,
  onToggleFavorite,
}: BoardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCollection, setFilterCollection] = useState<string | null>(null);
  const [showCollections, setShowCollections] = useState(true);

  // Filter bookmarks
  const filteredBookmarks = useMemo(() => {
    let result = [...bookmarks];
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (b) =>
          b.title?.toLowerCase().includes(query) ||
          b.description?.toLowerCase().includes(query) ||
          b.url.toLowerCase().includes(query)
      );
    }
    
    if (filterCollection) {
      result = result.filter((b) => b.collectionId === filterCollection);
    }
    
    return result;
  }, [bookmarks, searchQuery, filterCollection]);

  // Generate nodes from bookmarks
  const initialNodes: Node[] = useMemo(() => {
    const nodes: Node[] = [];
    const cols = 4;
    
    // Add collection nodes if enabled
    if (showCollections) {
      collections.forEach((collection, index) => {
        const col = index % 3;
        const row = Math.floor(index / 3);
        nodes.push({
          id: `collection-${collection.id}`,
          type: 'collection',
          position: { x: col * 320, y: row * 180 },
          data: {
            collection,
            bookmarkCount: bookmarks.filter((b) => b.collectionId === collection.id).length,
          },
        });
      });
    }
    
    // Add bookmark nodes
    const startOffset = showCollections ? (Math.ceil(collections.length / 3) + 1) * 180 : 0;
    
    filteredBookmarks.forEach((bookmark, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      nodes.push({
        id: bookmark.id,
        type: 'bookmark',
        position: { x: col * 300 + 50, y: startOffset + row * 260 },
        data: {
          bookmark,
          onEdit: onEditBookmark,
          onDelete: onDeleteBookmark,
          onToggleFavorite,
        },
      });
    });
    
    return nodes;
  }, [filteredBookmarks, collections, showCollections, bookmarks, onEditBookmark, onDeleteBookmark, onToggleFavorite]);

  // Generate edges from collection to bookmarks
  const initialEdges: Edge[] = useMemo(() => {
    const edges: Edge[] = [];
    
    if (showCollections) {
      filteredBookmarks.forEach((bookmark) => {
        if (bookmark.collectionId) {
          edges.push({
            id: `edge-${bookmark.id}`,
            source: `collection-${bookmark.collectionId}`,
            target: bookmark.id,
            animated: true,
            style: { stroke: '#8b5cf6', strokeWidth: 1 },
            markerEnd: { type: MarkerType.ArrowClosed, color: '#8b5cf6' },
          });
        }
      });
    }
    
    return edges;
  }, [filteredBookmarks, showCollections]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  // Update nodes when bookmarks change
  React.useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  return (
    <div className="h-full w-full relative">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={nodeTypes}
        fitView
        attributionPosition="bottom-left"
        className="bg-slate-950"
      >
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#374151" />
        <Controls className="!bg-slate-800 !border-white/10 !rounded-lg" />
        <MiniMap
          className="!bg-slate-800 !border-white/10"
          nodeColor={(node) => {
            if (node.type === 'collection') return '#8b5cf6';
            return '#06b6d4';
          }}
        />
        
        {/* Top Panel */}
        <Panel position="top-left" className="flex items-center gap-2">
          <div className="bg-slate-800/90 backdrop-blur-xl rounded-lg border border-white/10 p-2 flex items-center gap-2">
            <Input
              placeholder="Buscar en el board..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-48 h-8 bg-white/5 border-white/10 text-white text-sm"
            />
            <select
              value={filterCollection || ''}
              onChange={(e) => setFilterCollection(e.target.value || null)}
              className="h-8 px-2 rounded-md bg-white/5 border border-white/10 text-white text-sm"
            >
              <option value="">Todas las colecciones</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
        </Panel>

        <Panel position="top-right" className="flex items-center gap-2">
          <Button
            size="sm"
            variant={showCollections ? 'default' : 'ghost'}
            onClick={() => setShowCollections(!showCollections)}
            className="bg-slate-800/90 border-white/10"
          >
            <Folder className="w-4 h-4 mr-1" />
            Colecciones
          </Button>
          <div className="bg-slate-800/90 backdrop-blur-xl rounded-lg border border-white/10 px-3 py-1.5 text-sm text-gray-300">
            {filteredBookmarks.length} nodos
          </div>
        </Panel>

        {/* Help Panel */}
        <Panel position="bottom-right">
          <div className="bg-slate-800/90 backdrop-blur-xl rounded-lg border border-white/10 p-3 text-xs text-gray-400 space-y-1">
            <p>• Arrastra los nodos para organizar</p>
            <p>• Conecta nodos arrastrando desde los puntos</p>
            <p>• Click derecho para más opciones</p>
            <p>• Scroll para zoom, click + arrastrar para mover</p>
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
}
