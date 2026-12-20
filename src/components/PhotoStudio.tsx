import { useState, useRef } from 'react';
import {
  Download,
  Columns2,
  CheckCircle2,
  Sparkles,
  Car,
  Layers,
  Eye,
} from 'lucide-react';

export type PhotoVariantId = 'original' | 'black-piano' | 'fosco' | 'full-black';
export type PhotoAngle = 'frente' | 'traseira';

interface PhotoVariant {
  id: PhotoVariantId;
  name: string;
  tag: string;
  description: string;
  swatch: string;
  frontImg: string;
  rearImg: string;
  specs: string[];
  shopTip: string;
}

const PHOTO_VARIANTS: PhotoVariant[] = [
  {
    id: 'black-piano',
    name: 'Bocão + Traseira Baixa (Black Piano)',
    tag: 'Mais Recomendado',
    description:
      'Branco Cristal com frente estilo "Bocão" e parte de baixo do para-choque traseiro em preto brilhante espelhado.',
    swatch: 'linear-gradient(135deg, #09090b 0%, #27272a 50%, #09090b 100%)',
    frontImg: './gol-g5/black-piano-frente.jpg',
    rearImg: './gol-g5/black-piano-traseira.jpg',
    specs: [
      'Frente: miolo central atrás da placa ("Bocão") + lip inferior em Black Piano',
      'Laterais do para-choque dianteiro mantidas em Branco Cristal',
      'Traseira: faixa/saia inferior abaixo da placa em Black Piano',
      'Teto e retrovisores originais em branco (visual limpo e esportivo)',
    ],
    shopTip:
      'Peça vinil Black Piano (ex.: Alltak Ultra Black Piano ou Oracal) com recorte acompanhando o vinco do para-choque.',
  },
  {
    id: 'fosco',
    name: 'Bocão + Traseira Baixa (Preto Fosco)',
    tag: 'Visual OEM / Discreto',
    description:
      'Contraste sóbrio com acabamento fosco jateado, imitando peças esportivas de fábrica e disfarçando poeira.',
    swatch: '#23252a',
    frontImg: './gol-g5/fosco-frente.jpg',
    rearImg: './gol-g5/fosco-traseira.jpg',
    specs: [
      'Frente: miolo central atrás da placa + borda inferior em Preto Fosco',
      'Traseira: saia inferior abaixo da placa em Preto Fosco',
      'Menos suscetível a micro-riscos de lavagem e pedrinhas na estrada',
      'Harmoniza naturalmente com a grade plástica original do Gol G5',
    ],
    shopTip:
      'Peça vinil Preto Fosco Jateado (ou Fosco Áspero) — fica com textura muito próxima à grade original VW.',
  },
  {
    id: 'full-black',
    name: 'Full Black Edition (Com Teto Preto)',
    tag: 'Mais Esportivo',
    description:
      'Projeto completo: Bocão + Traseira Baixa + Teto + Retrovisores em Black Piano, máscara negra e rodas pretas.',
    swatch: 'linear-gradient(135deg, #000000 0%, #3f3f46 50%, #dc2626 100%)',
    frontImg: './gol-g5/full-black-frente.jpg',
    rearImg: './gol-g5/full-black-traseira.jpg',
    specs: [
      'Frente: Bocão + lip inferior em Black Piano + faróis máscara negra',
      'Teto inteiro + capas dos retrovisores + coluna B em Black Piano',
      'Traseira: parte de baixo do para-choque + aerofólio em Black Piano',
      'Lanternas levemente fumê + rodas escuras com pinças vermelhas',
    ],
    shopTip:
      'Ideal se você quiser transformar o carro inteiro. Mantenha o branco nas laterais e capô para valorizar o contraste.',
  },
  {
    id: 'original',
    name: 'Original de Fábrica (Sem Wrap)',
    tag: 'Referência',
    description:
      'VW Gol G5 2010 Branco Cristal totalmente original para você comparar o antes e depois.',
    swatch: 'linear-gradient(135deg, #ffffff 0%, #e2e8f0 100%)',
    frontImg: './gol-g5/original-frente.jpg',
    rearImg: './gol-g5/original-traseira.jpg',
    specs: [
      'Para-choque dianteiro 100% branco (incluindo faixa atrás da placa)',
      'Para-choque traseiro 100% branco até a saia inferior',
      'Teto, retrovisores e faróis totalmente originais de fábrica',
      'Use o modo "Comparar Antes/Depois" para ver a diferença lado a lado',
    ],
    shopTip:
      'Compare com o modo Black Piano ou Preto Fosco usando o botão "Comparar Antes / Depois".',
  },
];

export interface PhotoStudioProps {
  onSwitchTo3D: () => void;
}

export function PhotoStudio({ onSwitchTo3D }: PhotoStudioProps) {
  const [variantId, setVariantId] = useState<PhotoVariantId>('black-piano');
  const [angle, setAngle] = useState<PhotoAngle>('frente');
  const [compareMode, setCompareMode] = useState(false);
  const [splitPct, setSplitPct] = useState(50);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const current = PHOTO_VARIANTS.find((v) => v.id === variantId) ?? PHOTO_VARIANTS[0];
  const original = PHOTO_VARIANTS.find((v) => v.id === 'original')!;

  const activeSrc = angle === 'frente' ? current.frontImg : current.rearImg;
  const originalSrc = angle === 'frente' ? original.frontImg : original.rearImg;

  const updateSplitFromClientX = (clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPct(Math.max(4, Math.min(96, pct)));
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = activeSrc;
    link.download = `gol-g5-2010-${variantId}-${angle}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const canCompare = variantId !== 'original';

  return (
    <div className="relative flex h-full w-full flex-col md:flex-row bg-zinc-950 text-zinc-100 overflow-hidden">
      {/* Main Photo Viewport */}
      <div className="relative flex-1 flex items-center justify-center bg-gradient-to-b from-zinc-900 via-zinc-950 to-black overflow-hidden">
        {/* Top Floating Header */}
        <div className="pointer-events-none absolute top-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-2xl border border-white/10 bg-zinc-900/80 px-3.5 py-2 backdrop-blur-xl shadow-2xl">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500/20 text-blue-400">
              <Car className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-white">
                  VW Gol G5 2010
                </span>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-medium text-emerald-300 border border-emerald-500/30">
                  Foto Realista
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">{current.name}</p>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onSwitchTo3D}
              className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-zinc-900/80 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 backdrop-blur-xl transition cursor-pointer"
            >
              <Layers className="h-3.5 w-3.5 text-blue-400" />
              Modo Estúdio 3D (4 Carros)
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 text-xs font-semibold text-white shadow-lg shadow-blue-600/25 transition cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Baixar Foto</span>
            </button>
          </div>
        </div>

        {/* Photo / Before-After Stage */}
        <div
          ref={stageRef}
          className={`relative w-full h-full flex items-center justify-center p-4 sm:p-8 select-none ${
            compareMode && canCompare ? 'cursor-ew-resize' : ''
          }`}
          onPointerDown={(e) => {
            if (!compareMode || !canCompare) return;
            draggingRef.current = true;
            updateSplitFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateSplitFromClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
          onPointerLeave={() => {
            draggingRef.current = false;
          }}
        >
          <div className="relative w-full max-w-4xl aspect-[3/2] rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-zinc-900">
            {/* Base Customized Image */}
            <img
              src={activeSrc}
              alt={`VW Gol G5 2010 — ${current.name} (${angle})`}
              draggable={false}
              className="h-full w-full object-cover transition-opacity duration-300"
            />

            {/* Before/After Overlay (Original on Left) */}
            {compareMode && canCompare && (
              <>
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
                >
                  <img
                    src={originalSrc}
                    alt="VW Gol G5 2010 Original"
                    draggable={false}
                    className="h-full w-full object-cover"
                  />
                </div>

                {/* Vertical Divider */}
                <div
                  className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_12px_rgba(255,255,255,0.9)]"
                  style={{ left: `${splitPct}%` }}
                >
                  <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full bg-white text-zinc-950 shadow-xl font-bold">
                    <Columns2 className="h-4 w-4" />
                  </div>
                </div>

                <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-black/70 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md">
                  Original
                </div>
                <div className="pointer-events-none absolute top-3 right-3 rounded-lg bg-blue-600/85 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md">
                  {current.name}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Bottom Floating Angle & Compare Bar */}
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 rounded-2xl border border-white/10 bg-zinc-900/85 p-1.5 backdrop-blur-xl shadow-2xl">
          <button
            type="button"
            onClick={() => setAngle('frente')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              angle === 'frente'
                ? 'bg-white text-zinc-950 shadow'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            Frente 3/4
          </button>
          <button
            type="button"
            onClick={() => setAngle('traseira')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
              angle === 'traseira'
                ? 'bg-white text-zinc-950 shadow'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            Traseira 3/4
          </button>
          <div className="mx-1 h-5 w-px bg-white/15" />
          <button
            type="button"
            disabled={!canCompare}
            onClick={() => setCompareMode((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              compareMode && canCompare
                ? 'bg-blue-600 text-white shadow'
                : 'text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" />
            Comparar Antes/Depois
          </button>
        </div>

        {/* Mobile Toggle Button */}
        <button
          type="button"
          onClick={() => setMobilePanelOpen((o) => !o)}
          className="md:hidden fixed bottom-20 right-4 z-30 flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xl"
        >
          <Eye className="h-4 w-4" />
          {mobilePanelOpen ? 'Fechar Opções' : 'Escolher Estilo'}
        </button>
      </div>

      {/* Right Control Panel */}
      <aside
        className={`${
          mobilePanelOpen ? 'fixed inset-x-0 bottom-0 top-20 z-30 flex' : 'hidden md:flex'
        } w-full md:w-[375px] flex-col border-l border-white/10 bg-zinc-900/95 backdrop-blur-xl overflow-hidden`}
      >
        <div className="border-b border-white/10 px-5 py-4">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-blue-400" />
            Personalização Real — Gol G5 2010
          </h2>
          <p className="mt-1 text-xs text-zinc-400">
            Clique nos estilos abaixo para ver o seu Gol G5 branco de verdade na frente e na traseira.
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Style Cards */}
          <div className="space-y-2.5">
            {PHOTO_VARIANTS.map((v) => {
              const selected = v.id === variantId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setVariantId(v.id);
                    if (v.id === 'original') setCompareMode(false);
                  }}
                  className={`w-full text-left rounded-xl border p-3 transition cursor-pointer ${
                    selected
                      ? 'border-blue-500 bg-blue-500/10 shadow-lg shadow-blue-500/10'
                      : 'border-white/10 bg-zinc-950/60 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-6 w-6 shrink-0 rounded-full border border-white/25 shadow-inner"
                        style={{ background: v.swatch }}
                      />
                      <div>
                        <div className="text-xs font-semibold text-white">{v.name}</div>
                        <span className="inline-block mt-0.5 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-zinc-300">
                          {v.tag}
                        </span>
                      </div>
                    </div>
                    {selected && <CheckCircle2 className="h-4 w-4 shrink-0 text-blue-400 mt-0.5" />}
                  </div>
                  <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">{v.description}</p>
                </button>
              );
            })}
          </div>

          {/* Technical Summary for Wrap Shop */}
          <div className="rounded-xl border border-white/10 bg-zinc-950/70 p-3.5 space-y-2.5">
            <div className="text-xs font-semibold text-white">Detalhes deste projeto</div>
            <ul className="space-y-1.5 text-[11px] text-zinc-300">
              {current.specs.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="rounded-lg border border-blue-500/20 bg-blue-500/10 p-2.5 text-[11px] text-blue-200 leading-relaxed">
              <strong className="text-blue-100">Dica para a loja:</strong> {current.shopTip}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
