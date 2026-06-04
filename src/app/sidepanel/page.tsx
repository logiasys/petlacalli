import Link from 'next/link';
import { SyncStatusPill } from '@/components/sync/SyncStatusPill';

export default function SidepanelPage() {
  return (
    <main className="screen-shell min-h-screen p-4 text-slate-100">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-md flex-col gap-4">
        <div className="screen-panel p-4">
          <h1 className="text-lg font-semibold text-white">Petlacalli Panel</h1>
          <p className="mt-2 text-sm leading-6 text-slate-300">
            Vista compacta para guardar y organizar recursos desde el panel lateral del navegador.
          </p>
          <div className="mt-3">
            <SyncStatusPill />
          </div>
        </div>

        <div className="screen-panel grid gap-2 p-4">
          <Link href="/quick-add" className="rounded-xl bg-white px-3 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100">
            Captura rápida
          </Link>
          <Link href="/" className="rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white transition hover:bg-white/10">
            Abrir app completa
          </Link>
        </div>
      </div>
    </main>
  );
}
