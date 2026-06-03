import Link from 'next/link';

export default function ExtensionGuidePage() {
  return (
    <main className="screen-shell min-h-screen px-4 py-6 text-white md:px-6 md:py-10">
      <div className="mx-auto max-w-5xl space-y-6 md:space-y-8">
        <div className="space-y-3">
          <span className="inline-flex rounded-full border border-cyan-400/25 bg-cyan-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-cyan-200">
            Extension Beta
          </span>
          <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">Petlacalli Quick Save</h1>
          <p className="max-w-2xl text-sm leading-6 text-slate-300">
            Extension minima para guardar la pestana actual directamente en Petlacalli. Funciona ya para Chrome y Edge en modo local.
          </p>
        </div>

        <section className="screen-panel grid gap-4 p-5 md:grid-cols-[1.45fr_0.95fr] md:p-6">
          <div className="space-y-4">
            <h2 className="text-lg font-semibold text-white md:text-xl">Qué resuelve</h2>
            <ul className="space-y-2 text-sm leading-6 text-slate-300">
              <li>Guarda la pagina actual en tu biblioteca sin copiar y pegar.</li>
              <li>Permite ajustar titulo y etiquetas antes de enviar.</li>
              <li>Se conecta a tu instancia local o remota de Petlacalli.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-xs uppercase tracking-[0.18em] text-slate-400">Descarga</p>
            <div className="mt-3 flex flex-col gap-3">
              <Link
                href="/downloads/petlacalli-browser-extension.zip"
                className="rounded-xl bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-white"
              >
                Descargar ZIP
              </Link>
              <Link
                href="https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked"
                target="_blank"
                rel="noreferrer"
                className="rounded-xl border border-white/10 px-4 py-3 text-sm font-medium text-slate-200"
              >
                Ver instalacion local
              </Link>
            </div>
          </div>
        </section>

        <section className="grid gap-4 md:grid-cols-3">
          <article className="screen-panel p-5">
            <h2 className="text-base font-semibold text-white md:text-lg">1. Instala localmente</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">Carga la carpeta descomprimida con `Load unpacked` en Chrome o Edge.</p>
          </article>
          <article className="screen-panel p-5">
            <h2 className="text-base font-semibold text-white md:text-lg">2. Configura la URL</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">Apunta la extensión a tu instancia, por ejemplo `http://localhost:3001`.</p>
          </article>
          <article className="screen-panel p-5">
            <h2 className="text-base font-semibold text-white md:text-lg">3. Guarda al vuelo</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">Abre el popup de la extensión y guarda la pestaña actual con un clic.</p>
          </article>
        </section>

        <section className="rounded-2xl border border-amber-400/20 bg-amber-400/10 p-5 text-sm leading-6 text-amber-100">
          La instalación directa desde un sitio web no está permitida por Chrome, Edge, Firefox o Safari fuera de sus tiendas oficiales. Por eso aquí queda un ZIP funcional para carga local y una base clara para publicar después.
        </section>
      </div>
    </main>
  );
}
