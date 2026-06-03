'use client';

import * as React from 'react';
import { Pencil, Eraser, Undo2, Redo2, Trash2, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';

interface Stroke {
  points: [number, number][];
  color: string;
  width: number;
  tool: 'pen' | 'eraser';
}

interface SketchPadProps {
  width?: number;
  height?: number;
  initialData?: string; // JSON-serialized strokes
  onSave?: (data: string) => void;
  onClose?: () => void;
}

const COLORS = ['#ffffff', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899', '#06b6d4'];

export function SketchPad({ width = 600, height = 400, initialData, onSave, onClose }: SketchPadProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const isDrawingRef = React.useRef(false);
  const currentStrokeRef = React.useRef<Stroke | null>(null);
  const [tool, setTool] = React.useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = React.useState('#ffffff');
  const [strokeWidth, setStrokeWidth] = React.useState(3);
  const [isDrawing, setIsDrawing] = React.useState(false);
  const [strokes, setStrokes] = React.useState<Stroke[]>(() => {
    if (initialData) {
      try { return JSON.parse(initialData) as Stroke[]; } catch { return []; }
    }
    return [];
  });
  const [currentStroke, setCurrentStroke] = React.useState<Stroke | null>(null);
  const [undoneStrokes, setUndoneStrokes] = React.useState<Stroke[]>([]);

  React.useEffect(() => {
    if (!initialData) {
      setStrokes([]);
      currentStrokeRef.current = null;
      isDrawingRef.current = false;
      setUndoneStrokes([]);
      return;
    }

    try {
      setStrokes(JSON.parse(initialData) as Stroke[]);
      currentStrokeRef.current = null;
      isDrawingRef.current = false;
      setUndoneStrokes([]);
    } catch {
      setStrokes([]);
      currentStrokeRef.current = null;
      isDrawingRef.current = false;
      setUndoneStrokes([]);
    }
  }, [initialData]);

  // Redraw canvas whenever strokes change
  React.useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const allStrokes = currentStroke ? [...strokes, currentStroke] : strokes;
    for (const stroke of allStrokes) {
      if (stroke.points.length < 2) continue;
      ctx.beginPath();
      ctx.strokeStyle = stroke.tool === 'eraser' ? '#0f172a' : stroke.color;
      ctx.lineWidth = stroke.tool === 'eraser' ? stroke.width * 3 : stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.globalCompositeOperation = stroke.tool === 'eraser' ? 'destination-out' : 'source-over';
      ctx.moveTo(stroke.points[0][0], stroke.points[0][1]);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(stroke.points[i][0], stroke.points[i][1]);
      }
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }, [strokes, currentStroke]);

  React.useEffect(() => {
    currentStrokeRef.current = currentStroke;
  }, [currentStroke]);

  const getPos = (event: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return [0, 0];
    }

    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;

    return [
      (event.clientX - rect.left) * scaleX,
      (event.clientY - rect.top) * scaleY,
    ];
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);

    setIsDrawing(true);
    isDrawingRef.current = true;

    const position = getPos(event);
    const nextStroke = { points: [position], color, width: strokeWidth, tool } satisfies Stroke;

    currentStrokeRef.current = nextStroke;
    setCurrentStroke(nextStroke);
    setUndoneStrokes([]);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !currentStrokeRef.current) {
      return;
    }

    const position = getPos(event);
    setCurrentStroke((previousStroke) => {
      if (!previousStroke) {
        return null;
      }

      const nextStroke = {
        ...previousStroke,
        points: [...previousStroke.points, position],
      };

      currentStrokeRef.current = nextStroke;
      return nextStroke;
    });
  };

  const finishDrawing = (event?: React.PointerEvent<HTMLCanvasElement>) => {
    if (event?.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const strokeToSave = currentStrokeRef.current;
    if (strokeToSave && strokeToSave.points.length >= 2) {
      const newStrokes = [...strokes, strokeToSave];
      setStrokes(newStrokes);
      onSave?.(JSON.stringify(newStrokes));
    }

    currentStrokeRef.current = null;
    setCurrentStroke(null);
    setIsDrawing(false);
    isDrawingRef.current = false;
  };

  const undo = () => {
    if (strokes.length === 0) return;
    const last = strokes[strokes.length - 1];
    setStrokes(prev => prev.slice(0, -1));
    setUndoneStrokes(prev => [...prev, last]);
    const newStrokes = strokes.slice(0, -1);
    onSave?.(JSON.stringify(newStrokes));
  };

  const redo = () => {
    if (undoneStrokes.length === 0) return;
    const last = undoneStrokes[undoneStrokes.length - 1];
    setUndoneStrokes(prev => prev.slice(0, -1));
    const newStrokes = [...strokes, last];
    setStrokes(newStrokes);
    onSave?.(JSON.stringify(newStrokes));
  };

  const clearAll = () => {
    setStrokes([]);
    setUndoneStrokes([]);
    onSave?.(JSON.stringify([]));
  };

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    // Create a background version
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvas.width;
    exportCanvas.height = canvas.height;
    const ctx = exportCanvas.getContext('2d')!;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
    ctx.drawImage(canvas, 0, 0);
    const link = document.createElement('a');
    link.download = `sketch-${Date.now()}.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="nodrag nopan nowheel flex flex-col overflow-hidden rounded-xl border border-white/10 bg-slate-900">
      {/* Toolbar */}
      <div className="flex items-center gap-2 p-2 border-b border-white/10 bg-slate-800/50">
        <Button
          type="button"
          size="sm"
          variant={tool === 'pen' ? 'default' : 'ghost'}
          onClick={() => setTool('pen')}
          className={`h-7 px-2 ${tool === 'pen' ? 'bg-violet-600' : 'text-gray-400'}`}
        >
          <Pencil className="w-3.5 h-3.5" />
        </Button>
        <Button
          type="button"
          size="sm"
          variant={tool === 'eraser' ? 'default' : 'ghost'}
          onClick={() => setTool('eraser')}
          className={`h-7 px-2 ${tool === 'eraser' ? 'bg-violet-600' : 'text-gray-400'}`}
        >
          <Eraser className="w-3.5 h-3.5" />
        </Button>

        <div className="w-px h-5 bg-white/10 mx-1" />

        {/* Colors */}
        <div className="flex gap-1">
          {COLORS.map(c => (
            <button
              key={c}
              type="button"
              onClick={() => { setColor(c); setTool('pen'); }}
              className={`w-5 h-5 rounded-full border-2 transition-all ${color === c && tool === 'pen' ? 'border-white scale-110' : 'border-transparent hover:border-white/40'}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>

        <div className="w-px h-5 bg-white/10 mx-1" />

        {/* Stroke width */}
        <div className="flex items-center gap-2 w-24">
          <Slider
            value={[strokeWidth]}
            min={1}
            max={12}
            step={1}
            onValueChange={([v]) => setStrokeWidth(v)}
            className="w-full"
          />
          <span className="text-[10px] text-gray-400 w-4">{strokeWidth}</span>
        </div>

        <div className="w-px h-5 bg-white/10 mx-1" />

        <Button type="button" size="sm" variant="ghost" onClick={undo} disabled={strokes.length === 0} className="h-7 px-2 text-gray-400 hover:text-white">
          <Undo2 className="w-3.5 h-3.5" />
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={redo} disabled={undoneStrokes.length === 0} className="h-7 px-2 text-gray-400 hover:text-white">
          <Redo2 className="w-3.5 h-3.5" />
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={clearAll} className="h-7 px-2 text-gray-400 hover:text-red-400">
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={exportPng} className="h-7 px-2 text-gray-400 hover:text-white">
          <Download className="w-3.5 h-3.5" />
        </Button>

        {onClose && (
          <Button type="button" size="sm" variant="ghost" onClick={onClose} className="h-7 ml-auto text-[10px] text-gray-400 hover:text-white">
            Cerrar
          </Button>
        )}
      </div>

      {/* Canvas */}
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="nodrag nopan nowheel block cursor-crosshair touch-none bg-slate-950"
        style={{ width, height }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrawing}
        onPointerCancel={finishDrawing}
        onPointerLeave={finishDrawing}
        onContextMenu={(event) => event.preventDefault()}
      />
    </div>
  );
}
