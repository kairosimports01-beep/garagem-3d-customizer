import { Lightbulb, Orbit } from 'lucide-react';
import type { CameraPreset } from '../types/car';

export interface CameraBarProps {
  activeCamera: CameraPreset;
  autoRotate: boolean;
  lightsOn: boolean;
  onSelectCamera: (preset: CameraPreset) => void;
  onToggleAutoRotate: () => void;
  onToggleLights: () => void;
}

const CAMERA_OPTIONS: { id: CameraPreset; label: string }[] = [
  { id: 'front34', label: 'Frente 3/4' },
  { id: 'rear34', label: 'Traseira 3/4' },
  { id: 'front', label: 'Frente' },
  { id: 'rear', label: 'Traseira' },
  { id: 'side', label: 'Lateral' },
  { id: 'top', label: 'Topo' },
];

export function CameraBar({
  activeCamera,
  autoRotate,
  lightsOn,
  onSelectCamera,
  onToggleAutoRotate,
  onToggleLights,
}: CameraBarProps) {
  return (
    <div className="pointer-events-none fixed bottom-5 left-0 right-0 md:right-[370px] z-20 flex justify-center px-3">
      <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-white/10 bg-zinc-950/80 p-1.5 shadow-2xl backdrop-blur-xl">
        {/* Camera Angle Presets */}
        <div className="flex items-center gap-1">
          {CAMERA_OPTIONS.map((cam) => {
            const isActive = activeCamera === cam.id;
            return (
              <button
                key={cam.id}
                type="button"
                onClick={() => onSelectCamera(cam.id)}
                className={`whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-sky-500 text-white shadow-md shadow-sky-500/30'
                    : 'text-zinc-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                {cam.label}
              </button>
            );
          })}
        </div>

        {/* Divider */}
        <div className="mx-1 h-5 w-px shrink-0 bg-white/15" />

        {/* Auto-rotate 360 Toggle */}
        <button
          type="button"
          onClick={onToggleAutoRotate}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
            autoRotate
              ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
              : 'text-zinc-300 hover:bg-white/10 hover:text-white'
          }`}
          title="Alternar rotação automática 360°"
        >
          <Orbit className={`h-3.5 w-3.5 ${autoRotate ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Girar 360°</span>
        </button>

        {/* Headlights Toggle */}
        <button
          type="button"
          onClick={onToggleLights}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-1.5 text-xs font-medium transition-all cursor-pointer ${
            lightsOn
              ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40'
              : 'text-zinc-300 hover:bg-white/10 hover:text-white'
          }`}
          title="Ligar ou desligar faróis"
        >
          <Lightbulb className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Faróis</span>
        </button>
      </div>
    </div>
  );
}
