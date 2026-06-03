'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { useDraggable } from '@dnd-kit/core';
import { 
  ExternalLink, Star, Archive, Clock, MoreVertical, 
  Trash2, Edit2, Copy, FolderOpen, Eye,
  Globe, FileText, Video, Image as ImageIcon, Music, Code2, Wrench, Database, UserRound, Lock
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Resource } from '@/types';

interface BookmarkCardProps {
  bookmark: Resource;
  collectionLabel?: string;
  onEdit?: (bookmark: Resource) => void;
  onDelete?: (id: string) => void;
  onToggleFavorite?: (id: string, isFavorite: boolean) => void;
  onToggleArchive?: (id: string, isArchived: boolean) => void;
  onToggleReadLater?: (id: string, readLater: boolean) => void;
  onSelect?: (id: string) => void;
  onClick?: (bookmark: Resource) => void;
  isSelected?: boolean;
  selectMode?: boolean;
  viewMode?: 'grid' | 'list' | 'compact';
}

type ResourceVisual = {
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
  badgeClassName: string;
  glowClassName: string;
};

const RESOURCE_VISUALS: Record<string, ResourceVisual> = {
  link: {
    label: 'Enlace',
    Icon: Globe,
    badgeClassName: 'border-cyan-400/30 bg-cyan-500/15 text-cyan-200',
    glowClassName: 'from-cyan-500/20 to-sky-500/10',
  },
  article: {
    label: 'Articulo',
    Icon: FileText,
    badgeClassName: 'border-indigo-400/30 bg-indigo-500/15 text-indigo-200',
    glowClassName: 'from-indigo-500/20 to-blue-500/10',
  },
  video: {
    label: 'Video',
    Icon: Video,
    badgeClassName: 'border-rose-400/30 bg-rose-500/15 text-rose-200',
    glowClassName: 'from-rose-500/20 to-orange-500/10',
  },
  image: {
    label: 'Imagen',
    Icon: ImageIcon,
    badgeClassName: 'border-emerald-400/30 bg-emerald-500/15 text-emerald-200',
    glowClassName: 'from-emerald-500/20 to-teal-500/10',
  },
  audio: {
    label: 'Audio',
    Icon: Music,
    badgeClassName: 'border-fuchsia-400/30 bg-fuchsia-500/15 text-fuchsia-200',
    glowClassName: 'from-fuchsia-500/20 to-pink-500/10',
  },
  repo: {
    label: 'Repo',
    Icon: Code2,
    badgeClassName: 'border-sky-400/30 bg-sky-500/15 text-sky-200',
    glowClassName: 'from-sky-500/20 to-cyan-500/10',
  },
  code: {
    label: 'Codigo',
    Icon: Code2,
    badgeClassName: 'border-blue-400/30 bg-blue-500/15 text-blue-200',
    glowClassName: 'from-blue-500/20 to-indigo-500/10',
  },
  document: {
    label: 'Documento',
    Icon: FileText,
    badgeClassName: 'border-slate-400/30 bg-slate-500/15 text-slate-200',
    glowClassName: 'from-slate-500/20 to-slate-400/10',
  },
  tool: {
    label: 'Herramienta',
    Icon: Wrench,
    badgeClassName: 'border-violet-400/30 bg-violet-500/15 text-violet-200',
    glowClassName: 'from-violet-500/20 to-indigo-500/10',
  },
  dataset: {
    label: 'Dataset',
    Icon: Database,
    badgeClassName: 'border-teal-400/30 bg-teal-500/15 text-teal-200',
    glowClassName: 'from-teal-500/20 to-emerald-500/10',
  },
  person: {
    label: 'Persona',
    Icon: UserRound,
    badgeClassName: 'border-amber-400/30 bg-amber-500/15 text-amber-200',
    glowClassName: 'from-amber-500/20 to-orange-500/10',
  },
  secret: {
    label: 'Secreto',
    Icon: Lock,
    badgeClassName: 'border-amber-400/35 bg-amber-500/20 text-amber-100',
    glowClassName: 'from-amber-500/20 to-red-500/10',
  },
};

export function BookmarkCard({
  bookmark,
  collectionLabel,
  onEdit,
  onDelete,
  onToggleFavorite,
  onToggleArchive,
  onToggleReadLater,
  onSelect,
  onClick,
  isSelected = false,
  selectMode = false,
  viewMode = 'grid',
}: BookmarkCardProps) {
  const [isHovered, setIsHovered] = React.useState(false);
  const [imageError, setImageError] = React.useState(false);

  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: bookmark.id,
    data: { bookmark },
    disabled: selectMode,
  });

  const domain = React.useMemo(() => {
    try {
      return new URL(bookmark.url).hostname.replace('www.', '');
    } catch {
      return bookmark.url;
    }
  }, [bookmark.url]);

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(bookmark.url);
  };
  const resourceType = bookmark.resourceType || 'link';
  const visual = RESOURCE_VISUALS[resourceType] || RESOURCE_VISUALS.link;
  const isSecretResource = resourceType === 'secret';

  const summaryText = bookmark.resourceType === 'secret'
    ? null
    : bookmark.description?.trim() || bookmark.notes?.trim() || null;

  const stopInteractivePropagation = (event: React.SyntheticEvent) => {
    event.stopPropagation();
  };

  // Grid View - Optimizado para mejor uso de espacio
  if (viewMode === 'grid') {
    return (
      <motion.div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: isDragging ? 0.4 : 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        whileHover={{ y: -2 }}
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
        className={`group relative ${isDragging ? 'z-50' : ''}`}
        style={{ touchAction: 'none' }}
      >
        <Card className={`relative overflow-hidden border border-white/10 bg-slate-900/80 backdrop-blur-xl shadow-lg hover:shadow-2xl transition-all duration-300 ${isSelected ? 'ring-2 ring-violet-500' : ''}`}>
          {/* 3D Effect Border */}
          <div className={`absolute inset-0 rounded-lg bg-linear-to-br ${visual.glowClassName} via-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
          
          {/* Preview Image - Más pequeño */}
          <div
            className="relative h-24 bg-linear-to-br from-slate-800 to-slate-700 overflow-hidden cursor-pointer"
            onClick={() => selectMode ? onSelect?.(bookmark.id) : undefined}
          >
            {bookmark.image && !imageError ? (
              <img
                src={bookmark.image}
                alt={bookmark.title || 'Bookmark preview'}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="w-10 h-10 rounded-xl bg-linear-to-br from-slate-700/60 to-slate-600/40 flex items-center justify-center">
                  <visual.Icon className="w-5 h-5 text-slate-200/80" />
                </div>
              </div>
            )}
            
            {/* Overlay Actions */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isHovered ? 1 : 0 }}
              className="absolute inset-0 bg-linear-to-t from-black/60 via-transparent to-transparent flex items-end justify-center pb-2"
            >
              <Button
                size="sm"
                variant="secondary"
                className="h-6 px-2 text-[10px] bg-white/90 hover:bg-white text-gray-900"
                onPointerDown={stopInteractivePropagation}
                onClick={(event) => {
                  stopInteractivePropagation(event);
                  if (!isSecretResource) {
                    window.open(bookmark.url, '_blank');
                  }
                }}
                disabled={isSecretResource}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                {isSecretResource ? 'Vault' : 'Abrir'}
              </Button>
            </motion.div>

            {/* Status Badges */}
            <div className="absolute top-1.5 right-1.5 flex gap-0.5">
              {bookmark.isFavorite && (
                <div className="w-5 h-5 rounded-full bg-yellow-400/90 flex items-center justify-center">
                  <Star className="w-2.5 h-2.5 text-yellow-900 fill-current" />
                </div>
              )}
              {bookmark.readLater && (
                <div className="w-5 h-5 rounded-full bg-blue-400/90 flex items-center justify-center">
                  <Clock className="w-2.5 h-2.5 text-blue-900" />
                </div>
              )}
            </div>

            {/* Selection checkbox */}
            {selectMode && (
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onSelect?.(bookmark.id); }}
                className="absolute top-1.5 left-1.5 z-10"
              >
                <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                  isSelected
                    ? 'bg-violet-500 border-violet-500'
                    : 'bg-black/40 border-white/40 hover:border-white/70'
                }`}>
                  {isSelected && (
                    <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                </div>
              </button>
            )}

            {/* Broken link badge */}
            {bookmark.httpStatus && bookmark.httpStatus >= 400 && (
              <div className="absolute bottom-1.5 left-1.5 bg-red-500/90 text-white text-[9px] font-bold px-1.5 py-0.5 rounded" title={`HTTP ${bookmark.httpStatus}`}>
                Roto
              </div>
            )}
          </div>

          {/* Content - Más compacto */}
          <div className="p-2.5 space-y-1.5">
            {/* Favicon + Domain */}
            <div className="flex items-center gap-1.5">
              {bookmark.favicon ? (
                <img
                  src={bookmark.favicon}
                  alt=""
                  className="w-3.5 h-3.5 rounded"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <div className="w-3.5 h-3.5 rounded bg-linear-to-br from-violet-500/30 to-cyan-500/30" />
              )}
              <span className="text-[10px] text-gray-400 truncate">{domain}</span>
              <Badge variant="secondary" className={`ml-auto h-4 border px-1.5 text-[9px] ${visual.badgeClassName}`}>
                {visual.label}
              </Badge>
            </div>

            {/* Title */}
            <h3
              className="font-medium text-xs line-clamp-2 leading-tight text-white cursor-pointer hover:text-violet-300 transition-colors"
              onClick={() => onClick?.(bookmark)}
            >
              {bookmark.title || bookmark.url}
            </h3>

            {summaryText ? (
              <p
                className="text-[11px] leading-4 text-slate-300 line-clamp-3 cursor-pointer hover:text-slate-100 transition-colors"
                onClick={() => onClick?.(bookmark)}
              >
                {summaryText}
              </p>
            ) : null}

            {collectionLabel ? (
              <div className="flex items-center gap-1 text-[10px] text-cyan-300/90">
                <FolderOpen className="w-3 h-3 shrink-0" />
                <span className="truncate">{collectionLabel}</span>
              </div>
            ) : null}

            {/* Tags - Solo mostrar máximo 2 */}
            {bookmark.tags && bookmark.tags.length > 0 && (
              <div className="flex flex-wrap gap-0.5">
                {bookmark.tags.slice(0, 2).map((tag) => (
                  <Badge
                    key={tag.id}
                    variant="secondary"
                    className="text-[9px] px-1.5 py-0 h-4 bg-white/5 text-gray-300 hover:bg-white/10"
                  >
                    {tag.name}
                  </Badge>
                ))}
                {bookmark.tags.length > 2 && (
                  <span className="text-[9px] text-gray-500">+{bookmark.tags.length - 2}</span>
                )}
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex items-center justify-between pt-1 border-t border-white/5">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-6 w-6 p-0 text-slate-300 hover:bg-white/10 hover:text-white"
                    onPointerDown={stopInteractivePropagation}
                    onClick={stopInteractivePropagation}
                  >
                    <MoreVertical className="w-3 h-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onClick={() => onEdit?.(bookmark)}>
                    <Edit2 className="w-3.5 h-3.5 mr-2" />
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={handleCopyUrl}>
                    <Copy className="w-3.5 h-3.5 mr-2" />
                    Copiar URL
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => onToggleFavorite?.(bookmark.id, !bookmark.isFavorite)}>
                    <Star className={`w-3.5 h-3.5 mr-2 ${bookmark.isFavorite ? 'fill-yellow-400 text-yellow-400' : ''}`} />
                    {bookmark.isFavorite ? 'Quitar favorito' : 'Marcar favorito'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onToggleReadLater?.(bookmark.id, !bookmark.readLater)}>
                    <Clock className="w-3.5 h-3.5 mr-2" />
                    {bookmark.readLater ? 'Quitar de leer después' : 'Leer después'}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => onToggleArchive?.(bookmark.id, !bookmark.isArchived)}>
                    <Archive className="w-3.5 h-3.5 mr-2" />
                    {bookmark.isArchived ? 'Desarchivar' : 'Archivar'}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => onDelete?.(bookmark.id)}
                    className="text-red-500 focus:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-2" />
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 px-2 text-[10px] text-slate-300 hover:bg-white/10 hover:text-white"
                  onPointerDown={stopInteractivePropagation}
                  onClick={(event) => {
                    stopInteractivePropagation(event);
                    onClick?.(bookmark);
                  }}
                >
                  <Eye className="w-3 h-3 mr-1" />
                  Ver
                </Button>
                <span className="text-[9px] text-gray-500">
                  {new Date(bookmark.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </Card>
      </motion.div>
    );
  }

  // List View
  if (viewMode === 'list') {
    return (
      <motion.div
        ref={setNodeRef}
        {...attributes}
        {...listeners}
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: isDragging ? 0.4 : 1, x: 0 }}
        exit={{ opacity: 0, x: 20 }}
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
        style={{ touchAction: 'none' }}
      >
        <Card className={`flex items-center gap-3 p-2.5 border-0 bg-slate-900/80 backdrop-blur-xl hover:shadow-lg transition-all duration-300 group ${isSelected ? 'ring-2 ring-violet-500' : ''}`}>
          {/* Selection checkbox */}
          {selectMode && (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSelect?.(bookmark.id); }}
              className="shrink-0"
            >
              <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                isSelected
                  ? 'bg-violet-500 border-violet-500'
                  : 'bg-transparent border-white/30 hover:border-white/60'
              }`}>
                {isSelected && (
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </div>
            </button>
          )}

          {/* Favicon */}
          <div className="w-10 h-10 rounded-lg bg-linear-to-br from-slate-800 to-slate-700 flex items-center justify-center overflow-hidden shrink-0">
            {bookmark.favicon ? (
              <img
                src={bookmark.favicon}
                alt=""
                className="w-5 h-5 rounded"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none';
                }}
              />
            ) : (
              <visual.Icon className="w-4 h-4 text-slate-300/70" />
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h3
                className="font-medium text-sm truncate text-white cursor-pointer hover:text-violet-300 transition-colors"
                onClick={() => onClick?.(bookmark)}
              >
                {bookmark.title || bookmark.url}
              </h3>
              {bookmark.isFavorite && (
                <Star className="w-3.5 h-3.5 text-yellow-400 fill-current shrink-0" />
              )}
            </div>
            <p className="text-[10px] text-gray-400 truncate">
              {domain}
              {bookmark.httpStatus && bookmark.httpStatus >= 400 && (
                <span className="ml-1.5 text-red-400 font-medium">• Enlace roto</span>
              )}
            </p>
            <div className="mt-1">
              <Badge variant="secondary" className={`h-4 border px-1.5 text-[9px] ${visual.badgeClassName}`}>
                {visual.label}
              </Badge>
            </div>
            {summaryText ? (
              <p
                className="text-xs text-slate-300 line-clamp-2 mt-1 cursor-pointer hover:text-slate-100 transition-colors"
                onClick={() => onClick?.(bookmark)}
              >
                {summaryText}
              </p>
            ) : null}
            {collectionLabel ? (
              <p className="text-[10px] text-cyan-300/90 truncate">{collectionLabel}</p>
            ) : null}
            {bookmark.tags && bookmark.tags.length > 0 && (
              <div className="flex gap-1 mt-0.5">
                {bookmark.tags.slice(0, 3).map((tag) => (
                  <Badge key={tag.id} variant="secondary" className="text-[9px] px-1 py-0 h-3">
                    {tag.name}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 shrink-0">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0 hover:bg-white/10"
              onPointerDown={stopInteractivePropagation}
              onClick={(event) => {
                stopInteractivePropagation(event);
                if (!isSecretResource) {
                  window.open(bookmark.url, '_blank');
                }
              }}
              disabled={isSecretResource}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0 text-slate-300 hover:bg-white/10 hover:text-white"
                  onPointerDown={stopInteractivePropagation}
                  onClick={stopInteractivePropagation}
                >
                  <MoreVertical className="w-3.5 h-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => onEdit?.(bookmark)}>
                  <Edit2 className="w-3.5 h-3.5 mr-2" /> Editar
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onDelete?.(bookmark.id)} className="text-red-500">
                  <Trash2 className="w-3.5 h-3.5 mr-2" /> Eliminar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </Card>
      </motion.div>
    );
  }

  // Compact View
  return (
    <motion.div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      initial={{ opacity: 0 }}
      animate={{ opacity: isDragging ? 0.4 : 1 }}
      exit={{ opacity: 0 }}
      style={{ touchAction: 'none' }}
      className="group"
    >
      <div className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-white/5 transition-colors">
        {bookmark.favicon ? (
          <img src={bookmark.favicon} alt="" className="w-3.5 h-3.5 rounded" />
        ) : (
          <div className="w-3.5 h-3.5 rounded bg-linear-to-br from-slate-600/60 to-slate-500/40 flex items-center justify-center">
            <visual.Icon className="w-2.5 h-2.5 text-slate-100/80" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          {isSecretResource ? (
            <button
              type="button"
              className="block text-xs truncate text-left text-gray-300 hover:text-violet-400 transition-colors"
              onClick={(event) => {
                stopInteractivePropagation(event);
                onClick?.(bookmark);
              }}
            >
              {bookmark.title || bookmark.url}
            </button>
          ) : (
            <a
              href={bookmark.url}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-xs truncate hover:text-violet-400 transition-colors text-gray-300"
              onClick={stopInteractivePropagation}
            >
              {bookmark.title || bookmark.url}
            </a>
          )}
          <div className="mt-0.5">
            <Badge variant="secondary" className={`h-4 border px-1.5 text-[9px] ${visual.badgeClassName}`}>
              {visual.label}
            </Badge>
          </div>
          {summaryText ? (
            <div className="truncate text-[10px] text-slate-400">{summaryText}</div>
          ) : null}
          {collectionLabel ? (
            <div className="truncate text-[10px] text-cyan-300/90">{collectionLabel}</div>
          ) : null}
        </div>
        {bookmark.isFavorite && (
          <Star className="w-2.5 h-2.5 text-yellow-400 fill-current" />
        )}
      </div>
    </motion.div>
  );
}
