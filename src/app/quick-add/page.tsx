"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Bookmark, Check, Loader2, X, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

function QuickAddContent() {
  const searchParams = useSearchParams();
  const [url, setUrl] = useState(searchParams.get("url") || "");
  const [title, setTitle] = useState(searchParams.get("title") || "");
  const [status, setStatus] = useState<
    "idle" | "loading" | "success" | "error" | "duplicate"
  >("idle");
  const [metadata, setMetadata] = useState<{
    title?: string;
    description?: string;
    image?: string;
    resourceType?: string;
    properties?: Record<string, string> | null;
  } | null>(null);

  useEffect(() => {
    if (url && !title) {
      fetch("/api/metadata?url=" + encodeURIComponent(url))
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.data) {
            setMetadata(data.data);
            if (!title && data.data.title) setTitle(data.data.title);
          }
        })
        .catch(() => {});
    }
  }, []);

  const handleSave = async () => {
    if (!url) return;
    setStatus("loading");
    try {
      const res = await fetch("/api/capture", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url,
          title: title || metadata?.title || url,
          description: metadata?.description || null,
          image: metadata?.image || null,
          resourceType: metadata?.resourceType || "link",
          properties: metadata?.properties || undefined,
          source: "quick-add",
        }),
      });
      const data = await res.json();
      if (data.success && !data.duplicate) {
        setStatus("success");
        setTimeout(() => window.close(), 1500);
      } else if (data.success && data.duplicate) {
        setStatus("duplicate");
      } else {
        setStatus("error");
      }
    } catch {
      setStatus("error");
    }
  };

  return (
    <div className="screen-shell flex min-h-screen items-center justify-center p-4">
      <div className="screen-panel w-full max-w-md overflow-hidden">
        <div className="flex items-center gap-3 border-b border-white/10 bg-white/5 p-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10">
            <Bookmark className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Guardar rápido</h1>
            <p className="text-xs text-slate-400">BookmarkVault</p>
          </div>
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto text-white/60 hover:text-white"
            onClick={() => window.close()}
            aria-label="Cerrar captura rápida"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="space-y-3 p-4">
          {metadata?.image && (
            <img
              src={metadata.image}
              alt={`Vista previa de ${metadata.title || title || "recurso"}`}
              className="w-full h-32 object-cover rounded-lg"
            />
          )}

          <div className="space-y-2">
            <label className="sr-only" htmlFor="quick-add-url">
              URL
            </label>
            <Input
              id="quick-add-url"
              aria-label="URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="URL"
              className="border-white/10 bg-white/5 text-sm text-white"
            />
            <label className="sr-only" htmlFor="quick-add-title">
              Título
            </label>
            <Input
              id="quick-add-title"
              aria-label="Título"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Título"
              className="border-white/10 bg-white/5 text-sm text-white"
            />
          </div>

          {metadata?.resourceType && metadata.resourceType !== "link" && (
            <Badge variant="secondary" className="bg-cyan-500/15 text-cyan-200">
              {metadata.resourceType}
            </Badge>
          )}

          {status === "success" && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-300">
              <Check className="w-4 h-4" /> Guardado correctamente
            </div>
          )}
          {status === "duplicate" && (
            <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
              <ExternalLink className="w-4 h-4" /> Ya existe este bookmark
            </div>
          )}
          {status === "error" && (
            <div className="flex items-center gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
              <X className="w-4 h-4" /> Error al guardar
            </div>
          )}

          <div className="flex gap-2">
            <Button
              onClick={handleSave}
              disabled={!url || status === "loading" || status === "success"}
              className="flex-1 bg-white text-slate-950 hover:bg-slate-100"
            >
              {status === "loading" ? (
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
              ) : (
                <Bookmark className="w-4 h-4 mr-2" />
              )}
              {status === "loading"
                ? "Guardando..."
                : status === "success"
                  ? "Guardado!"
                  : "Guardar"}
            </Button>
            <Button
              variant="outline"
              onClick={() => window.close()}
              className="border-white/10 bg-white/5 text-gray-300 hover:bg-white/10"
            >
              Cerrar
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function QuickAddPage() {
  return (
    <Suspense
      fallback={
        <div className="screen-shell flex min-h-screen items-center justify-center">
          <Loader2
            className="w-8 h-8 animate-spin text-violet-500"
            aria-label="Cargando captura rápida"
          />
        </div>
      }
    >
      <QuickAddContent />
    </Suspense>
  );
}
