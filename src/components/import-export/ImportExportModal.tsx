'use client';

import * as React from 'react';
import { motion } from 'framer-motion';
import {
  Upload,
  Download,
  FileJson,
  FileText,
  FileSpreadsheet,
  Chrome,
  Globe,
  Check,
  Loader2,
  AlertCircle,
  Info,
  FolderOpen,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface ImportExportModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (file: File, source: string, createCollections: boolean) => Promise<{ imported: number; skipped: number }>;
  onExport: (format: 'html' | 'json' | 'csv', includeTags: boolean, includeNotes: boolean) => Promise<void>;
}

export function ImportExportModal({
  open,
  onOpenChange,
  onImport,
  onExport,
}: ImportExportModalProps) {
  const [activeTab, setActiveTab] = React.useState('import');
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [result, setResult] = React.useState<{ imported: number; skipped: number } | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  // Import state
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [importSource, setImportSource] = React.useState('unknown');
  const [createCollections, setCreateCollections] = React.useState(true);
  const [detectedBrowser, setDetectedBrowser] = React.useState<'chrome' | 'firefox' | 'safari' | 'edge' | 'unknown'>('unknown');
  const [integrationUrl, setIntegrationUrl] = React.useState('');
  const [integrationResult, setIntegrationResult] = React.useState<{ imported: number; skipped: number; total: number; sourceType: string } | null>(null);

  // Export state
  const [exportFormat, setExportFormat] = React.useState<'html' | 'json' | 'csv'>('html');
  const [includeTags, setIncludeTags] = React.useState(true);
  const [includeNotes, setIncludeNotes] = React.useState(true);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setResult(null);
      setError(null);

      // Detect source from filename
      const name = file.name.toLowerCase();
      if (name.includes('chrome')) setImportSource('chrome');
      else if (name.includes('firefox')) setImportSource('firefox');
      else if (name.includes('safari')) setImportSource('safari');
      else if (name.includes('edge')) setImportSource('edge');
      else setImportSource('unknown');
    }
  };

  const handleImport = async () => {
    if (!selectedFile) return;

    setIsProcessing(true);
    setError(null);
    try {
      const importResult = await onImport(selectedFile, importSource, createCollections);
      setResult(importResult);
      setSelectedFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al importar');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleIntegrationImport = async () => {
    if (!integrationUrl.trim()) return;
    setIsProcessing(true);
    setError(null);
    setResult(null);
    setIntegrationResult(null);
    try {
      const response = await fetch('/api/integrations/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: integrationUrl.trim() }),
      });
      const payload = (await response.json()) as {
        success?: boolean;
        error?: string;
        data?: { imported: number; skipped: number; total: number; sourceType: string };
      };
      if (!payload.success || !payload.data) {
        throw new Error(payload.error || 'No fue posible importar desde la URL');
      }
      setIntegrationResult(payload.data);
      setIntegrationUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al importar integración');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleExport = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      await onExport(exportFormat, includeTags, includeNotes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al exportar');
    } finally {
      setIsProcessing(false);
    }
  };

  const resetState = () => {
    setSelectedFile(null);
    setResult(null);
    setError(null);
  };

  React.useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();

    if (/edg/.test(userAgent)) {
      setDetectedBrowser('edge');
      setImportSource((current) => (current === 'unknown' ? 'edge' : current));
      return;
    }

    if (/firefox|fxios/.test(userAgent)) {
      setDetectedBrowser('firefox');
      setImportSource((current) => (current === 'unknown' ? 'firefox' : current));
      return;
    }

    if (/safari/.test(userAgent) && !/chrome|chromium|crios|edg/.test(userAgent)) {
      setDetectedBrowser('safari');
      setImportSource((current) => (current === 'unknown' ? 'safari' : current));
      return;
    }

    if (/chrome|chromium|crios/.test(userAgent)) {
      setDetectedBrowser('chrome');
      setImportSource((current) => (current === 'unknown' ? 'chrome' : current));
      return;
    }

    setDetectedBrowser('unknown');
  }, []);

  const browserInstructions: Record<string, string> = {
    chrome: 'Chrome: abre el Administrador de marcadores, usa Exportar marcadores y selecciona el archivo HTML aqui.',
    firefox: 'Firefox: abre Marcadores > Administrar marcadores > Importar y respaldar > Exportar marcadores a HTML.',
    safari: 'Safari: usa Archivo > Exportar > Marcadores o exporta desde la app Marcadores en macOS.',
    edge: 'Edge: abre Favoritos > Administrar favoritos > Exportar favoritos y selecciona el HTML aqui.',
    unknown: 'Selecciona el navegador origen y luego carga un archivo HTML, JSON o CSV de exportacion.',
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) resetState(); onOpenChange(o); }}>
      <DialogContent className="w-[min(96vw,72rem)] max-h-[92vh] overflow-hidden border border-slate-200 bg-white text-slate-900 shadow-2xl backdrop-blur-xl dark:border-white/10 dark:bg-slate-950 dark:text-white sm:max-w-6xl xl:max-w-[72rem]">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-slate-900 dark:text-white">
            Importar / Exportar
          </DialogTitle>
          <DialogDescription className="text-slate-600 dark:text-slate-300">
            Importa marcadores legados y exporta recursos con compatibilidad de navegador o respaldo nativo de Petlacalli
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-4">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="import" className="gap-2">
              <Upload className="w-4 h-4" />
              Importar
            </TabsTrigger>
            <TabsTrigger value="export" className="gap-2">
              <Download className="w-4 h-4" />
              Exportar
            </TabsTrigger>
          </TabsList>

          {/* Import Tab */}
          <TabsContent value="import" className="space-y-4 mt-4">
            <Alert className="border-cyan-200 bg-cyan-50 text-cyan-950 dark:border-cyan-500/20 dark:bg-cyan-500/10 dark:text-cyan-100">
              <Info className="w-4 h-4 text-cyan-600 dark:text-cyan-300" />
              <AlertDescription>
                Detecte este navegador: <strong className="capitalize">{detectedBrowser === 'unknown' ? 'otro' : detectedBrowser}</strong>. {browserInstructions[detectedBrowser]}
              </AlertDescription>
            </Alert>

            <div className="rounded-lg border border-violet-200 bg-violet-50/80 p-3 text-xs text-violet-950 dark:border-violet-400/20 dark:bg-violet-500/10 dark:text-violet-100">
              Si quieres guardar paginas sin exportar archivos, ya hay una extension minima disponible. <a href="/extension" target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2">Abrir guia e instalacion</a>.
            </div>

            <div className="rounded-lg border border-cyan-200 bg-cyan-50/70 p-3 dark:border-cyan-400/20 dark:bg-cyan-500/10">
              <p className="text-xs font-medium text-cyan-900 dark:text-cyan-100">Importar desde integración (YouTube/RSS/URL)</p>
              <div className="mt-2 flex gap-2">
                <input
                  value={integrationUrl}
                  onChange={(event) => setIntegrationUrl(event.target.value)}
                  placeholder="https://www.youtube.com/feeds/videos.xml?... o feed RSS"
                  className="h-9 w-full rounded-md border border-cyan-300/60 bg-white px-3 text-sm text-slate-900 outline-none dark:border-cyan-300/20 dark:bg-slate-900 dark:text-slate-100"
                />
                <Button
                  type="button"
                  onClick={handleIntegrationImport}
                  disabled={isProcessing || !integrationUrl.trim()}
                  className="bg-cyan-600 hover:bg-cyan-700 text-white"
                >
                  {isProcessing ? 'Importando...' : 'Importar URL'}
                </Button>
              </div>
              {integrationResult ? (
                <p className="mt-2 text-xs text-cyan-900 dark:text-cyan-100">
                  {integrationResult.sourceType.toUpperCase()}: importados {integrationResult.imported}, omitidos {integrationResult.skipped}, total {integrationResult.total}.
                </p>
              ) : null}
            </div>

            {/* Source Selection */}
            <div className="grid grid-cols-5 gap-2">
              {[
                { id: 'chrome', icon: Chrome, label: 'Chrome' },
                { id: 'firefox', icon: Globe, label: 'Firefox' },
                { id: 'safari', icon: Globe, label: 'Safari' },
                { id: 'edge', icon: Globe, label: 'Edge' },
                { id: 'unknown', icon: Globe, label: 'Otro' },
              ].map((source) => (
                <button
                  key={source.id}
                  onClick={() => setImportSource(source.id)}
                  className={`flex flex-col items-center gap-1 p-3 rounded-lg border-2 transition-all ${
                    importSource === source.id
                      ? 'border-violet-500 bg-violet-500/10 text-slate-950 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 dark:border-transparent dark:bg-gray-800 dark:text-slate-100 dark:hover:border-gray-600'
                  }`}
                >
                  <source.icon className="w-5 h-5" />
                  <span className="text-xs">{source.label}</span>
                </button>
              ))}
            </div>

            {/* File Upload */}
            <div className="border-2 border-dashed border-slate-300 dark:border-gray-700 rounded-lg p-6 text-center bg-white/70 dark:bg-transparent">
              <input
                type="file"
                id="file-upload"
                className="hidden"
                accept=".html,.htm,.json,.csv"
                onChange={handleFileSelect}
              />
              <label
                htmlFor="file-upload"
                className="cursor-pointer flex flex-col items-center gap-2"
              >
                <Upload className="w-10 h-10 text-slate-400 dark:text-gray-400" />
                <span className="text-sm text-slate-700 dark:text-slate-200">
                  {selectedFile ? selectedFile.name : 'Arrastra un archivo o haz clic para seleccionar'}
                </span>
                <span className="text-xs text-slate-500 dark:text-gray-400">
                  HTML, JSON o CSV
                </span>
              </label>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white/80 p-3 text-xs text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-300">
              <div className="flex items-start gap-2">
                <FolderOpen className="mt-0.5 h-4 w-4 text-violet-500" />
                <p>
                  Si activas <strong>Crear colecciones desde carpetas</strong>, la importacion conserva la jerarquia de carpetas del archivo exportado.
                </p>
              </div>
            </div>

            {/* Options */}
            <div className="flex items-center justify-between">
              <Label htmlFor="create-collections">Crear colecciones desde carpetas</Label>
              <Switch
                id="create-collections"
                checked={createCollections}
                onCheckedChange={setCreateCollections}
              />
            </div>

            {/* Result */}
            {result && (
              <Alert className="bg-green-500/10 border-green-500/20">
                <Check className="w-4 h-4 text-green-500" />
                <AlertDescription className="text-green-700 dark:text-green-300">
                  Importados {result.imported} recursos. {result.skipped} duplicados fueron omitidos.
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="w-4 h-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button
                onClick={handleImport}
                disabled={!selectedFile || isProcessing}
                className="w-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
              >
                {isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Upload className="w-4 h-4 mr-2" />
                )}
                Importar
              </Button>
            </DialogFooter>
          </TabsContent>

          {/* Export Tab */}
          <TabsContent value="export" className="space-y-4 mt-4">
            {/* Format Selection */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'html', icon: FileText, label: 'HTML', desc: 'Netscape Format' },
                { id: 'json', icon: FileJson, label: 'JSON', desc: 'Full Data' },
                { id: 'csv', icon: FileSpreadsheet, label: 'CSV', desc: 'Spreadsheet' },
              ].map((format) => (
                <button
                  key={format.id}
                  onClick={() => setExportFormat(format.id as 'html' | 'json' | 'csv')}
                  className={`flex flex-col items-center gap-1 p-4 rounded-lg border-2 transition-all ${
                    exportFormat === format.id
                      ? 'border-violet-500 bg-violet-500/10 text-slate-950 dark:text-white'
                      : 'border-slate-200 bg-white text-slate-800 hover:border-slate-300 dark:border-transparent dark:bg-gray-800 dark:text-slate-100 dark:hover:border-gray-600'
                  }`}
                >
                  <format.icon className="w-6 h-6" />
                  <span className="text-sm font-medium">{format.label}</span>
                  <span className="text-[10px] text-slate-500 dark:text-gray-400">{format.desc}</span>
                </button>
              ))}
            </div>

            {/* Options */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="include-tags">Incluir etiquetas</Label>
                <Switch
                  id="include-tags"
                  checked={includeTags}
                  onCheckedChange={setIncludeTags}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="include-notes">Incluir notas personales</Label>
                <Switch
                  id="include-notes"
                  checked={includeNotes}
                  onCheckedChange={setIncludeNotes}
                />
              </div>
            </div>

            {/* Help Text */}
            <div className="text-xs text-slate-600 bg-slate-100 dark:bg-gray-800 dark:text-slate-300 rounded-lg p-3">
              <p className="font-medium mb-1">Formato recomendado:</p>
              <ul className="space-y-1 list-disc list-inside">
                <li><strong>HTML</strong> - Compatibilidad con cualquier navegador o gestor clásico de marcadores</li>
                <li><strong>JSON</strong> - Respaldo completo de recursos con tipo, estado y metadata enriquecida</li>
                <li><strong>CSV</strong> - Intercambio y análisis en Excel/Google Sheets con semántica básica de recurso</li>
              </ul>
            </div>

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="w-4 h-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <DialogFooter>
              <Button
                onClick={handleExport}
                disabled={isProcessing}
                className="w-full bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-100"
              >
                {isProcessing ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Download className="w-4 h-4 mr-2" />
                )}
                Exportar
              </Button>
            </DialogFooter>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
