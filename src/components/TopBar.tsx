import { useState } from 'react';
import { Camera, Car, Check, RotateCcw } from 'lucide-react';
import type { CarModelInfo } from '../types/car';

export interface TopBarProps {
  currentModel: CarModelInfo;
  bodyColor: string;
  onScreenshot: () => void;
  onReset: () => void;
}

export function TopBar({
  currentModel,
  bodyColor,
  onScreenshot,
  onReset,
}: TopBarProps) {
  const [captured, setCaptured] = useState(false);

  const handlePhoto = () => {
    onScreenshot();
    setCaptured(true);
    window.setTimeout(() => setCaptured(false), 1600);
  };

  return (
    <header className="pointer-events-none fixed top-4 left-4 right-4 md:right-[386px] z-20 flex flex-wrap items-center justify-between gap-3">
      {/* Brand + Current Model Badge */}
      <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/10 bg-zinc-950/75 px-3.5 py-2.5 shadow-2xl backdrop-blur-xl">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/25">
          <Car className="h-5 w-5" />
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold tracking-tight text-white">
              Garagem 3D
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-zinc-200">
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/30"
                style={{ backgroundColor: bodyColor }}
              />
              {currentModel.name} &bull; {currentModel.year}
            </span>
          </div>
          <p className="text-[11px] text-zinc-400">
            <span className="sm:hidden">
              {currentModel.name} &bull; {currentModel.year}
            </span>
            <span className="hidden sm:inline">
              Arraste para girar &bull; Scroll para zoom
            </span>
          </p>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          onClick={handlePhoto}
          className="flex items-center gap-2 rounded-xl border border-white/10 bg-zinc-950/75 px-3.5 py-2 text-xs font-semibold text-zinc-100 shadow-xl backdrop-blur-xl transition-all hover:border-sky-400/40 hover:bg-zinc-900/90 hover:text-white active:scale-95 cursor-pointer"
          title="Salvar foto em PNG"
        >
          {captured ? (
            <>
              <Check className="h-4 w-4 text-emerald-400" />
              <span className="text-emerald-300">Foto salva!</span>
            </>
          ) : (
            <>
              <Camera className="h-4 w-4 text-sky-400" />
              <span className="hidden sm:inline">Tirar Foto (PNG)</span>
              <span className="sm:hidden">Foto</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-zinc-950/75 px-3 py-2 text-xs font-semibold text-zinc-300 shadow-xl backdrop-blur-xl transition-all hover:border-white/25 hover:bg-zinc-900/90 hover:text-white active:scale-95 cursor-pointer"
          title="Restaurar configuração padrão"
        >
          <RotateCcw className="h-4 w-4" />
          <span className="hidden sm:inline">Resetar</span>
        </button>
      </div>
    </header>
  );
}
