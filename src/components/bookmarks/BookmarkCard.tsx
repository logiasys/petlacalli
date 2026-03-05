'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import { 
  ExternalLink, Star, Archive, Clock, MoreVertical, 
  Trash2, Edit2, Copy, FolderOpen, Tag, Eye, Share2,
  Bookmark as BookmarkIcon, Globe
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
import type { Bookmark } from '@/types';

interface BookmarkCardProps {
  bookmark: Bookmark;
  onEdit?: (bookmark: Bookmark) => void;
  onDelete?: (id: string) => void;
  onToggleFavorite?: (id: string, isFavorite: boolean) => void;
  onToggleArchive?: (id: string, isArchived: boolean) => void;
  onToggleReadLater?: (id: string, readLater: boolean) => void;
  viewMode?: 'grid' | 'list' | 'compact';
}

export function BookmarkCard({
  bookmark,
  onEdit,
  onDelete,
  onToggleFavorite,
  onToggleArchive,
  onToggleReadLater,
  viewMode = 'grid',
}: BookmarkCardProps) {
  const [isHovered, setIsHovered] = React.useState(false);
  const [imageError, setImageError] = React.useState(false);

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

  // Grid View - Optimizado para mejor uso de espacio
  if (viewMode === 'grid') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        whileHover={{ y: -2 }}
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
        className="group relative"
      >
        <Card className="relative overflow-hidden border-0 bg-slate-900/80 backdrop-blur-xl shadow-lg hover:shadow-2xl transition-all duration-300">
          {/* 3D Effect Border */}
          <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-violet-500/10 via-transparent to-cyan-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
          
          {/* Preview Image - Más pequeño */}
          <div className="relative h-24 bg-gradient-to-br from-slate-800 to-slate-700 overflow-hidden">
            {bookmark.image && !imageError ? (
              <img
                src={bookmark.image}
                alt={bookmark.title || 'Bookmark preview'}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                onError={() => setImageError(true)}
              />
            ) : (
              <div className="flex items-center justify-center h-full">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20 flex items-center justify-center">
                  <Globe className="w-5 h-5 text-violet-400/70" />
                </div>
              </div>
            )}
            
            {/* Overlay Actions */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isHovered ? 1 : 0 }}
              className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end justify-center pb-2"
            >
              <Button
                size="sm"
                variant="secondary"
                className="h-6 px-2 text-[10px] bg-white/90 hover:bg-white text-gray-900"
                onClick={() => window.open(bookmark.url, '_blank')}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                Abrir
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
                <div className="w-3.5 h-3.5 rounded bg-gradient-to-br from-violet-500/30 to-cyan-500/30" />
              )}
              <span className="text-[10px] text-gray-400 truncate">{domain}</span>
            </div>

            {/* Title */}
            <h3 className="font-medium text-xs line-clamp-2 leading-tight text-white">
              {bookmark.title || bookmark.url}
            </h3>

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
                  <Button variant="ghost" size="sm" className="h-5 w-5 p-0 hover:bg-white/10">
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

              <span className="text-[9px] text-gray-500">
                {new Date(bookmark.createdAt).toLocaleDateString()}
              </span>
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
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 20 }}
        onHoverStart={() => setIsHovered(true)}
        onHoverEnd={() => setIsHovered(false)}
      >
        <Card className="flex items-center gap-3 p-2.5 border-0 bg-slate-900/80 backdrop-blur-xl hover:shadow-lg transition-all duration-300 group">
          {/* Favicon */}
          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-slate-800 to-slate-700 flex items-center justify-center overflow-hidden flex-shrink-0">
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
              <Globe className="w-4 h-4 text-violet-400/50" />
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="font-medium text-sm truncate text-white">
                {bookmark.title || bookmark.url}
              </h3>
              {bookmark.isFavorite && (
                <Star className="w-3.5 h-3.5 text-yellow-400 fill-current flex-shrink-0" />
              )}
            </div>
            <p className="text-[10px] text-gray-400 truncate">{domain}</p>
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
          <div className="flex items-center gap-1 flex-shrink-0">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 w-7 p-0 hover:bg-white/10"
              onClick={() => window.open(bookmark.url, '_blank')}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-7 w-7 p-0 hover:bg-white/10">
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
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="group"
    >
      <div className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-white/5 transition-colors">
        {bookmark.favicon ? (
          <img src={bookmark.favicon} alt="" className="w-3.5 h-3.5 rounded" />
        ) : (
          <div className="w-3.5 h-3.5 rounded bg-gradient-to-br from-violet-500/20 to-cyan-500/20" />
        )}
        <a
          href={bookmark.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 text-xs truncate hover:text-violet-400 transition-colors text-gray-300"
        >
          {bookmark.title || bookmark.url}
        </a>
        {bookmark.isFavorite && (
          <Star className="w-2.5 h-2.5 text-yellow-400 fill-current" />
        )}
      </div>
    </motion.div>
  );
}
