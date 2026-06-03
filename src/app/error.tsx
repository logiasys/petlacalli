'use client';

import * as React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    const payload = {
      ts: new Date().toISOString(),
      level: 'error',
      event: 'ui.error-boundary',
      message: error.message,
      digest: error.digest || null,
    };
    console.error(JSON.stringify(payload));
  }, [error]);

  return (
    <html>
      <body className="min-h-screen bg-slate-950 text-white">
        <div className="mx-auto flex min-h-screen w-full max-w-3xl flex-col items-center justify-center gap-6 px-6 text-center">
          <div className="rounded-2xl border border-red-400/20 bg-red-500/10 p-4">
            <AlertTriangle className="h-8 w-8 text-red-300" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold">Algo salió mal</h1>
            <p className="text-sm text-slate-300">
              Ocurrió un error inesperado. Puedes reintentar sin perder tu sesión.
            </p>
          </div>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-2 text-sm text-white transition hover:bg-white/15"
          >
            <RefreshCw className="h-4 w-4" />
            Reintentar
          </button>
        </div>
      </body>
    </html>
  );
}
