'use client';

import * as React from 'react';
import { Clock3, FolderKanban, Heart, LayoutGrid, Sparkles, Tag, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Collection, Resource, Tag as ResourceTag } from '@/types';
import { resourceKindLabel } from '@/modules/resources/domain';

interface ResourceDashboardProps {
  resources: Resource[];
  collections: Collection[];
  tags: ResourceTag[];
  onOpenResource?: (resource: Resource) => void;
  onOpenCollection?: (collectionId: string | null) => void;
}

type OpsView = 'inbox' | 'recent' | 'favorites' | 'pending';

function formatRelativeDate(value: Date) {
  const deltaHours = Math.round((Date.now() - value.getTime()) / (1000 * 60 * 60));
  if (deltaHours <= 1) return 'hace un momento';
  if (deltaHours < 24) return `hace ${deltaHours} h`;
  const deltaDays = Math.round(deltaHours / 24);
  return `hace ${deltaDays} d`;
}

function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
}) {
  return (
    <div className="screen-panel p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] uppercase tracking-[0.24em] text-slate-400">{title}</p>
          <p className="mt-3 text-3xl font-semibold text-white">{value}</p>
          <p className="mt-2 text-sm text-slate-400">{hint}</p>
        </div>
        <div className={`rounded-2xl border px-3 py-3 ${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

export function ResourceDashboard({
  resources,
  collections,
  tags,
  onOpenResource,
  onOpenCollection,
}: ResourceDashboardProps) {
  const [opsView, setOpsView] = React.useState<OpsView>('inbox');
  const recentResources = React.useMemo(
    () =>
      [...resources]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 6),
    [resources]
  );

  const favoriteResources = React.useMemo(
    () => resources.filter((resource) => resource.isFavorite).slice(0, 5),
    [resources]
  );

  const queueResources = React.useMemo(
    () => resources.filter((resource) => resource.readLater).slice(0, 5),
    [resources]
  );

  const topTags = React.useMemo(() => {
    const usage = new Map<string, { tag: ResourceTag; count: number }>();
    for (const resource of resources) {
      for (const tag of resource.tags) {
        const current = usage.get(tag.id);
        usage.set(tag.id, {
          tag,
          count: (current?.count || 0) + 1,
        });
      }
    }
    return [...usage.values()].sort((a, b) => b.count - a.count).slice(0, 8);
  }, [resources]);

  const orphanResources = React.useMemo(
    () => resources.filter((resource) => !resource.collectionId && !resource.isArchived).slice(0, 5),
    [resources]
  );

  const inboxResources = React.useMemo(
    () =>
      resources
        .filter((resource) => !resource.isArchived && (!resource.collectionId || resource.tags.length === 0))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()),
    [resources]
  );

  const opsResources = React.useMemo(() => {
    if (opsView === 'recent') {
      return [...resources]
        .filter((resource) => !resource.isArchived)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }
    if (opsView === 'favorites') {
      return resources.filter((resource) => resource.isFavorite && !resource.isArchived);
    }
    if (opsView === 'pending') {
      return resources.filter((resource) => resource.readLater && !resource.isArchived);
    }
    return inboxResources;
  }, [opsView, resources, inboxResources]);

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 p-4 md:p-6">
        <section className="screen-panel-strong relative overflow-hidden p-6 md:p-7">
          <div className="absolute inset-x-0 top-0 h-px bg-white/10" />
          <div className="relative grid gap-6 lg:grid-cols-[1.7fr_1fr]">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-3 py-1 text-xs uppercase tracking-[0.24em] text-emerald-200">
                <Sparkles className="h-3.5 w-3.5" />
                Resource Hub
              </div>
              <h2 className="mt-4 max-w-2xl text-3xl font-semibold tracking-tight text-white md:text-4xl">
                Un tablero vivo para volver a tus recursos sin reabrir diez pestañas.
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
                Petlacalli ya puede centralizar recientes, favoritos, lectura pendiente y material sin clasificar
                desde una sola vista operativa.
              </p>
            </div>
            <div className="screen-panel grid gap-3 p-4">
              <div className="flex items-center justify-between text-sm text-slate-300">
                <span>Recursos activos</span>
                <span className="font-semibold text-white">{resources.filter((resource) => !resource.isArchived).length}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-300">
                <span>Colecciones</span>
                <span className="font-semibold text-white">{collections.length}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-300">
                <span>Etiquetas en uso</span>
                <span className="font-semibold text-white">{topTags.length || tags.length}</span>
              </div>
              <div className="h-px bg-white/10" />
              <div className="text-xs text-slate-400">
                Vista inicial para convertir el canvas en un dashboard operativo y no solo visual.
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Recientes"
            value={String(recentResources.length)}
            hint="Actualizados más recientemente"
            icon={Clock3}
            tone="border-cyan-400/20 bg-cyan-400/10 text-cyan-200"
          />
          <StatCard
            title="Favoritos"
            value={String(resources.filter((resource) => resource.isFavorite).length)}
            hint="Marcados para acceso rápido"
            icon={Heart}
            tone="border-rose-400/20 bg-rose-400/10 text-rose-200"
          />
          <StatCard
            title="Leer Después"
            value={String(resources.filter((resource) => resource.readLater).length)}
            hint="Pendientes de revisión"
            icon={LayoutGrid}
            tone="border-amber-400/20 bg-amber-400/10 text-amber-200"
          />
          <StatCard
            title="Sin Clasificar"
            value={String(resources.filter((resource) => !resource.collectionId && !resource.isArchived).length)}
            hint="Listos para organizar"
            icon={TriangleAlert}
            tone="border-violet-400/20 bg-violet-400/10 text-violet-200"
          />
        </section>

        <section className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
          <div className="screen-panel p-4">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">Recursos recientes</h3>
                <p className="text-sm text-slate-400">Lo último que tocaste o capturaste</p>
              </div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              {recentResources.map((resource) => (
                <button
                  key={resource.id}
                  onClick={() => onOpenResource?.(resource)}
                  className="group rounded-2xl border border-white/10 bg-slate-950/70 p-4 text-left transition hover:border-emerald-300/30 hover:bg-slate-950/90"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium text-white line-clamp-2">
                        {resource.title || resource.url}
                      </p>
                      <p className="mt-2 text-xs text-slate-400">{formatRelativeDate(new Date(resource.updatedAt))}</p>
                    </div>
                    {resource.resourceType && (
                      <Badge className="border-white/10 bg-white/10 text-[10px] text-slate-200">
                        {resourceKindLabel(resource.resourceType)}
                      </Badge>
                    )}
                  </div>
                  {resource.description && (
                    <p className="mt-3 line-clamp-2 text-sm text-slate-300">{resource.description}</p>
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4">
            <div className="screen-panel p-4">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">Favoritos y cola</h3>
                  <p className="text-sm text-slate-400">Dos vistas operativas rápidas</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center gap-2 text-sm text-slate-300">
                    <Heart className="h-4 w-4 text-rose-300" />
                    Favoritos
                  </div>
                  <div className="space-y-2">
                    {favoriteResources.map((resource) => (
                      <button
                        key={resource.id}
                        onClick={() => onOpenResource?.(resource)}
                        className="block w-full rounded-2xl border border-white/10 bg-slate-950/60 px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-slate-950/90"
                      >
                        {resource.title || resource.url}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 flex items-center gap-2 text-sm text-slate-300">
                    <Clock3 className="h-4 w-4 text-amber-300" />
                    Leer después
                  </div>
                  <div className="space-y-2">
                    {queueResources.map((resource) => (
                      <button
                        key={resource.id}
                        onClick={() => onOpenResource?.(resource)}
                        className="block w-full rounded-2xl border border-white/10 bg-slate-950/60 px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-slate-950/90"
                      >
                        {resource.title || resource.url}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

          <div className="screen-panel p-4">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-white">Mapa de organización</h3>
                  <p className="text-sm text-slate-400">Acceso por carpeta y etiquetas dominantes</p>
                </div>
              </div>
              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center gap-2 text-sm text-slate-300">
                    <FolderKanban className="h-4 w-4 text-emerald-300" />
                    Colecciones
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {collections.slice(0, 8).map((collection) => (
                      <Button
                        key={collection.id}
                        variant="ghost"
                        size="sm"
                        onClick={() => onOpenCollection?.(collection.id)}
                      className="rounded-full border border-white/10 bg-slate-950/60 text-slate-200 hover:bg-slate-950/90"
                      >
                        {collection.name}
                      </Button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 flex items-center gap-2 text-sm text-slate-300">
                    <Tag className="h-4 w-4 text-cyan-300" />
                    Etiquetas top
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {topTags.map(({ tag, count }) => (
                      <Badge
                        key={tag.id}
                        className="rounded-full border border-white/10 bg-slate-950/60 px-3 py-1 text-slate-200"
                      >
                        {tag.name} · {count}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-sm text-slate-300">Pendientes de clasificar</div>
                  <div className="space-y-2">
                    {orphanResources.map((resource) => (
                      <button
                        key={resource.id}
                        onClick={() => onOpenResource?.(resource)}
                      className="block w-full rounded-2xl border border-dashed border-white/15 bg-slate-950/60 px-3 py-2 text-left text-sm text-slate-200 transition hover:bg-slate-950/90"
                      >
                        {resource.title || resource.url}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="screen-panel p-4">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-white">Bandeja operativa</h3>
              <p className="text-sm text-slate-400">Inbox, recientes, favoritos y pendientes en una sola cola</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'inbox', label: 'Inbox', count: inboxResources.length },
                { id: 'recent', label: 'Recientes', count: recentResources.length },
                { id: 'favorites', label: 'Favoritos', count: favoriteResources.length },
                { id: 'pending', label: 'Pendientes', count: queueResources.length },
              ].map((item) => (
                <Button
                  key={item.id}
                  variant="ghost"
                  size="sm"
                  onClick={() => setOpsView(item.id as OpsView)}
                  className={`rounded-full border ${
                    opsView === item.id
                      ? 'border-emerald-300/40 bg-emerald-500/15 text-emerald-100'
                      : 'border-white/10 bg-slate-950/60 text-slate-300'
                  }`}
                >
                  {item.label} ({item.count})
                </Button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {opsResources.slice(0, 12).map((resource) => (
              <button
                key={resource.id}
                onClick={() => onOpenResource?.(resource)}
                className="rounded-2xl border border-white/10 bg-slate-950/70 p-3 text-left transition hover:border-cyan-300/30 hover:bg-slate-950/90"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="line-clamp-1 text-sm font-medium text-white">{resource.title || resource.url}</p>
                  {resource.resourceType && (
                    <Badge className="border-white/10 bg-white/10 text-[10px] text-slate-200">
                      {resourceKindLabel(resource.resourceType)}
                    </Badge>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-xs text-slate-400">
                  {resource.description || resource.url}
                </p>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
