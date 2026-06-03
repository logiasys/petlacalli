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
import {
  ExternalLink,
  Star,
  Bookmark,
  Folder,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Layers,
  Tag,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import type { Collection, Resource as ResourceType } from '@/types';
import { resourceKindLabel } from '@/modules/resources/domain';

interface BoardViewProps {
  bookmarks: ResourceType[];
  collections: Collection[];
  onEditBookmark?: (bookmark: ResourceType) => void;
  onDeleteBookmark?: (id: string) => void;
  onToggleFavorite?: (id: string, isFavorite: boolean) => void;
}

// ─── Custom Node: Bookmark ──────────────────────────────────────────────────
function BookmarkNode({ data }: { data: { bookmark: ResourceType; onEdit?: (b: ResourceType) => void; onDelete?: (id: string) => void; onToggleFavorite?: (id: string, isFavorite: boolean) => void } }) {
  const { bookmark, onEdit, onDelete, onToggleFavorite } = data;
  const [imageError, setImageError] = useState(false);
  const domain = useMemo(() => {
    try { return new URL(bookmark.url).hostname.replace('www.', ''); } catch { return bookmark.url; }
  }, [bookmark.url]);

  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <div
          className="group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-950/96 shadow-[0_24px_70px_rgba(0,0,0,0.35)] transition-all duration-300 hover:border-cyan-400/30 cursor-grab active:cursor-grabbing"
          style={{ width: 260 }}
        >
          <Handle type="target" position={Position.Top} className="h-2! w-2! bg-cyan-400!" />
          <div className="relative h-24 overflow-hidden bg-slate-900">
            {bookmark.image && !imageError ? (
              <img src={bookmark.image} alt="" className="w-full h-full object-cover" onError={() => setImageError(true)} />
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                  <Bookmark className="w-4 h-4 text-violet-400" />
                </div>
              </div>
            )}
            {bookmark.isFavorite && (
              <div className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-yellow-400/90">
                <Star className="h-2.5 w-2.5 fill-current text-yellow-900" />
              </div>
            )}
          </div>
          <div className="space-y-2 p-3.5">
            <div className="flex items-center gap-1.5">
              {bookmark.favicon ? (
                <img src={bookmark.favicon} alt="" className="w-3 h-3 rounded" />
              ) : (
                <div className="h-3 w-3 rounded bg-violet-400/60" />
              )}
              <span className="truncate text-[10px] uppercase tracking-[0.14em] text-slate-400">{domain}</span>
              {bookmark.resourceType && bookmark.resourceType !== 'link' && (
                <Badge variant="secondary" className="ml-auto h-5 border-white/10 bg-cyan-500/15 px-2 text-[9px] text-cyan-200">
                  {resourceKindLabel(bookmark.resourceType)}
                </Badge>
              )}
            </div>
            <h3 className="line-clamp-2 text-sm font-semibold leading-tight text-white">{bookmark.title || bookmark.url}</h3>
            {bookmark.description ? (
              <p className="line-clamp-3 text-xs leading-5 text-slate-300">{bookmark.description}</p>
            ) : null}
            {bookmark.tags && bookmark.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {bookmark.tags.slice(0, 2).map((tag) => (
                  <Badge key={tag.id} variant="secondary" className="border-white/10 bg-violet-500/15 px-2 py-0.5 text-[9px] text-violet-200">
                    {tag.name}
                  </Badge>
                ))}
              </div>
            )}
            <div className="flex items-center gap-1 border-t border-white/10 pt-2">
              <Button size="sm" variant="ghost" className="h-7 px-2 text-[10px] text-slate-400 hover:bg-white/10 hover:text-white" onClick={(e) => { e.stopPropagation(); window.open(bookmark.url, '_blank'); }}>
                <ExternalLink className="mr-1 h-3 w-3" /> Abrir
              </Button>
              <Button size="sm" variant="ghost" className="ml-auto h-7 w-7 p-0 text-slate-400 hover:bg-white/10 hover:text-yellow-400" onClick={(e) => { e.stopPropagation(); onToggleFavorite?.(bookmark.id, !bookmark.isFavorite); }}>
                <Star className={`h-3.5 w-3.5 ${bookmark.isFavorite ? 'fill-yellow-400 text-yellow-400' : ''}`} />
              </Button>
            </div>
          </div>
          <Handle type="source" position={Position.Bottom} className="h-2! w-2! bg-cyan-400!" />
        </div>
      </ContextMenuTrigger>
      <ContextMenuContent>
        <ContextMenuItem onClick={() => onEdit?.(bookmark)}>Editar</ContextMenuItem>
        <ContextMenuItem onClick={() => onToggleFavorite?.(bookmark.id, !bookmark.isFavorite)}>{bookmark.isFavorite ? 'Quitar favorito' : 'Marcar favorito'}</ContextMenuItem>
        <ContextMenuItem onClick={() => onDelete?.(bookmark.id)} className="text-red-500 focus:text-red-500">Eliminar</ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
}

// ─── Custom Node: Collection ─────────────────────────────────────────────────
function CollectionNode({ data }: { data: { collection: Collection; bookmarkCount: number; childCount: number; expanded: boolean; onToggle: (id: string) => void } }) {
  const { collection, bookmarkCount, childCount, expanded, onToggle } = data;
  return (
    <div
      className="overflow-hidden rounded-2xl border border-white/10 bg-slate-950/96 p-3 shadow-[0_24px_70px_rgba(0,0,0,0.35)]"
      style={{ borderColor: collection.color || '#8b5cf6', minWidth: 230, maxWidth: 300 }}
    >
      <Handle type="target" position={Position.Top} className="h-3! w-3!" style={{ background: collection.color || '#8b5cf6' }} />
      <div className="mb-2 flex items-center gap-2">
        {childCount > 0 ? (
          <button onClick={(e) => { e.stopPropagation(); onToggle(collection.id); }} className="p-0.5 hover:bg-white/20 rounded transition-colors">
            {expanded ? <ChevronDown className="w-3.5 h-3.5 text-gray-400" /> : <ChevronRight className="w-3.5 h-3.5 text-gray-400" />}
          </button>
        ) : (
          <span className="w-4" />
        )}
        {expanded ? (
          <FolderOpen className="w-4 h-4 shrink-0" style={{ color: collection.color || '#8b5cf6' }} />
        ) : (
          <Folder className="w-4 h-4 shrink-0" style={{ color: collection.color || '#8b5cf6' }} />
        )}
        <h3 className="truncate text-sm font-semibold text-white">{collection.name}</h3>
      </div>
      {collection.description && (
        <p className="mb-2 line-clamp-2 pl-6 text-[11px] leading-5 text-slate-400">{collection.description}</p>
      )}
      <div className="flex items-center gap-2 pl-6">
        <Badge variant="secondary" className="border-white/10 bg-white/10 text-[10px] text-gray-200">{bookmarkCount} recursos</Badge>
        {childCount > 0 && (
          <Badge variant="secondary" className="border-white/10 bg-white/10 text-[10px] text-gray-200">{childCount} sub</Badge>
        )}
      </div>
      <Handle type="source" position={Position.Bottom} className="h-3! w-3!" style={{ background: collection.color || '#8b5cf6' }} />
    </div>
  );
}

const nodeTypes: NodeTypes = {
  bookmark: BookmarkNode,
  collection: CollectionNode,
};

// ─── Tree layout helpers ─────────────────────────────────────────────────────
function computeTreeLayout(
  collections: Collection[],
  bookmarks: ResourceType[],
  expandedCollections: Set<string>,
  showBookmarks: boolean,
): { nodes: Node[]; edges: Edge[] } {
  const CW = 240;
  const CH = 112;
  const BW = 260;
  const BH = 220;
  const HGAP = 36;
  const VGAP = 72;
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  const collectionIds = new Set(collections.map((collection) => collection.id));
  const rootCollections = collections.filter(c => !c.parentId || !collectionIds.has(c.parentId));
  const getChildren = (pid: string) => collections.filter(c => c.parentId === pid);
  const getBks = (cid: string) => bookmarks.filter(b => b.collectionId === cid);
  const uncategorized = bookmarks.filter(b => !b.collectionId);

  const countBookmarksInTree = (collectionId: string): number => {
    const directBookmarks = getBks(collectionId).length;
    const childBookmarks = getChildren(collectionId).reduce((sum, child) => sum + countBookmarksInTree(child.id), 0);
    return directBookmarks + childBookmarks;
  };

  function subtreeW(col: Collection): number {
    const children = getChildren(col.id);
    const exp = expandedCollections.has(col.id);
    const bks = showBookmarks && exp ? getBks(col.id) : [];
    if (!exp || (children.length === 0 && bks.length === 0)) return CW;
    let cw = 0;
    if (children.length > 0) cw = children.reduce((s, c) => s + subtreeW(c) + HGAP, -HGAP);
    const bCols = Math.min(bks.length, 3);
    const bw = bCols > 0 ? bCols * (BW + 10) - 10 : 0;
    return Math.max(CW, cw, bw);
  }

  function placeCol(col: Collection, sx: number, sy: number, depth: number) {
    const sw = subtreeW(col);
    const cx = sx + sw / 2 - CW / 2;
    const children = getChildren(col.id);
    const exp = expandedCollections.has(col.id);
    const bks = showBookmarks && exp ? getBks(col.id) : [];
    const nid = 'collection-' + col.id;

    nodes.push({ id: nid, type: 'collection', position: { x: cx, y: sy }, data: { collection: col, bookmarkCount: countBookmarksInTree(col.id), childCount: children.length, depth, expanded: exp, onToggle: () => {} } });

    if (!exp) return;
    let cy = sy + CH + VGAP;

    if (children.length > 0) {
      let ix = sx;
      for (const ch of children) {
        const cw = subtreeW(ch);
        placeCol(ch, ix, cy, depth + 1);
        edges.push({ id: 'e-' + nid + '-collection-' + ch.id, source: nid, target: 'collection-' + ch.id, style: { stroke: col.color || '#8b5cf6', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: col.color || '#8b5cf6' } });
        ix += cw + HGAP;
      }
      if (bks.length > 0) cy += CH + VGAP;
    }

    if (bks.length > 0) {
      const bCols = Math.min(bks.length, 3);
      const tw = bCols * (BW + 10) - 10;
      const bsx = sx + (sw - tw) / 2;
      bks.forEach((bk, i) => {
        const c = i % bCols;
        const r = Math.floor(i / bCols);
        nodes.push({ id: bk.id, type: 'bookmark', position: { x: bsx + c * (BW + 10), y: cy + r * (BH + 10) }, data: { bookmark: bk } });
        edges.push({ id: 'e-' + nid + '-' + bk.id, source: nid, target: bk.id, animated: true, style: { stroke: '#8b5cf620', strokeWidth: 1 } });
      });
    }
  }

  let gx = 0;
  for (const root of rootCollections) {
    const w = subtreeW(root);
    placeCol(root, gx, 0, 0);
    gx += w + HGAP * 2;
  }

  if (showBookmarks && uncategorized.length > 0) {
    const maxY = nodes.length > 0 ? Math.max(...nodes.map(n => n.position.y)) + BH + VGAP * 2 : 0;
    const uCols = Math.min(uncategorized.length, 4);
    uncategorized.forEach((bk, i) => {
      nodes.push({ id: bk.id, type: 'bookmark', position: { x: (i % uCols) * (BW + 10), y: maxY + Math.floor(i / uCols) * (BH + 10) }, data: { bookmark: bk } });
    });
  }

  return { nodes, edges };
}

// ─── Main Component ──────────────────────────────────────────────────────────
export function BoardView({ bookmarks, collections, onEditBookmark, onDeleteBookmark, onToggleFavorite }: BoardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showBookmarks, setShowBookmarks] = useState(true);
  const [expandedCollections, setExpandedCollections] = useState<Set<string>>(() => new Set(collections.filter(c => !c.parentId).map(c => c.id)));

  const toggleExpand = useCallback((id: string) => {
    setExpandedCollections(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }, []);

  const expandAll = useCallback(() => setExpandedCollections(new Set(collections.map(c => c.id))), [collections]);
  const collapseAll = useCallback(() => setExpandedCollections(new Set()), []);

  const filteredBookmarks = useMemo(() => {
    if (!searchQuery) return bookmarks;
    const q = searchQuery.toLowerCase();
    return bookmarks.filter(b => b.title?.toLowerCase().includes(q) || b.url.toLowerCase().includes(q) || b.description?.toLowerCase().includes(q));
  }, [bookmarks, searchQuery]);

  const { nodes: ln, edges: le } = useMemo(() => {
    const l = computeTreeLayout(collections, filteredBookmarks, expandedCollections, showBookmarks);
    l.nodes.forEach(n => {
      if (n.type === 'collection') n.data = { ...n.data, onToggle: toggleExpand };
      if (n.type === 'bookmark') n.data = { ...n.data, onEdit: onEditBookmark, onDelete: onDeleteBookmark, onToggleFavorite };
    });
    return l;
  }, [collections, filteredBookmarks, expandedCollections, showBookmarks, toggleExpand, onEditBookmark, onDeleteBookmark, onToggleFavorite]);

  const [nodes, setNodes, onNodesChange] = useNodesState(ln);
  const [edges, setEdges, onEdgesChange] = useEdgesState(le);
  const onConnect = useCallback((p: Connection) => setEdges(e => addEdge(p, e)), [setEdges]);

  React.useEffect(() => { setNodes(ln); setEdges(le); }, [ln, le, setNodes, setEdges]);

  const stats = useMemo(() => ({
    collections: collections.length,
    bookmarks: bookmarks.length,
    uncategorized: bookmarks.filter(b => !b.collectionId).length,
    tags: new Set(bookmarks.flatMap(b => b.tags?.map(t => t.name) || [])).size,
  }), [collections, bookmarks]);

  return (
    <div className="h-full w-full relative">
      <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect} nodeTypes={nodeTypes} fitView attributionPosition="bottom-left" className="bg-slate-950" minZoom={0.1} maxZoom={2}>
        <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#374151" />
        <Controls className="bg-slate-800! border-white/10! rounded-lg!" />
        <MiniMap className="bg-slate-800! border-white/10!" nodeColor={(node) => { if (node.type === 'collection') return node.data?.collection?.color || '#8b5cf6'; return '#06b6d4'; }} />

        <Panel position="top-left" className="flex flex-col gap-2">
          <div className="screen-panel w-72 space-y-3 p-3">
            <Input placeholder="Buscar recursos..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="h-9 border-white/10 bg-slate-950/70 text-sm text-white placeholder:text-slate-500" />
            <div className="flex items-center justify-between">
              <Label htmlFor="show-bk" className="text-xs text-gray-400">Mostrar recursos</Label>
              <Switch id="show-bk" checked={showBookmarks} onCheckedChange={setShowBookmarks} />
            </div>
            <div className="flex gap-1">
              <Button size="sm" variant="ghost" onClick={expandAll} className="h-7 px-2 text-[10px] text-slate-400 hover:bg-white/10 hover:text-white"><ChevronDown className="mr-1 h-3 w-3" /> Expandir</Button>
              <Button size="sm" variant="ghost" onClick={collapseAll} className="h-7 px-2 text-[10px] text-slate-400 hover:bg-white/10 hover:text-white"><ChevronRight className="mr-1 h-3 w-3" /> Colapsar</Button>
            </div>
          </div>
        </Panel>

        <Panel position="top-right">
          <div className="screen-panel space-y-1.5 p-3">
            <div className="flex items-center gap-2 text-xs text-gray-300"><Folder className="h-3.5 w-3.5 text-violet-400" /> {stats.collections} colecciones</div>
            <div className="flex items-center gap-2 text-xs text-gray-300"><Bookmark className="h-3.5 w-3.5 text-cyan-400" /> {stats.bookmarks} recursos</div>
            <div className="flex items-center gap-2 text-xs text-gray-300"><Layers className="h-3.5 w-3.5 text-amber-400" /> {stats.uncategorized} sin categoría</div>
            <div className="flex items-center gap-2 text-xs text-gray-300"><Tag className="h-3.5 w-3.5 text-emerald-400" /> {stats.tags} etiquetas</div>
          </div>
        </Panel>

        <Panel position="bottom-right">
          <div className="screen-panel space-y-0.5 p-2.5 text-[10px] text-gray-400">
            <p>• Click en ▸ para expandir/colapsar</p>
            <p>• Arrastra nodos para reorganizar</p>
            <p>• Scroll para zoom</p>
            <p>• Click derecho para opciones</p>
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
}
