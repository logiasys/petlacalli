'use client';

import * as React from 'react';
import {
  ReactFlow,
  Node,
  Edge,
  Panel,
  Background,
  Controls,
  MiniMap,
  BackgroundVariant,
  useNodesState,
  addEdge,
  Connection,
  MarkerType,
  Handle,
  Position,
  NodeTypes,
  NodeProps,
  NodeResizer,
  applyEdgeChanges,
  type EdgeChange,
} from 'reactflow';
import 'reactflow/dist/style.css';
import {
  ExternalLink,
  Plus,
  Search,
  StickyNote,
  Trash2,
  PenTool,
  Type,
  Maximize2,
  Minimize2,
  Link2,
  GitBranch,
  LayoutGrid,
  Boxes,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SketchPad } from './SketchPad';
import type { Resource, Space, SpaceGraph, SpaceGraphEdge, SpaceItem } from '@/types';
import { resourceKindLabel } from '@/modules/resources/domain';

interface SpaceCanvasViewProps {
  space: Space;
  items: SpaceItem[];
  bookmarks: Resource[];
  onImportBookmarks: (bookmarkIds: string[]) => Promise<void>;
  onAddNote: () => Promise<void>;
  onAddSketch?: () => Promise<void>;
  onAddText?: () => Promise<void>;
  onUpdateGraph: (graph: string) => Promise<void>;
  onUpdateItem: (id: string, data: Partial<SpaceItem>) => Promise<void>;
  onRemoveItem: (id: string) => Promise<void>;
}

type EdgeKind = 'relation' | 'hierarchy';

type SpaceCanvasEdgeData = {
  kind: EdgeKind;
  inherited?: boolean;
};

type SpaceCanvasNodeData = {
  item: SpaceItem;
  onRemoveItem: (id: string) => void;
  onUpdateItem: (id: string, value: Partial<SpaceItem>) => void;
};

type LayoutPosition = {
  x: number;
  y: number;
};

function getDomain(url: string): string {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function getItemLabel(item: SpaceItem): string {
  if (item.bookmark?.title) {
    return item.bookmark.title;
  }

  if (item.bookmark?.url) {
    return getDomain(item.bookmark.url);
  }

  if (item.kind === 'sketch') {
    return 'Lienzo';
  }

  if (item.kind === 'note') {
    return 'Nota';
  }

  if (item.kind === 'text') {
    return item.content?.trim() ? item.content.trim().split('\n')[0].slice(0, 60) : 'Texto';
  }

  if (item.content?.trim()) {
    return item.content.trim().split('\n')[0].slice(0, 60);
  }

  return 'Nodo';
}

function parseGraph(graph: string | null | undefined): SpaceGraph {
  if (!graph) {
    return { edges: [] };
  }

  try {
    const parsed = JSON.parse(graph) as Partial<SpaceGraph>;
    return {
      edges: Array.isArray(parsed.edges)
        ? parsed.edges.filter(
            (edge): edge is SpaceGraphEdge =>
              !!edge &&
              typeof edge.id === 'string' &&
              typeof edge.source === 'string' &&
              typeof edge.target === 'string'
          )
        : [],
    };
  } catch {
    return { edges: [] };
  }
}

function serializeGraph(edges: Edge<SpaceCanvasEdgeData>[]): string {
  return JSON.stringify({
    edges: edges.map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      kind: edge.data?.kind === 'hierarchy' ? 'hierarchy' : 'relation',
      label: typeof edge.label === 'string' ? edge.label : null,
    })),
  });
}

function normalizeStoredEdges(graphEdges: SpaceGraphEdge[]): Edge<SpaceCanvasEdgeData>[] {
  return graphEdges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.label || undefined,
    data: {
      kind: edge.kind === 'hierarchy' ? 'hierarchy' : 'relation',
    },
  }));
}

function edgePresentation(kind: EdgeKind, inherited = false) {
  if (kind === 'hierarchy') {
    return {
      animated: false,
      markerEnd: {
        type: MarkerType.ArrowClosed,
        color: inherited ? '#fbbf24' : '#f59e0b',
      },
      style: {
        stroke: inherited ? '#fcd34d' : '#f59e0b',
        strokeWidth: inherited ? 1.2 : 2,
        strokeDasharray: inherited ? '5 5' : '10 6',
        opacity: inherited ? 0.45 : 0.95,
      },
      labelStyle: {
        fill: '#f8fafc',
        fontSize: 11,
        fontWeight: 600,
      },
      labelBgStyle: {
        fill: inherited ? '#713f12' : '#92400e',
        opacity: 0.96,
      },
      labelBgPadding: [6, 3] as [number, number],
      labelBgBorderRadius: 6,
    };
  }

  return {
    animated: !inherited,
    markerEnd: {
      type: MarkerType.ArrowClosed,
      color: inherited ? '#7dd3fc' : '#38bdf8',
    },
    style: {
      stroke: inherited ? '#67e8f9' : '#38bdf8',
      strokeWidth: inherited ? 1.25 : 1.8,
      strokeDasharray: inherited ? '4 6' : undefined,
      opacity: inherited ? 0.4 : 0.9,
    },
    labelStyle: {
      fill: '#f8fafc',
      fontSize: 11,
      fontWeight: 600,
    },
    labelBgStyle: {
      fill: inherited ? '#164e63' : '#0f3f56',
      opacity: 0.96,
    },
    labelBgPadding: [6, 3] as [number, number],
    labelBgBorderRadius: 6,
  };
}

function buildInheritedEdges(
  items: SpaceItem[],
  storedEdges: Edge<SpaceCanvasEdgeData>[]
): Edge<SpaceCanvasEdgeData>[] {
  const hierarchyEdges = storedEdges.filter((edge) => edge.data?.kind === 'hierarchy');
  const relationEdges = storedEdges.filter((edge) => edge.data?.kind !== 'hierarchy');
  const explicitKeys = new Set(storedEdges.map((edge) => `${edge.source}->${edge.target}`));
  const parentsByChild = new Map<string, string[]>();

  for (const edge of hierarchyEdges) {
    const currentParents = parentsByChild.get(edge.target) || [];
    currentParents.push(edge.source);
    parentsByChild.set(edge.target, currentParents);
  }

  const findAncestors = (itemId: string, visited = new Set<string>()): string[] => {
    const directParents = parentsByChild.get(itemId) || [];
    const ancestors: string[] = [];

    for (const parentId of directParents) {
      if (visited.has(parentId)) {
        continue;
      }

      visited.add(parentId);
      ancestors.push(parentId, ...findAncestors(parentId, visited));
    }

    return ancestors;
  };

  const inherited = new Map<string, Edge<SpaceCanvasEdgeData>>();

  for (const item of items) {
    const ancestors = findAncestors(item.id);

    for (const ancestorId of ancestors) {
      for (const edge of relationEdges.filter((candidate) => candidate.source === ancestorId)) {
        if (edge.target === item.id) {
          continue;
        }

        const key = `${item.id}->${edge.target}`;
        if (explicitKeys.has(key) || inherited.has(key)) {
          continue;
        }

        inherited.set(key, {
          id: `inherited-${ancestorId}-${item.id}-${edge.target}`,
          source: item.id,
          target: edge.target,
          label: typeof edge.label === 'string' ? `${edge.label} heredada` : 'relación heredada',
          data: {
            kind: 'relation',
            inherited: true,
          },
        });
      }
    }
  }

  return Array.from(inherited.values());
}

function createAutoLayout(
  items: SpaceItem[],
  storedEdges: Edge<SpaceCanvasEdgeData>[]
): Map<string, LayoutPosition> {
  const hierarchyEdges = storedEdges.filter((edge) => edge.data?.kind === 'hierarchy');
  const childrenByParent = new Map<string, string[]>();
  const incomingCounts = new Map<string, number>();

  for (const item of items) {
    incomingCounts.set(item.id, 0);
  }

  for (const edge of hierarchyEdges) {
    const currentChildren = childrenByParent.get(edge.source) || [];
    currentChildren.push(edge.target);
    childrenByParent.set(edge.source, currentChildren);
    incomingCounts.set(edge.target, (incomingCounts.get(edge.target) || 0) + 1);
  }

  const roots = items
    .filter((item) => (incomingCounts.get(item.id) || 0) === 0)
    .sort((left, right) => getItemLabel(left).localeCompare(getItemLabel(right)));

  const levels = new Map<number, string[]>();
  const visited = new Set<string>();

  const visit = (nodeId: string, depth: number) => {
    if (visited.has(nodeId)) {
      return;
    }

    visited.add(nodeId);
    const levelItems = levels.get(depth) || [];
    levelItems.push(nodeId);
    levels.set(depth, levelItems);

    const children = (childrenByParent.get(nodeId) || []).sort();
    for (const childId of children) {
      visit(childId, depth + 1);
    }
  };

  for (const root of roots) {
    visit(root.id, 0);
  }

  const unvisitedItems = items
    .filter((item) => !visited.has(item.id))
    .sort((left, right) => getItemLabel(left).localeCompare(getItemLabel(right)));

  if (unvisitedItems.length > 0) {
    levels.set(
      (levels.size ? Math.max(...levels.keys()) : 0) + 1,
      unvisitedItems.map((item) => item.id)
    );
  }

  const positions = new Map<string, LayoutPosition>();
  const columnSpacing = 420;
  const rowSpacing = 250;

  Array.from(levels.entries())
    .sort((left, right) => left[0] - right[0])
    .forEach(([depth, nodeIds]) => {
      nodeIds.forEach((nodeId, index) => {
        positions.set(nodeId, {
          x: depth * columnSpacing,
          y: index * rowSpacing,
        });
      });
    });

  return positions;
}

function createClusterLayout(items: SpaceItem[]): Map<string, LayoutPosition> {
  const positions = new Map<string, LayoutPosition>();
  if (items.length === 0) return positions;

  const clusterKeyForItem = (item: SpaceItem) => {
    if (item.kind === 'bookmark' && item.bookmark?.url) {
      return `domain:${getDomain(item.bookmark.url)}`;
    }
    if (item.kind === 'bookmark' && item.bookmark?.resourceType) {
      return `type:${item.bookmark.resourceType}`;
    }
    return `kind:${item.kind}`;
  };

  const clusters = new Map<string, SpaceItem[]>();
  for (const item of items) {
    const key = clusterKeyForItem(item);
    const current = clusters.get(key) || [];
    current.push(item);
    clusters.set(key, current);
  }

  const orderedClusters = Array.from(clusters.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  const clusterColumns = Math.max(1, Math.ceil(Math.sqrt(orderedClusters.length)));
  const clusterGapX = 560;
  const clusterGapY = 420;
  const nodeGapX = 220;
  const nodeGapY = 170;

  orderedClusters.forEach(([_, clusterItems], clusterIndex) => {
    const clusterRow = Math.floor(clusterIndex / clusterColumns);
    const clusterCol = clusterIndex % clusterColumns;
    const clusterBaseX = clusterCol * clusterGapX;
    const clusterBaseY = clusterRow * clusterGapY;

    const clusterNodeColumns = Math.max(1, Math.ceil(Math.sqrt(clusterItems.length)));
    clusterItems
      .slice()
      .sort((a, b) => getItemLabel(a).localeCompare(getItemLabel(b)))
      .forEach((item, itemIndex) => {
        const nodeRow = Math.floor(itemIndex / clusterNodeColumns);
        const nodeCol = itemIndex % clusterNodeColumns;
        positions.set(item.id, {
          x: clusterBaseX + nodeCol * nodeGapX,
          y: clusterBaseY + nodeRow * nodeGapY,
        });
      });
  });

  return positions;
}

function SpaceNodeShell({
  item,
  selected,
  accentColor,
  minWidth,
  minHeight,
  title,
  subtitle,
  onRemoveItem,
  onResize,
  children,
  headerActions,
}: {
  item: SpaceItem;
  selected: boolean;
  accentColor: string;
  minWidth: number;
  minHeight: number;
  title: string;
  subtitle?: string;
  onRemoveItem: (id: string) => void;
  onResize: (width: number, height: number) => void;
  children: React.ReactNode;
  headerActions?: React.ReactNode;
}) {
  return (
    <div
      className="overflow-hidden rounded-3xl border border-white/10 bg-slate-950/96 shadow-[0_24px_70px_rgba(0,0,0,0.35)]"
      style={{
        width: item.width || minWidth,
        minHeight: item.height || minHeight,
        boxShadow: selected ? `0 0 0 1px ${accentColor} inset, 0 22px 60px rgba(15, 23, 42, 0.45)` : undefined,
      }}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={minWidth}
        minHeight={minHeight}
        lineClassName="border-cyan-400/60"
        handleClassName="h-3! w-3! rounded-full! border-0! bg-cyan-400!"
        onResizeEnd={(_, params) => onResize(params.width, params.height)}
      />

      <Handle type="target" position={Position.Top} className="h-2! w-2!" style={{ background: accentColor }} />

      <div className="space-node-drag-handle flex cursor-grab items-start justify-between gap-3 border-b border-white/10 bg-slate-900/80 px-4 py-3 active:cursor-grabbing">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">{title}</p>
          {subtitle ? <p className="truncate text-[10px] uppercase tracking-[0.14em] text-slate-400">{subtitle}</p> : null}
        </div>

        <div className="nodrag nopan nowheel flex items-center gap-1">
          {headerActions}
          <button
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-red-400"
            onClick={() => onRemoveItem(item.id)}
            title="Quitar del espacio"
            type="button"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="nodrag nopan nowheel">{children}</div>

      <Handle type="source" position={Position.Bottom} className="h-2! w-2!" style={{ background: accentColor }} />
    </div>
  );
}

function BookmarkSpaceNode({ data, selected }: NodeProps<SpaceCanvasNodeData>) {
  const bookmark = data.item.bookmark;
  if (!bookmark) {
    return null;
  }

  return (
    <SpaceNodeShell
      item={data.item}
      selected={selected}
      accentColor="#38bdf8"
      minWidth={280}
      minHeight={170}
      title={bookmark.title || bookmark.url}
      subtitle={getDomain(bookmark.url)}
      onRemoveItem={data.onRemoveItem}
      onResize={(width, height) => data.onUpdateItem(data.item.id, { width, height })}
      headerActions={
        bookmark.resourceType && bookmark.resourceType !== 'link' ? (
          <Badge className="border-0 bg-cyan-500/20 text-[10px] text-cyan-100">
            {resourceKindLabel(bookmark.resourceType)}
          </Badge>
        ) : undefined
      }
    >
      <div className="space-y-3 p-4">
        {bookmark.description ? (
          <p className="line-clamp-3 text-sm leading-6 text-slate-300">{bookmark.description}</p>
        ) : (
          <p className="text-sm leading-6 text-slate-500">Recurso sin descripción.</p>
        )}

        {bookmark.tags?.length ? (
          <div className="flex flex-wrap gap-1">
            {bookmark.tags.slice(0, 4).map((tag) => (
              <Badge key={tag.id} className="border-0 bg-violet-500/15 text-[10px] text-violet-200">
                {tag.name}
              </Badge>
            ))}
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-2 pt-1">
          <span className="truncate text-[10px] text-slate-500">{bookmark.url}</span>
          <Button
            size="sm"
            variant="ghost"
            className="h-8 px-2 text-[10px] text-slate-200 hover:bg-white/10 hover:text-white"
            onClick={() => window.open(bookmark.url, '_blank', 'noopener,noreferrer')}
          >
            <ExternalLink className="mr-1 h-3 w-3" />
            Abrir
          </Button>
        </div>
      </div>
    </SpaceNodeShell>
  );
}

function NoteSpaceNode({ data, selected }: NodeProps<SpaceCanvasNodeData>) {
  const [text, setText] = React.useState(data.item.content || '');

  React.useEffect(() => {
    setText(data.item.content || '');
  }, [data.item.content]);

  return (
    <SpaceNodeShell
      item={data.item}
      selected={selected}
      accentColor="#f59e0b"
      minWidth={260}
      minHeight={180}
      title="Nota"
      subtitle="Contexto, ideas o decisiones"
      onRemoveItem={data.onRemoveItem}
      onResize={(width, height) => data.onUpdateItem(data.item.id, { width, height })}
    >
      <div className="p-4" style={{ background: data.item.color || '#fde68a' }}>
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={() => data.onUpdateItem(data.item.id, { content: text })}
          className="nodrag nopan nowheel min-h-30 w-full resize-none bg-transparent text-sm leading-6 text-amber-950 outline-none placeholder:text-amber-900/45"
          placeholder="Escribe notas de contexto, tareas, hipótesis o decisiones..."
        />
      </div>
    </SpaceNodeShell>
  );
}

function TextSpaceNode({ data, selected }: NodeProps<SpaceCanvasNodeData>) {
  const [text, setText] = React.useState(data.item.content || '');

  React.useEffect(() => {
    setText(data.item.content || '');
  }, [data.item.content]);

  return (
    <div
      className="rounded-3xl border border-white/10 bg-slate-950/90"
      style={{
        width: data.item.width || 320,
        minHeight: data.item.height || 140,
        boxShadow: selected ? '0 0 0 1px rgba(125, 211, 252, 0.5) inset' : undefined,
      }}
    >
      <NodeResizer
        isVisible={selected}
        minWidth={220}
        minHeight={90}
        lineClassName="border-cyan-400/60"
        handleClassName="h-3! w-3! rounded-full! border-0! bg-cyan-400!"
        onResizeEnd={(_, params) => data.onUpdateItem(data.item.id, { width: params.width, height: params.height })}
      />
      <Handle type="target" position={Position.Top} className="h-2! w-2! bg-slate-400!" />
      <div className="space-node-drag-handle mb-2 flex cursor-grab items-center justify-between px-3 pt-3 text-[10px] uppercase tracking-[0.18em] text-slate-500 active:cursor-grabbing">
        <span>Texto libre</span>
        <button
          className="rounded-md p-1 text-slate-500 transition-colors hover:bg-white/10 hover:text-red-400"
          onClick={() => data.onRemoveItem(data.item.id)}
          type="button"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        onBlur={() => data.onUpdateItem(data.item.id, { content: text })}
        className="nodrag nopan nowheel min-h-22.5 w-full resize-none bg-transparent px-3 pb-3 text-lg font-semibold leading-8 text-slate-100 outline-none placeholder:text-slate-500"
        placeholder="Título, idea clave o agrupación"
      />
      <Handle type="source" position={Position.Bottom} className="h-2! w-2! bg-slate-400!" />
    </div>
  );
}

function SketchSpaceNode({ data, selected }: NodeProps<SpaceCanvasNodeData>) {
  const [isExpanded, setIsExpanded] = React.useState(false);

  return (
    <>
      <SpaceNodeShell
        item={data.item}
        selected={selected}
        accentColor="#22d3ee"
        minWidth={360}
        minHeight={260}
        title="Lienzo"
        subtitle="Dibuja, agrupa y anota visualmente"
        onRemoveItem={data.onRemoveItem}
        onResize={(width, height) => data.onUpdateItem(data.item.id, { width, height })}
        headerActions={
          <button
            className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-cyan-300"
            onClick={() => setIsExpanded((current) => !current)}
            title={isExpanded ? 'Reducir' : 'Expandir'}
            type="button"
          >
            {isExpanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        }
      >
        <SketchPad
          width={Math.max(320, Math.round(data.item.width || 520))}
          height={Math.max(220, Math.round((data.item.height || 360) - 42))}
          initialData={data.item.content || '[]'}
          onSave={(content) => data.onUpdateItem(data.item.id, { content })}
        />
      </SpaceNodeShell>

      {isExpanded ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-6 backdrop-blur-sm">
          <div className="w-full max-w-6xl rounded-3xl border border-white/10 bg-slate-950 shadow-2xl">
            <SketchPad
              width={1400}
              height={840}
              initialData={data.item.content || '[]'}
              onSave={(content) => data.onUpdateItem(data.item.id, { content, width: 920, height: 620 })}
              onClose={() => setIsExpanded(false)}
            />
          </div>
        </div>
      ) : null}
    </>
  );
}

const nodeTypes: NodeTypes = {
  bookmarkSpace: BookmarkSpaceNode,
  noteSpace: NoteSpaceNode,
  sketchSpace: SketchSpaceNode,
  textSpace: TextSpaceNode,
};

export function SpaceCanvasView({
  space,
  items,
  bookmarks,
  onImportBookmarks,
  onAddNote,
  onAddSketch,
  onAddText,
  onUpdateGraph,
  onUpdateItem,
  onRemoveItem,
}: SpaceCanvasViewProps) {
  const [leftPanelView, setLeftPanelView] = React.useState<'workspace' | 'edges' | 'capture'>('workspace');
  const [search, setSearch] = React.useState('');
  const [spaceSearch, setSpaceSearch] = React.useState('');
  const [selectedToImport, setSelectedToImport] = React.useState<string[]>([]);
  const [isImporting, setIsImporting] = React.useState(false);
  const [connectionKind, setConnectionKind] = React.useState<EdgeKind>('relation');
  const [isOrganizing, setIsOrganizing] = React.useState(false);

  const graph = React.useMemo(() => parseGraph(space.graph), [space.graph]);
  const [storedEdges, setStoredEdges] = React.useState<Edge<SpaceCanvasEdgeData>[]>(() =>
    normalizeStoredEdges(graph.edges)
  );

  React.useEffect(() => {
    setStoredEdges(normalizeStoredEdges(graph.edges));
  }, [graph]);

  const bookmarkIdsInSpace = React.useMemo(
    () =>
      new Set(
        items
          .filter((item) => item.kind === 'bookmark' && item.bookmarkId)
          .map((item) => item.bookmarkId as string)
      ),
    [items]
  );

  const availableBookmarks = React.useMemo(() => {
    const query = search.trim().toLowerCase();
    return bookmarks
      .filter((bookmark) => !bookmarkIdsInSpace.has(bookmark.id))
      .filter((bookmark) => {
        if (!query) {
          return true;
        }

        return (
          bookmark.title?.toLowerCase().includes(query) ||
          bookmark.url.toLowerCase().includes(query) ||
          bookmark.tags?.some((tag) => tag.name.toLowerCase().includes(query))
        );
      })
      .slice(0, 24);
  }, [bookmarks, bookmarkIdsInSpace, search]);

  const baseNodes = React.useMemo<Node<SpaceCanvasNodeData>[]>(
    () =>
      items.map((item) => ({
        id: item.id,
        type:
          item.kind === 'note'
            ? 'noteSpace'
            : item.kind === 'sketch'
              ? 'sketchSpace'
              : item.kind === 'text'
                ? 'textSpace'
                : 'bookmarkSpace',
        position: { x: item.x, y: item.y },
        dragHandle: '.space-node-drag-handle',
        data: {
          item,
          onRemoveItem,
          onUpdateItem,
        },
      })),
    [items, onRemoveItem, onUpdateItem]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(baseNodes);

  React.useEffect(() => {
    setNodes(baseNodes);
  }, [baseNodes, setNodes]);

  const persistEdges = React.useCallback(
    async (nextEdges: Edge<SpaceCanvasEdgeData>[]) => {
      await onUpdateGraph(serializeGraph(nextEdges));
    },
    [onUpdateGraph]
  );

  const onConnect = React.useCallback(
    (connection: Connection) => {
      setStoredEdges((currentEdges) => {
        const nextEdges = addEdge(
          {
            ...connection,
            id: `space-edge-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            label: connectionKind === 'hierarchy' ? 'jerarquía' : 'relación',
            data: { kind: connectionKind },
          },
          currentEdges
        );

        void persistEdges(nextEdges);
        return nextEdges;
      });
    },
    [connectionKind, persistEdges]
  );

  const handleEdgesChange = React.useCallback(
    (changes: EdgeChange[]) => {
      setStoredEdges((currentEdges) => {
        const nextEdges = applyEdgeChanges(changes, currentEdges);
        void persistEdges(nextEdges);
        return nextEdges;
      });
    },
    [persistEdges]
  );

  const inheritedEdges = React.useMemo(
    () => buildInheritedEdges(items, storedEdges),
    [items, storedEdges]
  );

  const visibleNodeIds = React.useMemo(() => {
    const query = spaceSearch.trim().toLowerCase();
    if (!query) return null;

    const matches = new Set<string>();
    for (const item of items) {
      const label = getItemLabel(item).toLowerCase();
      const content = (item.content || '').toLowerCase();
      const url = (item.bookmark?.url || '').toLowerCase();
      const title = (item.bookmark?.title || '').toLowerCase();
      const tags = (item.bookmark?.tags || []).map((tag) => tag.name.toLowerCase());
      if (
        label.includes(query) ||
        content.includes(query) ||
        url.includes(query) ||
        title.includes(query) ||
        tags.some((tag) => tag.includes(query))
      ) {
        matches.add(item.id);
      }
    }

    return matches;
  }, [items, spaceSearch]);

  const displayedEdges = React.useMemo(
    () =>
      [...storedEdges, ...inheritedEdges].map((edge) => {
        const kind = edge.data?.kind === 'hierarchy' ? 'hierarchy' : 'relation';
        const inherited = edge.data?.inherited === true;

        return {
          ...edge,
          ...edgePresentation(kind, inherited),
        };
      }),
    [storedEdges, inheritedEdges]
  );

  const filteredNodes = React.useMemo(() => {
    if (!visibleNodeIds) return nodes;
    return nodes.filter((node) => visibleNodeIds.has(node.id));
  }, [nodes, visibleNodeIds]);

  const filteredEdges = React.useMemo(() => {
    if (!visibleNodeIds) return displayedEdges;
    return displayedEdges.filter(
      (edge) => visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)
    );
  }, [displayedEdges, visibleNodeIds]);

  const manageEdges = React.useMemo(
    () =>
      storedEdges.map((edge) => ({
        ...edge,
        sourceItem: items.find((item) => item.id === edge.source),
        targetItem: items.find((item) => item.id === edge.target),
      })),
    [items, storedEdges]
  );

  const handleNodeDragStop = React.useCallback(
    (_event: React.MouseEvent, node: Node<SpaceCanvasNodeData>) => {
      void onUpdateItem(node.id, { x: node.position.x, y: node.position.y });
    },
    [onUpdateItem]
  );

  const handleUpdateEdgeLabel = React.useCallback(
    (edgeId: string, label: string) => {
      setStoredEdges((currentEdges) => {
        const nextEdges = currentEdges.map((edge) =>
          edge.id === edgeId
            ? {
                ...edge,
                label: label.trim() || undefined,
              }
            : edge
        );

        void persistEdges(nextEdges);
        return nextEdges;
      });
    },
    [persistEdges]
  );

  const handleDeleteEdge = React.useCallback(
    (edgeId: string) => {
      setStoredEdges((currentEdges) => {
        const nextEdges = currentEdges.filter((edge) => edge.id !== edgeId);
        void persistEdges(nextEdges);
        return nextEdges;
      });
    },
    [persistEdges]
  );

  const handleOrganizeCanvas = React.useCallback(async () => {
    const nextPositions = createAutoLayout(items, storedEdges);
    if (nextPositions.size === 0) {
      return;
    }

    setIsOrganizing(true);

    try {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          const nextPosition = nextPositions.get(node.id);
          return nextPosition ? { ...node, position: nextPosition } : node;
        })
      );

      await Promise.all(
        items.map(async (item) => {
          const nextPosition = nextPositions.get(item.id);
          if (!nextPosition) {
            return;
          }

          await onUpdateItem(item.id, nextPosition);
        })
      );
    } finally {
      setIsOrganizing(false);
    }
  }, [items, onUpdateItem, setNodes, storedEdges]);

  const handleClusterCanvas = React.useCallback(async () => {
    const nextPositions = createClusterLayout(items);
    if (nextPositions.size === 0) {
      return;
    }

    setIsOrganizing(true);
    try {
      setNodes((currentNodes) =>
        currentNodes.map((node) => {
          const nextPosition = nextPositions.get(node.id);
          return nextPosition ? { ...node, position: nextPosition } : node;
        })
      );

      await Promise.all(
        items.map(async (item) => {
          const nextPosition = nextPositions.get(item.id);
          if (!nextPosition) return;
          await onUpdateItem(item.id, nextPosition);
        })
      );

      const edgesByKey = new Set(storedEdges.map((edge) => `${edge.source}->${edge.target}`));
      const clusterMap = new Map<string, SpaceItem[]>();

      for (const item of items) {
        const key =
          item.kind === 'bookmark' && item.bookmark?.url
            ? `domain:${getDomain(item.bookmark.url)}`
            : item.kind === 'bookmark' && item.bookmark?.resourceType
              ? `type:${item.bookmark.resourceType}`
              : `kind:${item.kind}`;
        const current = clusterMap.get(key) || [];
        current.push(item);
        clusterMap.set(key, current);
      }

      const generated: Edge<SpaceCanvasEdgeData>[] = [];
      clusterMap.forEach((clusterItems) => {
        const ordered = clusterItems.slice().sort((a, b) => getItemLabel(a).localeCompare(getItemLabel(b)));
        for (let index = 1; index < ordered.length; index += 1) {
          const source = ordered[index - 1].id;
          const target = ordered[index].id;
          const key = `${source}->${target}`;
          if (edgesByKey.has(key)) continue;
          edgesByKey.add(key);
          generated.push({
            id: `space-edge-cluster-${source}-${target}`,
            source,
            target,
            label: 'grupo',
            data: { kind: 'relation' },
          });
        }
      });

      if (generated.length > 0) {
        const nextEdges = [...storedEdges, ...generated];
        setStoredEdges(nextEdges);
        await persistEdges(nextEdges);
      }
    } finally {
      setIsOrganizing(false);
    }
  }, [items, onUpdateItem, persistEdges, setNodes, storedEdges]);

  const toggleBookmarkSelection = (bookmarkId: string) => {
    setSelectedToImport((current) =>
      current.includes(bookmarkId)
        ? current.filter((id) => id !== bookmarkId)
        : [...current, bookmarkId]
    );
  };

  const handleImport = async () => {
    if (selectedToImport.length === 0) {
      return;
    }

    setIsImporting(true);
    try {
      await onImportBookmarks(selectedToImport);
      setSelectedToImport([]);
    } finally {
      setIsImporting(false);
    }
  };

  const stats = React.useMemo(
    () => ({
      items: items.length,
      bookmarks: items.filter((item) => item.kind === 'bookmark').length,
      notes: items.filter((item) => item.kind === 'note').length,
      sketches: items.filter((item) => item.kind === 'sketch').length,
      texts: items.filter((item) => item.kind === 'text').length,
      relations: storedEdges.filter((edge) => edge.data?.kind !== 'hierarchy').length,
      hierarchies: storedEdges.filter((edge) => edge.data?.kind === 'hierarchy').length,
    }),
    [items, storedEdges]
  );

  return (
    <div className="h-full w-full">
      <ReactFlow
        nodes={filteredNodes}
        edges={filteredEdges}
        onNodesChange={onNodesChange}
        onEdgesChange={handleEdgesChange}
        onConnect={onConnect}
        onNodeDragStop={handleNodeDragStop}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.22 }}
        className="bg-slate-950"
        connectionLineStyle={{ stroke: '#38bdf8', strokeWidth: 2 }}
        defaultEdgeOptions={{
          markerEnd: { type: MarkerType.ArrowClosed, color: '#38bdf8' },
        }}
      >
        <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#263145" />
        <Controls className="rounded-xl! border-white/10! bg-slate-900/90!" />
        <MiniMap
          className="border-white/10! bg-slate-900/90!"
          nodeColor={(node) => {
            if (node.type === 'noteSpace') return '#f59e0b';
            if (node.type === 'textSpace') return '#94a3b8';
            return '#22d3ee';
          }}
        />

        <Panel position="top-center">
          <div className="screen-panel flex items-center gap-3 px-4 py-2 text-xs text-slate-300">
            <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400">Workspace</p>
            <span className="text-white font-medium">{space.name}</span>
            <Badge className="border-0 bg-cyan-500/20 text-cyan-100">{stats.items} items</Badge>
            <Badge className="border-0 bg-amber-500/20 text-amber-100">{stats.hierarchies} jerarquías</Badge>
            <Badge className="border-0 bg-violet-500/20 text-violet-100">{stats.relations} relaciones</Badge>
          </div>
        </Panel>

        <Panel position="top-left">
          <div className="screen-panel flex max-h-[calc(100vh-2rem)] w-[360px] flex-col p-3">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400">Mapa de recursos</p>
                <h3 className="text-base font-semibold text-white">{space.name}</h3>
              </div>
              <Badge className="border-0 bg-cyan-500/20 text-cyan-100">{stats.items} items</Badge>
            </div>

            <div className="mb-3 grid grid-cols-3 gap-2 rounded-2xl border border-white/10 bg-slate-950/70 p-1">
              <button
                type="button"
                onClick={() => setLeftPanelView('workspace')}
                className={`rounded-xl px-2 py-2 text-xs transition-colors ${
                  leftPanelView === 'workspace' ? 'bg-cyan-500/20 text-cyan-100' : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                Workspace
              </button>
              <button
                type="button"
                onClick={() => setLeftPanelView('edges')}
                className={`rounded-xl px-2 py-2 text-xs transition-colors ${
                  leftPanelView === 'edges' ? 'bg-amber-500/20 text-amber-100' : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                Conexiones
              </button>
              <button
                type="button"
                onClick={() => setLeftPanelView('capture')}
                className={`rounded-xl px-2 py-2 text-xs transition-colors ${
                  leftPanelView === 'capture' ? 'bg-violet-500/20 text-violet-100' : 'text-slate-400 hover:bg-white/10 hover:text-white'
                }`}
              >
                Captura
              </button>
            </div>

            <div className="mb-3 grid grid-cols-2 gap-2 text-[11px] text-slate-300">
              <div className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2">{stats.bookmarks} recursos</div>
              <div className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2">{stats.notes + stats.texts} texto</div>
              <div className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2">{stats.sketches} lienzos</div>
              <div className="rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2">{stats.relations + stats.hierarchies} conexiones</div>
            </div>

            {leftPanelView === 'workspace' ? (
                <div className="mb-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => void onAddNote()} className="bg-amber-500 text-amber-950 hover:bg-amber-600">
                <StickyNote className="mr-1 h-4 w-4" />
                Nota
              </Button>
              <Button size="sm" onClick={() => void onAddText?.()} className="bg-slate-200 text-slate-900 hover:bg-slate-300">
                <Type className="mr-1 h-4 w-4" />
                Texto
              </Button>
              <Button size="sm" onClick={() => void onAddSketch?.()} className="bg-cyan-500 text-slate-950 hover:bg-cyan-600">
                <PenTool className="mr-1 h-4 w-4" />
                Lienzo
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleOrganizeCanvas()}
                disabled={isOrganizing || items.length < 2}
                className="border-white/10 bg-transparent text-slate-100 hover:bg-white/10"
              >
                <LayoutGrid className="mr-1 h-4 w-4" />
                {isOrganizing ? 'Organizando...' : 'Ordenar mapa'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void handleClusterCanvas()}
                disabled={isOrganizing || items.length < 2}
                className="border-white/10 bg-transparent text-slate-100 hover:bg-white/10"
              >
                <Boxes className="mr-1 h-4 w-4" />
                {isOrganizing ? 'Agrupando...' : 'Agrupar'}
              </Button>
              </div>
            ) : null}

            {leftPanelView === 'workspace' ? (
              <div className="mb-3 rounded-2xl border border-white/10 bg-slate-950/70 p-2">
              <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-400">Buscar en este espacio</p>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <Input
                  value={spaceSearch}
                  onChange={(event) => setSpaceSearch(event.target.value)}
                  placeholder="Filtrar nodos por título, URL, tags o contenido"
                className="h-9 border-white/10 bg-slate-950/80 pl-8 text-xs text-white placeholder:text-slate-500"
                />
              </div>
              {visibleNodeIds ? (
                <p className="mt-2 text-[11px] text-slate-400">
                  {filteredNodes.length} nodos visibles
                </p>
              ) : null}
              </div>
            ) : null}

            {leftPanelView === 'edges' ? (
              <div className="mb-3 rounded-2xl border border-white/10 bg-slate-950/70 p-2">
              <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-slate-400">Modo de conexión</p>

              <div className="mt-3 border-t border-white/10 pt-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[10px] uppercase tracking-[0.18em] text-slate-400">Conexiones</p>
                  <Badge className="border-0 bg-white/10 text-slate-200">{storedEdges.length}</Badge>
                </div>

                <div className="max-h-56 space-y-2 overflow-auto pr-1">
                  {manageEdges.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-xs leading-5 text-slate-400">
                      Crea conexiones entre nodos para mapear relaciones o jerarquías.
                    </p>
                  ) : (
                    manageEdges.map((edge) => {
                      const edgeKind = edge.data?.kind === 'hierarchy' ? 'Jerarquía' : 'Relación';
                      const sourceLabel = edge.sourceItem ? getItemLabel(edge.sourceItem) : 'Nodo';
                      const targetLabel = edge.targetItem ? getItemLabel(edge.targetItem) : 'Nodo';

                      return (
                        <div key={edge.id} className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-white">{sourceLabel} → {targetLabel}</p>
                              <p className="text-[10px] text-slate-400">{edgeKind}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteEdge(edge.id)}
                              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-red-400"
                              title="Eliminar conexión"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <Input
                            defaultValue={typeof edge.label === 'string' ? edge.label : ''}
                            onBlur={(event) => handleUpdateEdgeLabel(edge.id, event.target.value)}
                            placeholder="Etiqueta opcional de la conexión"
                            className="h-8 border-white/10 bg-slate-950/80 text-xs text-white placeholder:text-slate-500"
                          />
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConnectionKind('relation')}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs transition-colors ${
                    connectionKind === 'relation'
                      ? 'bg-cyan-500/20 text-cyan-100'
                      : 'bg-transparent text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Relación
                </button>
                <button
                  type="button"
                  onClick={() => setConnectionKind('hierarchy')}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs transition-colors ${
                    connectionKind === 'hierarchy'
                      ? 'bg-amber-500/20 text-amber-100'
                      : 'bg-transparent text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  Jerarquía
                </button>
              </div>
              <p className="mt-2 text-[11px] leading-5 text-slate-400">
                Las jerarquías generan herencia visual de relaciones para los nodos hijos.
              </p>
              </div>
            ) : null}

            {leftPanelView === 'capture' ? (
              <div className="min-h-0 flex-1 space-y-2 overflow-hidden">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar recursos para importar"
                  className="h-9 border-white/10 bg-slate-950/70 pl-8 text-xs text-white placeholder:text-slate-500"
                />
              </div>

              <div className="space-y-1 overflow-auto pr-1 max-h-[min(22rem,40vh)]">
                {availableBookmarks.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-xs leading-5 text-slate-400">
                    No hay recursos disponibles para ese filtro.
                  </p>
                ) : (
                  availableBookmarks.map((bookmark) => (
                    <label
                      key={bookmark.id}
                      className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/5 bg-white/5 p-2.5 transition-colors hover:bg-white/10"
                    >
                      <input
                        type="checkbox"
                        checked={selectedToImport.includes(bookmark.id)}
                        onChange={() => toggleBookmarkSelection(bookmark.id)}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-medium text-white">{bookmark.title || bookmark.url}</p>
                        <p className="truncate text-[10px] text-slate-400">{getDomain(bookmark.url)}</p>
                      </div>
                    </label>
                  ))
                )}
              </div>

              <div className="sticky bottom-0 rounded-2xl border border-white/10 bg-slate-950/95 p-2 backdrop-blur">
                <div className="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span>{selectedToImport.length} seleccionados</span>
                  {selectedToImport.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => setSelectedToImport([])}
                      className="text-cyan-300 hover:text-cyan-200"
                    >
                      Limpiar
                    </button>
                  ) : null}
                </div>
                <Button
                  size="sm"
                  onClick={handleImport}
                  disabled={selectedToImport.length === 0 || isImporting}
                  className="w-full bg-violet-600 hover:bg-violet-700"
                >
                  <Plus className="mr-1 h-4 w-4" />
                  {isImporting ? 'Importando...' : `Importar seleccionados (${selectedToImport.length})`}
                </Button>
              </div>
              </div>
            ) : null}
          </div>
        </Panel>

        <Panel position="bottom-right">
          <div className="rounded-2xl border border-white/10 bg-slate-900/88 p-3 text-[11px] leading-5 text-slate-400 backdrop-blur-xl">
            Arrastra desde el header de cada bloque. Usa handles para conectar recursos, notas, texto y lienzos.
          </div>
        </Panel>
      </ReactFlow>
    </div>
  );
}
