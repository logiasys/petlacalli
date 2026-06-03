'use client';

import * as React from 'react';
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from '@/components/ui/command';
import {
  formatShortcutForDisplay,
  shortcutRegistry,
  type ShortcutActionId,
  type ShortcutMap,
} from '@/lib/shortcuts';

interface AppCommandPaletteProps {
  isMac: boolean;
  onOpenChange: (open: boolean) => void;
  onRunAction: (actionId: ShortcutActionId) => void;
  onOpenShortcutsSettings: () => void;
  open: boolean;
  shortcuts: ShortcutMap;
}

export function AppCommandPalette({
  isMac,
  onOpenChange,
  onRunAction,
  onOpenShortcutsSettings,
  open,
  shortcuts,
}: AppCommandPaletteProps) {
  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Paleta de comandos"
      description="Busca una accion para ejecutarla"
      className="max-w-2xl border border-white/10 bg-slate-950/95 text-white"
    >
      <CommandInput
        placeholder="Buscar acciones, vistas o atajos..."
        className="text-white placeholder:text-slate-400"
      />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>No se encontro ninguna accion.</CommandEmpty>

        <CommandGroup heading="Acciones">
          {shortcutRegistry.map((definition) => (
            <CommandItem
              key={definition.id}
              value={`${definition.label} ${definition.description}`}
              onSelect={() => onRunAction(definition.id)}
              className="text-slate-100"
            >
              <div className="flex flex-col gap-0.5">
                <span>{definition.label}</span>
                <span className="text-xs text-slate-400">{definition.description}</span>
              </div>
              <CommandShortcut>
                {formatShortcutForDisplay(shortcuts[definition.id], isMac)}
              </CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>

        <CommandGroup heading="Configuracion">
          <CommandItem
            value="Configurar shortcuts atajos teclado"
            onSelect={onOpenShortcutsSettings}
            className="text-slate-100"
          >
            <div className="flex flex-col gap-0.5">
              <span>Configurar shortcuts</span>
              <span className="text-xs text-slate-400">
                Cambia atajos de teclado para esta maquina.
              </span>
            </div>
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
