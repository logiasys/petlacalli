'use client';

import * as React from 'react';
import { Cloud, CloudOff } from 'lucide-react';
import { getLocalSyncMeta, loadSyncMeta, runSyncCycle, type SyncRuntimeMeta } from '@/modules/sync/client';

const STATUS_LABEL: Record<SyncRuntimeMeta['status'], string> = {
  idle: 'Idle',
  online: 'Online',
  syncing: 'Syncing',
  retrying: 'Retrying',
  offline: 'Offline',
  conflict: 'Conflict',
  error: 'Error',
};

function getTone(status: SyncRuntimeMeta['status'], hasQueue: boolean) {
  if (status === 'offline') return 'border-slate-300 bg-slate-100 text-slate-600 dark:border-white/10 dark:bg-white/5 dark:text-slate-300';
  if (status === 'error' || hasQueue) return 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200';
  if (status === 'conflict') return 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-400/20 dark:bg-amber-500/10 dark:text-amber-200';
  return 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-400/20 dark:bg-emerald-500/10 dark:text-emerald-200';
}

export function SyncStatusPill({ className = '' }: { className?: string }) {
  const [meta, setMeta] = React.useState<SyncRuntimeMeta>(() => loadSyncMeta());

  React.useEffect(() => {
    if (typeof window === 'undefined') return;

    const refresh = () => {
      void getLocalSyncMeta(navigator.onLine ? loadSyncMeta().status : 'offline').then(setMeta).catch(() => undefined);
    };

    refresh();
    const interval = window.setInterval(refresh, 15_000);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, []);

  const queueCount = meta.pendingCount + meta.failedCount;
  const hasQueue = queueCount > 0;

  return (
    <button
      type="button"
      onClick={() => {
        setMeta((previous) => ({ ...previous, status: hasQueue ? 'retrying' : 'syncing' }));
        void runSyncCycle({ forceFullPull: true }).then(setMeta).catch(() => undefined);
      }}
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${getTone(meta.status, hasQueue)} ${className}`}
      title={meta.lastSyncAt ? `Último sync: ${new Date(meta.lastSyncAt).toLocaleString()}` : 'Ejecutar sync local-first'}
      aria-label="Estado de sincronización local-first"
    >
      {meta.status === 'offline' ? <CloudOff className="h-3.5 w-3.5" /> : <Cloud className="h-3.5 w-3.5" />}
      <span>{STATUS_LABEL[meta.status]}</span>
      {hasQueue && <span className="rounded-full bg-white/80 px-1.5 py-0.5 text-[10px] dark:bg-black/20">{queueCount}</span>}
    </button>
  );
}
