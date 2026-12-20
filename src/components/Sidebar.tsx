import { useState } from 'react';
import {
  Car,
  Check,
  Disc,
  Paintbrush,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BODY_COLORS,
  CAR_MODELS,
  PRESETS,
  WRAP_FINISH_OPTIONS,
  WRAP_ZONES_META,
} from '../data/presets';
import type {
  CarCustomization,
  CarModelId,
  CarPreset,
  WheelStyle,
  WrapFinish,
  WrapZone,
} from '../types/car';

export interface SidebarProps {
  config: CarCustomization;
  isOpen: boolean;
  onClose: () => void;
  onChange: (updater: (prev: CarCustomization) => CarCustomization) => void;
  onApplyPreset: (preset: CarPreset) => void;
}

type TabId = 'models' | 'paint' | 'wheels' | 'details';

const TABS: { id: TabId; label: string; icon: typeof Car }[] = [
  { id: 'models', label: 'Modelos', icon: Car },
  { id: 'paint', label: 'Pintura', icon: Paintbrush },
  { id: 'wheels', label: 'Rodas', icon: Disc },
  { id: 'details', label: 'Detalhes', icon: SlidersHorizontal },
];

const BODY_FINISHES: { id: CarCustomization['bodyFinish']; label: string }[] = [
  { id: 'gloss', label: 'Brilhante' },
  { id: 'metallic', label: 'Metálico' },
  { id: 'pearl', label: 'Perolizado' },
  { id: 'matte', label: 'Fosco' },
];

const WHEEL_STYLES: { id: WheelStyle; name: string; subtitle: string }[] = [
  { id: 'vw-5spoke', name: 'VW 5 Raios', subtitle: 'Clássica esportiva' },
  { id: 'bbs-mesh', name: 'BBS Multi-Raios', subtitle: 'Malha racing' },
  { id: 'orbital', name: 'VW Orbital', subtitle: 'Ícone Volkswagen' },
  { id: 'concave-sport', name: 'Concave Sport', subtitle: ' Côncava moderna' },
];

const WHEEL_COLORS = [
  { name: 'Prata', hex: '#cbd5e1' },
  { name: 'Grafite', hex: '#4b5563' },
  { name: 'Preto Brilhante', hex: '#18181b' },
  { name: 'Bronze', hex: '#926c47' },
  { name: 'Dourado', hex: '#ca9a3b' },
  { name: 'Branco', hex: '#f1f5f9' },
];

const CALIPER_COLORS = [
  { name: 'Vermelho Sport', hex: '#dc2626' },
  { name: 'Amarelo Racing', hex: '#eab308' },
  { name: 'Azul RS', hex: '#2563eb' },
  { name: 'Verde Lima', hex: '#16a34a' },
  { name: 'Grafite', hex: '#3f3f46' },
  { name: 'Laranja', hex: '#ea580c' },
];

const WRAP_GROUPS: ('Frente' | 'Carroceria' | 'Traseira')[] = [
  'Frente',
  'Carroceria',
  'Traseira',
];

function WheelIcon({ style }: { style: WheelStyle }) {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9 shrink-0" fill="none">
      <circle cx="20" cy="20" r="17" stroke="currentColor" strokeWidth="2.5" opacity="0.9" />
      <circle cx="20" cy="20" r="4" fill="currentColor" opacity="0.9" />
      {style === 'vw-5spoke' &&
        [0, 72, 144, 216, 288].map((deg) => (
          <line
            key={deg}
            x1="20"
            y1="20"
            x2={20 + Math.cos((deg * Math.PI) / 180) * 15}
            y2={20 + Math.sin((deg * Math.PI) / 180) * 15}
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        ))}
      {style === 'bbs-mesh' &&
        [0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
          <line
            key={deg}
            x1="20"
            y1="20"
            x2={20 + Math.cos((deg * Math.PI) / 180) * 15}
            y2={20 + Math.sin((deg * Math.PI) / 180) * 15}
            stroke="currentColor"
            strokeWidth="1.4"
          />
        ))}
      {style === 'orbital' && (
        <>
          <circle cx="20" cy="20" r="10.5" stroke="currentColor" strokeWidth="5.5" opacity="0.35" />
          {[0, 72, 144, 216, 288].map((deg) => (
            <circle
              key={deg}
              cx={20 + Math.cos((deg * Math.PI) / 180) * 10.5}
              cy={20 + Math.sin((deg * Math.PI) / 180) * 10.5}
              r="2.4"
              fill="#09090b"
            />
          ))}
        </>
      )}
      {style === 'concave-sport' &&
        [0, 60, 120, 180, 240, 300].map((deg) => (
          <g key={deg}>
            <line
              x1="20"
              y1="20"
              x2={20 + Math.cos(((deg - 7) * Math.PI) / 180) * 15}
              y2={20 + Math.sin(((deg - 7) * Math.PI) / 180) * 15}
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <line
              x1="20"
              y1="20"
              x2={20 + Math.cos(((deg + 7) * Math.PI) / 180) * 15}
              y2={20 + Math.sin(((deg + 7) * Math.PI) / 180) * 15}
              stroke="currentColor"
              strokeWidth="1.8"
            />
          </g>
        ))}
    </svg>
  );
}

function getSuspensionLabel(drop: number): string {
  if (drop <= 0.05) return 'Original';
  if (drop <= 0.35) return 'Mola Esportiva';
  if (drop <= 0.7) return 'Rebaixado';
  return 'Socado no Chão';
}

function getTintLabel(tint: number): string {
  const pct = Math.round(tint * 100);
  if (pct <= 10) return `${pct}% • Transparente`;
  if (pct <= 40) return `${pct}% • G35 Leve`;
  if (pct <= 70) return `${pct}% • G20 Escuro`;
  return `${pct}% • G5 Lacrado`;
}

export function Sidebar({
  config,
  isOpen,
  onClose,
  onChange,
  onApplyPreset,
}: SidebarProps) {
  const [activeTab, setActiveTab] = useState<TabId>('paint');

  const handleModelChange = (modelId: CarModelId) => {
    onChange((prev) => ({ ...prev, model: modelId }));
  };

  const handleWrapChange = (zone: WrapZone, finish: WrapFinish) => {
    onChange((prev) => ({
      ...prev,
      wraps: {
        ...prev.wraps,
        [zone]: finish,
      },
    }));
  };

  const handleApplyBocaoTraseira = () => {
    onChange((prev) => ({
      ...prev,
      wraps: {
        ...prev.wraps,
        frontMouth: 'black-piano',
        frontLip: 'black-piano',
        rearLower: 'black-piano',
      },
    }));
  };

  const handleClearWraps = () => {
    onChange((prev) => ({
      ...prev,
      wraps: {
        frontMouth: 'original',
        frontBumper: 'original',
        frontLip: 'original',
        hood: 'original',
        roof: 'original',
        mirrors: 'original',
        bPillar: 'original',
        sideSkirts: 'original',
        rearLower: 'original',
        spoiler: 'original',
      },
    }));
  };

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed top-0 right-0 z-40 flex h-full w-full max-w-[370px] flex-col border-l border-white/10 bg-zinc-950/95 text-zinc-100 shadow-2xl backdrop-blur-2xl transition-transform duration-300 ease-out md:static md:w-[370px] md:shrink-0 md:translate-x-0 ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Mobile Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 md:hidden">
          <span className="text-sm font-bold text-white">Personalizar Veículo</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Fechar painel"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <nav className="grid grid-cols-4 gap-1 border-b border-white/10 bg-zinc-900/50 p-2">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-all cursor-pointer ${
                  isActive
                    ? 'bg-sky-500/20 text-sky-300 ring-1 ring-sky-400/40'
                    : 'text-zinc-400 hover:bg-white/5 hover:text-zinc-200'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          {/* TAB 1: MODELOS */}
          {activeTab === 'models' && (
            <>
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Escolher Carro
                  </h2>
                  <span className="text-[11px] text-zinc-500">
                    {CAR_MODELS.length} modelos
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5">
                  {CAR_MODELS.map((car) => {
                    const selected = config.model === car.id;
                    return (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => handleModelChange(car.id)}
                        className={`group flex items-center justify-between rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-sky-500/60 bg-sky-500/10 shadow-lg shadow-sky-500/10'
                            : 'border-white/10 bg-zinc-900/60 hover:border-white/20 hover:bg-zinc-900'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white">
                              {car.name}
                            </span>
                            <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                              {car.year}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-zinc-400">
                            {car.subtitle} &bull; {car.category}
                          </p>
                        </div>
                        <div
                          className={`flex h-6 w-6 items-center justify-center rounded-full border transition-all ${
                            selected
                              ? 'border-sky-400 bg-sky-500 text-white'
                              : 'border-white/15 bg-transparent text-transparent group-hover:border-white/30'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Presets Prontos
                  </h2>
                </div>
                <div className="space-y-2">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onApplyPreset(preset)}
                      className="w-full rounded-2xl border border-white/10 bg-zinc-900/60 p-3 text-left transition-all hover:border-sky-400/40 hover:bg-zinc-900 active:scale-[0.99] cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">
                          {preset.name}
                        </span>
                        <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                          Aplicar
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">
                        {preset.description}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* TAB 2: PINTURA & WRAP */}
          {activeTab === 'paint' && (
            <>
              {/* Body Color */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Cor da Carroceria
                  </h2>
                  <span className="font-mono text-[11px] uppercase text-zinc-400">
                    {config.bodyColor}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2">
                  {BODY_COLORS.map((color) => {
                    const isSelected =
                      config.bodyColor.toLowerCase() === color.hex.toLowerCase();
                    return (
                      <button
                        key={color.hex}
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({ ...prev, bodyColor: color.hex }))
                        }
                        title={color.name}
                        className={`group relative flex h-10 w-full items-center justify-center rounded-xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'scale-105 border-sky-400 ring-2 ring-sky-400/50'
                            : 'border-white/15 hover:scale-105 hover:border-white/40'
                        }`}
                        style={{ backgroundColor: color.hex }}
                      >
                        {isSelected && (
                          <Check
                            className={`h-4 w-4 ${
                              color.hex === '#f4f6f8' ||
                              color.hex === '#c8cfd8' ||
                              color.hex === '#eab308'
                                ? 'text-zinc-900'
                                : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}

                  {/* Free Color Picker */}
                  <label
                    title="Escolher qualquer cor personalizada"
                    className="relative flex h-10 w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/30 bg-gradient-to-br from-rose-500 via-amber-400 to-sky-500 transition-transform hover:scale-105"
                  >
                    <input
                      type="color"
                      value={config.bodyColor}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          bodyColor: e.target.value,
                        }))
                      }
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                    <span className="rounded bg-zinc-950/75 px-1.5 py-0.5 text-[9px] font-bold text-white">
                      LIVRE
                    </span>
                  </label>
                </div>

                {/* Paint Finish */}
                <div className="grid grid-cols-4 gap-1.5 pt-1">
                  {BODY_FINISHES.map((finish) => {
                    const active = config.bodyFinish === finish.id;
                    return (
                      <button
                        key={finish.id}
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            bodyFinish: finish.id,
                          }))
                        }
                        className={`rounded-xl border py-2 text-[11px] font-semibold transition-all cursor-pointer ${
                          active
                            ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                            : 'border-white/10 bg-zinc-900/60 text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'
                        }`}
                      >
                        {finish.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Quick Wrap Action */}
              <section className="space-y-2">
                <button
                  type="button"
                  onClick={handleApplyBocaoTraseira}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 px-3.5 py-2.5 text-xs font-bold text-white shadow-lg shadow-sky-500/20 transition-all hover:brightness-110 active:scale-[0.99] cursor-pointer"
                >
                  <Sparkles className="h-4 w-4 shrink-0" />
                  <span>Aplicar Black Piano no Bocão + Traseira Baixa</span>
                </button>
                <div className="flex items-center justify-between pt-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Envelopamento por Peça
                  </h2>
                  <button
                    type="button"
                    onClick={handleClearWraps}
                    className="text-[11px] font-medium text-zinc-400 underline-offset-2 hover:text-zinc-200 hover:underline cursor-pointer"
                  >
                    Remover tudo
                  </button>
                </div>
              </section>

              {/* Wrap Zones Grouped */}
              <div className="space-y-4">
                {WRAP_GROUPS.map((group) => {
                  const zones = WRAP_ZONES_META.filter((z) => z.group === group);
                  return (
                    <div key={group} className="space-y-2">
                      <h3 className="text-[11px] font-bold uppercase tracking-wider text-sky-400/90">
                        {group}
                      </h3>
                      <div className="space-y-2">
                        {zones.map((zone) => {
                          const currentFinish = config.wraps[zone.id];
                          const currentOption = WRAP_FINISH_OPTIONS.find(
                            (o) => o.id === currentFinish
                          );
                          return (
                            <div
                              key={zone.id}
                              className="rounded-2xl border border-white/10 bg-zinc-900/55 p-3"
                            >
                              <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-zinc-100">
                                  {zone.label}
                                </span>
                                <span className="text-[10px] font-medium text-zinc-400">
                                  {currentOption?.label}
                                </span>
                              </div>
                              <div className="grid grid-cols-6 gap-1.5">
                                {WRAP_FINISH_OPTIONS.map((opt) => {
                                  const selected = currentFinish === opt.id;
                                  const bgStyle =
                                    opt.id === 'original'
                                      ? { background: config.bodyColor }
                                      : { background: opt.swatch };
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() =>
                                        handleWrapChange(zone.id, opt.id)
                                      }
                                      title={opt.label}
                                      className={`relative flex h-7 w-full items-center justify-center rounded-lg border transition-all cursor-pointer ${
                                        selected
                                          ? 'scale-105 border-sky-400 ring-2 ring-sky-400/50'
                                          : 'border-white/15 hover:scale-105 hover:border-white/40'
                                      }`}
                                      style={bgStyle}
                                    >
                                      {selected && (
                                        <Check
                                          className={`h-3.5 w-3.5 drop-shadow ${
                                            opt.id === 'original' &&
                                            config.bodyColor.toLowerCase() ===
                                              '#f4f6f8'
                                              ? 'text-zinc-900'
                                              : 'text-white'
                                          }`}
                                        />
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 3: RODAS */}
          {activeTab === 'wheels' && (
            <>
              {/* Wheel Models */}
              <section className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Modelo da Roda
                </h2>
                <div className="grid grid-cols-2 gap-2.5">
                  {WHEEL_STYLES.map((wheel) => {
                    const selected = config.wheelStyle === wheel.id;
                    return (
                      <button
                        key={wheel.id}
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({ ...prev, wheelStyle: wheel.id }))
                        }
                        className={`flex flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all cursor-pointer ${
                          selected
                            ? 'border-sky-400/60 bg-sky-500/15 text-white shadow-lg shadow-sky-500/10'
                            : 'border-white/10 bg-zinc-900/60 text-zinc-300 hover:border-white/25 hover:bg-zinc-900'
                        }`}
                      >
                        <WheelIcon style={wheel.id} />
                        <div>
                          <div className="text-xs font-bold">{wheel.name}</div>
                          <div className="text-[10px] text-zinc-400">
                            {wheel.subtitle}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Wheel Color */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Cor da Roda
                  </h2>
                  <span className="font-mono text-[11px] uppercase text-zinc-400">
                    {config.wheelColor}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {WHEEL_COLORS.map((color) => {
                    const selected =
                      config.wheelColor.toLowerCase() === color.hex.toLowerCase();
                    return (
                      <button
                        key={color.hex}
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            wheelColor: color.hex,
                          }))
                        }
                        title={color.name}
                        className={`flex h-9 w-full items-center justify-center rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'scale-105 border-sky-400 ring-2 ring-sky-400/50'
                            : 'border-white/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: color.hex }}
                      >
                        {selected && (
                          <Check
                            className={`h-3.5 w-3.5 ${
                              color.hex === '#f1f5f9' || color.hex === '#cbd5e1'
                                ? 'text-zinc-900'
                                : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                  <label
                    title="Cor personalizada da roda"
                    className="relative flex h-9 w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/30 bg-gradient-to-br from-zinc-300 via-amber-500 to-zinc-800 hover:scale-105"
                  >
                    <input
                      type="color"
                      value={config.wheelColor}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          wheelColor: e.target.value,
                        }))
                      }
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                    <span className="text-[9px] font-bold text-white drop-shadow">
                      +
                    </span>
                  </label>
                </div>
              </section>

              {/* Brake Caliper Color */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                    Pinça de Freio
                  </h2>
                  <span className="font-mono text-[11px] uppercase text-zinc-400">
                    {config.caliperColor}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-2">
                  {CALIPER_COLORS.map((color) => {
                    const selected =
                      config.caliperColor.toLowerCase() ===
                      color.hex.toLowerCase();
                    return (
                      <button
                        key={color.hex}
                        type="button"
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            caliperColor: color.hex,
                          }))
                        }
                        title={color.name}
                        className={`flex h-9 w-full items-center justify-center rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'scale-105 border-sky-400 ring-2 ring-sky-400/50'
                            : 'border-white/15 hover:scale-105'
                        }`}
                        style={{ backgroundColor: color.hex }}
                      >
                        {selected && (
                          <Check
                            className={`h-3.5 w-3.5 ${
                              color.hex === '#eab308'
                                ? 'text-zinc-900'
                                : 'text-white'
                            }`}
                          />
                        )}
                      </button>
                    );
                  })}
                  <label
                    title="Cor personalizada da pinça"
                    className="relative flex h-9 w-full cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/30 bg-gradient-to-br from-red-500 via-yellow-400 to-blue-500 hover:scale-105"
                  >
                    <input
                      type="color"
                      value={config.caliperColor}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          caliperColor: e.target.value,
                        }))
                      }
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                    <span className="text-[9px] font-bold text-white drop-shadow">
                      +
                    </span>
                  </label>
                </div>
              </section>

              {/* Suspension Drop Slider */}
              <section className="space-y-3 rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Rebaixamento / Suspensão
                  </h2>
                  <span className="rounded-md bg-sky-500/20 px-2 py-0.5 text-[11px] font-semibold text-sky-300">
                    {getSuspensionLabel(config.suspensionDrop)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.suspensionDrop}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      suspensionDrop: parseFloat(e.target.value),
                    }))
                  }
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-sky-500"
                />
                <div className="flex justify-between text-[10px] font-medium text-zinc-500">
                  <span>Original</span>
                  <span>Esportivo</span>
                  <span>Rebaixado</span>
                </div>
              </section>
            </>
          )}

          {/* TAB 4: DETALHES */}
          {activeTab === 'details' && (
            <>
              {/* Window Tint */}
              <section className="space-y-3 rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                    Insulfilm nos Vidros
                  </h2>
                  <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-zinc-200">
                    {getTintLabel(config.windowTint)}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={config.windowTint}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      windowTint: parseFloat(e.target.value),
                    }))
                  }
                  className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-zinc-800 accent-sky-500"
                />
                <div className="flex justify-between text-[10px] font-medium text-zinc-500">
                  <span>0% Claro</span>
                  <span>50%</span>
                  <span>100% G5</span>
                </div>
              </section>

              {/* Optical Toggles */}
              <section className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Faróis &amp; Lanternas
                </h2>

                {[
                  {
                    key: 'headlightSmoke' as const,
                    title: 'Máscara Negra nos Faróis',
                    desc: 'Escurece o interior do conjunto óptico dianteiro',
                    checked: config.headlightSmoke,
                  },
                  {
                    key: 'taillightSmoke' as const,
                    title: 'Lanternas Fumê',
                    desc: 'Acabamento escurecido nas lanternas traseiras',
                    checked: config.taillightSmoke,
                  },
                  {
                    key: 'showLightsOn' as const,
                    title: 'Faróis Acesos',
                    desc: 'Ativa DRL, farol baixo e iluminação traseira',
                    checked: config.showLightsOn,
                  },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        [item.key]: !prev[item.key],
                      }))
                    }
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-zinc-900/60 p-3.5 text-left transition-colors hover:border-white/20 hover:bg-zinc-900 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-400">
                        {item.desc}
                      </div>
                    </div>
                    <div
                      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
                        item.checked ? 'bg-sky-500' : 'bg-zinc-700'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          item.checked ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  </button>
                ))}
              </section>

              {/* Mercosul License Plate */}
              <section className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
                  Placa Mercosul
                </h2>
                <div className="overflow-hidden rounded-2xl border-2 border-zinc-700 bg-white shadow-lg">
                  <div className="flex items-center justify-between bg-[#003399] px-3 py-1 text-[10px] font-bold tracking-widest text-white">
                    <span>MERCOSUL</span>
                    <span>BRASIL</span>
                    <span>BR</span>
                  </div>
                  <div className="px-3 py-2">
                    <input
                      type="text"
                      maxLength={7}
                      value={config.plateText}
                      onChange={(e) => {
                        const sanitized = e.target.value
                          .toUpperCase()
                          .replace(/[^A-Z0-9]/g, '')
                          .slice(0, 7);
                        onChange((prev) => ({ ...prev, plateText: sanitized }));
                      }}
                      placeholder="GOL5B10"
                      className="w-full bg-transparent text-center font-mono text-2xl font-black tracking-[0.22em] text-zinc-900 outline-none placeholder:text-zinc-300"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Digite até 7 caracteres (letras e números) para atualizar a placa
                  3D em tempo real.
                </p>
              </section>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
