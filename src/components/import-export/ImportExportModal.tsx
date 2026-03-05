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

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) resetState(); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-[500px] border-0 bg-gradient-to-br from-white/95 to-white/90 dark:from-gray-900/95 dark:to-gray-900/90 backdrop-blur-xl shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold bg-gradient-to-r from-violet-600 to-cyan-600 bg-clip-text text-transparent">
            Importar / Exportar
          </DialogTitle>
          <DialogDescription>
            Sincroniza tus bookmarks con otros navegadores y servicios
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
            {/* Source Selection */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'chrome', icon: Chrome, label: 'Chrome' },
                { id: 'firefox', icon: Globe, label: 'Firefox' },
                { id: 'safari', icon: Globe, label: 'Safari' },
                { id: 'unknown', icon: Globe, label: 'Otro' },
              ].map((source) => (
                <button
                  key={source.id}
                  onClick={() => setImportSource(source.id)}
                  className={`flex flex-col items-center gap-1 p-3 rounded-lg border-2 transition-all ${
                    importSource === source.id
                      ? 'border-violet-500 bg-violet-500/10'
                      : 'border-transparent bg-gray-100 dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  <source.icon className="w-5 h-5" />
                  <span className="text-xs">{source.label}</span>
                </button>
              ))}
            </div>

            {/* File Upload */}
            <div className="border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg p-6 text-center">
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
                <Upload className="w-10 h-10 text-gray-400" />
                <span className="text-sm text-gray-500">
                  {selectedFile ? selectedFile.name : 'Arrastra un archivo o haz clic para seleccionar'}
                </span>
                <span className="text-xs text-gray-400">
                  HTML, JSON o CSV
                </span>
              </label>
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
                  ¡Importados {result.imported} bookmarks! ({result.skipped} duplicados omitidos)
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
                className="w-full bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-700 hover:to-cyan-700"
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
                      ? 'border-violet-500 bg-violet-500/10'
                      : 'border-transparent bg-gray-100 dark:bg-gray-800 hover:border-gray-300 dark:hover:border-gray-600'
                  }`}
                >
                  <format.icon className="w-6 h-6" />
                  <span className="text-sm font-medium">{format.label}</span>
                  <span className="text-[10px] text-gray-500">{format.desc}</span>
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
            <div className="text-xs text-gray-500 bg-gray-100 dark:bg-gray-800 rounded-lg p-3">
              <p className="font-medium mb-1">Formato recomendado:</p>
              <ul className="space-y-1 list-disc list-inside">
                <li><strong>HTML</strong> - Para importar en cualquier navegador</li>
                <li><strong>JSON</strong> - Para respaldo completo o migración</li>
                <li><strong>CSV</strong> - Para análisis en Excel/Google Sheets</li>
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
                className="w-full bg-gradient-to-r from-violet-600 to-cyan-600 hover:from-violet-700 hover:to-cyan-700"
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
