'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  formatShortcutForDisplay,
  normalizeShortcut,
  shortcutRegistry,
  type ShortcutActionId,
  type ShortcutMap,
} from '@/lib/shortcuts';

interface ShortcutSettingsDialogProps {
  isMac: boolean;
  onOpenChange: (open: boolean) => void;
  onReset: () => void;
  onSave: (nextShortcuts: ShortcutMap) => void;
  open: boolean;
  shortcuts: ShortcutMap;
}

export function ShortcutSettingsDialog({
  isMac,
  onOpenChange,
  onReset,
  onSave,
  open,
  shortcuts,
}: ShortcutSettingsDialogProps) {
  const [drafts, setDrafts] = React.useState<ShortcutMap>(shortcuts);

  React.useEffect(() => {
    if (open) {
      setDrafts(shortcuts);
    }
  }, [open, shortcuts]);

  const handleChange = (actionId: ShortcutActionId, value: string) => {
    setDrafts((current) => ({
      ...current,
      [actionId]: value,
    }));
  };

  const handleSave = () => {
    const normalizedDrafts = shortcutRegistry.reduce((accumulator, definition) => {
      accumulator[definition.id] = normalizeShortcut(drafts[definition.id] || definition.defaultShortcut);
      return accumulator;
    }, {} as ShortcutMap);

    onSave(normalizedDrafts);
    onOpenChange(false);
  };

  const handleReset = () => {
    onReset();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl border border-white/10 bg-slate-950/95 text-white">
        <DialogHeader>
          <DialogTitle>Configurar shortcuts</DialogTitle>
          <DialogDescription className="text-slate-400">
            Usa formatos como `Mod+K`, `Mod+/`, `Shift+N` o `Alt+B`. `Mod` se traduce a{' '}
            {isMac ? '`Cmd` en macOS' : '`Ctrl` en Windows/Linux'}.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {shortcutRegistry.map((definition) => (
            <div
              key={definition.id}
              className="grid gap-2 rounded-xl border border-white/10 bg-white/5 p-4 md:grid-cols-[1.3fr_1fr]"
            >
              <div className="space-y-1">
                <Label htmlFor={definition.id} className="text-sm font-medium text-white">
                  {definition.label}
                </Label>
                <p className="text-xs text-slate-400">{definition.description}</p>
                <p className="text-[11px] text-slate-500">
                  Default: {formatShortcutForDisplay(definition.defaultShortcut, isMac)}
                </p>
              </div>
              <Input
                id={definition.id}
                value={drafts[definition.id]}
                onChange={(event) => handleChange(definition.id, event.target.value)}
                className="bg-slate-900/80 text-white"
              />
            </div>
          ))}
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row sm:justify-between">
          <Button type="button" variant="outline" onClick={handleReset}>
            Restablecer defaults
          </Button>
          <Button type="button" onClick={handleSave}>
            Guardar shortcuts
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
