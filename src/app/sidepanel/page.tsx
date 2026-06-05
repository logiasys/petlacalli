import Link from "next/link";
import {
  Archive,
  ExternalLink,
  Highlighter,
  LockKeyhole,
  PanelTop,
  Plus,
  Tags,
} from "lucide-react";
import { SyncStatusPill } from "@/components/sync/SyncStatusPill";

const quickFlows = [
  {
    href: "/quick-add?source=sidepanel",
    label: "Capturar recurso",
    description: "Guardar la URL activa o pegar una nueva entrada.",
    icon: Plus,
  },
  {
    href: "/floating?intent=move",
    label: "Mover o etiquetar",
    description:
      "Abrir la superficie flotante con colecciones, espacios y etiquetas.",
    icon: Tags,
  },
  {
    href: "/floating?intent=archive",
    label: "Archivar / leer luego",
    description:
      "Gestionar favoritos, read-later y archivado sin abrir el dashboard completo.",
    icon: Archive,
  },
  {
    href: "/floating?intent=secret",
    label: "Guardar secreto",
    description: "Activar el modo secreto con bóveda local-first.",
    icon: LockKeyhole,
  },
];

export default function SidepanelPage() {
  return (
    <main className="screen-shell min-h-screen p-4 text-slate-100">
      <div className="mx-auto flex min-h-[calc(100vh-2rem)] max-w-md flex-col gap-4">
        <section className="screen-panel p-4" aria-labelledby="sidepanel-title">
          <div className="flex items-start gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white/10 text-cyan-200"
              aria-hidden="true"
            >
              <PanelTop className="h-5 w-5" />
            </span>
            <div>
              <h1
                id="sidepanel-title"
                className="text-lg font-semibold text-white"
              >
                Petlacalli Panel
              </h1>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Vista compacta para capturar, mover, etiquetar, archivar,
                resaltar y guardar secretos desde el panel lateral.
              </p>
            </div>
          </div>
          <div className="mt-3">
            <SyncStatusPill />
          </div>
        </section>

        <section
          className="screen-panel grid gap-2 p-4"
          aria-labelledby="sidepanel-flows-title"
        >
          <h2
            id="sidepanel-flows-title"
            className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400"
          >
            Flujos rápidos
          </h2>
          {quickFlows.map((flow) => {
            const Icon = flow.icon;
            return (
              <Link
                key={flow.label}
                href={flow.href}
                className="group rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white transition hover:border-cyan-300/40 hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-cyan-300"
              >
                <span className="flex items-start gap-3">
                  <Icon
                    className="mt-0.5 h-4 w-4 text-cyan-200"
                    aria-hidden="true"
                  />
                  <span>
                    <span className="block font-semibold">{flow.label}</span>
                    <span className="mt-1 block text-xs leading-5 text-slate-400">
                      {flow.description}
                    </span>
                  </span>
                </span>
              </Link>
            );
          })}
        </section>

        <section
          className="screen-panel grid gap-2 p-4"
          aria-labelledby="sidepanel-navigation-title"
        >
          <h2
            id="sidepanel-navigation-title"
            className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-400"
          >
            Navegación
          </h2>
          <Link
            href="/"
            className="rounded-xl bg-white px-3 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-300"
          >
            Abrir app completa
          </Link>
          <Link
            href="/extension"
            className="inline-flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-cyan-300"
          >
            Guía de extensión
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/floating?intent=highlight"
            className="inline-flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-cyan-300"
          >
            Resaltar desde flotante
            <Highlighter className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </main>
  );
}
