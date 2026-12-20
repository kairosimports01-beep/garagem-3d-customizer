import * as THREE from 'three';
import type { CarModelId } from '../types/car';

export type GrilleStyle = 'horizontal-slats' | 'honeycomb' | 'gti-honeycomb';
export type EmblemBrand = 'vw' | 'honda' | 'chevrolet';

const textureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível inicializar o contexto 2D para textura procedural.');
  }
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeat = false
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Desenha um refletor parabólico realista com facetas radiais e bulbo central.
 */
function drawParabolicReflector(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  smoked: boolean
): void {
  ctx.save();

  // Moldura externa da parábola
  const outerGrad = ctx.createRadialGradient(
    cx - radius * 0.25,
    cy - radius * 0.25,
    radius * 0.1,
    cx,
    cy,
    radius
  );
  if (smoked) {
    outerGrad.addColorStop(0, '#5a6270');
    outerGrad.addColorStop(0.45, '#2b303a');
    outerGrad.addColorStop(0.82, '#14171d');
    outerGrad.addColorStop(1, '#08090c');
  } else {
    outerGrad.addColorStop(0, '#ffffff');
    outerGrad.addColorStop(0.35, '#d6dce6');
    outerGrad.addColorStop(0.7, '#7e8896');
    outerGrad.addColorStop(0.92, '#b9c2cf');
    outerGrad.addColorStop(1, '#2d333d');
  }

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = outerGrad;
  ctx.fill();

  // Facetas radiais sutis de refletor multi-parábola
  ctx.strokeStyle = smoked ? 'rgba(180, 195, 220, 0.16)' : 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.5;
  const rays = 12;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * radius * 0.28, cy + Math.sin(a) * radius * 0.28);
    ctx.lineTo(cx + Math.cos(a) * radius * 0.94, cy + Math.sin(a) * radius * 0.94);
    ctx.stroke();
  }

  // Anéis concêntricos cromados
  ctx.strokeStyle = smoked ? 'rgba(130, 145, 165, 0.28)' : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2);
  ctx.stroke();

  // Cúpula/defletor da lâmpada central
  const bulbGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, radius * 0.28);
  bulbGrad.addColorStop(0, '#ffffff');
  bulbGrad.addColorStop(0.45, '#e8eef7');
  bulbGrad.addColorStop(0.85, '#647082');
  bulbGrad.addColorStop(1, '#1e242d');

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.26, 0, Math.PI * 2);
  ctx.fillStyle = bulbGrad;
  ctx.fill();

  ctx.restore();
}

/**
 * Desenha um projetor ótico circular (estilo Xenon / LED com lente azulada).
 */
function drawOpticalProjector(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  smoked: boolean
): void {
  ctx.save();

  // Shroud (moldura ao redor do projetor)
  const shroudGrad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
  if (smoked) {
    shroudGrad.addColorStop(0, '#303642');
    shroudGrad.addColorStop(0.5, '#14171e');
    shroudGrad.addColorStop(1, '#3b4250');
  } else {
    shroudGrad.addColorStop(0, '#eef2f8');
    shroudGrad.addColorStop(0.5, '#8a95a6');
    shroudGrad.addColorStop(1, '#dce3ee');
  }

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 1.18, 0, Math.PI * 2);
  ctx.fillStyle = shroudGrad;
  ctx.fill();

  // Anel interno escuro
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = '#090b10';
  ctx.fill();

  // Lente convexa de vidro com reflexo azulado/violeta característico
  const lensGrad = ctx.createRadialGradient(
    cx - radius * 0.22,
    cy - radius * 0.22,
    radius * 0.08,
    cx,
    cy,
    radius * 0.78
  );
  lensGrad.addColorStop(0, '#ffffff');
  lensGrad.addColorStop(0.28, '#cfe8ff');
  lensGrad.addColorStop(0.62, '#4b79b8');
  lensGrad.addColorStop(0.88, '#1a2744');
  lensGrad.addColorStop(1, '#080b14');

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.78, 0, Math.PI * 2);
  ctx.fillStyle = lensGrad;
  ctx.fill();

  // Brilho especular na lente
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.24, cy - radius * 0.26, radius * 0.22, radius * 0.12, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.fill();

  ctx.restore();
}

/**
 * Aplica acabamento final de lente de policarbonato (reflexo vítreo + vinheta de borda).
 */
function applyPolycarbonateLensFinish(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  smoked: boolean
): void {
  // Reflexo diagonal suave da lente externa
  const glare = ctx.createLinearGradient(0, 0, w * 0.85, h);
  glare.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
  glare.addColorStop(0.22, 'rgba(255, 255, 255, 0.05)');
  glare.addColorStop(0.5, 'rgba(255, 255, 255, 0.0)');
  glare.addColorStop(0.82, 'rgba(255, 255, 255, 0.09)');
  glare.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = glare;
  ctx.fillRect(0, 0, w, h);

  // Vinheta/selo preto da carcaça nas bordas
  ctx.strokeStyle = smoked ? 'rgba(5, 6, 8, 0.95)' : 'rgba(18, 22, 28, 0.85)';
  ctx.lineWidth = 14;
  ctx.strokeRect(4, 4, w - 8, h - 8);
}

/**
 * Gera textura procedural em alta resolução (512x256) para faróis dianteiros
 * com refletores parabólicos, projetores, friso DRL LED e seta âmbar fiéis ao modelo.
 */
export function createHeadlightTexture(
  style: CarModelId,
  smoked: boolean
): THREE.CanvasTexture {
  const cacheKey = `headlight:${style}:${smoked ? 'smoked' : 'clear'}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const W = 512;
  const H = 256;
  const { canvas, ctx } = createCanvas(W, H);

  // Fundo base da carcaça interna
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  if (smoked) {
    bg.addColorStop(0, '#14171c');
    bg.addColorStop(0.5, '#0c0e12');
    bg.addColorStop(1, '#1a1e26');
  } else {
    bg.addColorStop(0, '#5a6370');
    bg.addColorStop(0.45, '#2d333d');
    bg.addColorStop(1, '#464f5c');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (style === 'gol-g5') {
    // Gol G5: Dupla parábola clássica VW + seta âmbar externa + sobrancelha superior
    drawParabolicReflector(ctx, 165, 136, 76, smoked);
    drawParabolicReflector(ctx, 326, 134, 68, smoked);

    // Divisória central cromada ou máscara negra
    ctx.fillStyle = smoked ? '#111419' : '#cfd7e3';
    ctx.fillRect(244, 48, 12, 174);

    // Seta âmbar com textura prismática vertical na lateral externa
    const amberGrad = ctx.createLinearGradient(410, 62, 486, 204);
    amberGrad.addColorStop(0, smoked ? '#b45309' : '#fbbf24');
    amberGrad.addColorStop(0.5, smoked ? '#92400e' : '#f59e0b');
    amberGrad.addColorStop(1, smoked ? '#6b2c06' : '#d97706');
    ctx.fillStyle = amberGrad;
    ctx.beginPath();
    ctx.roundRect(410, 64, 74, 132, 16);
    ctx.fill();

    // Ranhuras fresnel na seta
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.35)';
    ctx.lineWidth = 2;
    for (let x = 420; x < 480; x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, 70);
      ctx.lineTo(x, 190);
      ctx.stroke();
    }

    // Sobrancelha superior elegante (cromada ou black piano)
    const browGrad = ctx.createLinearGradient(0, 14, 0, 50);
    if (smoked) {
      browGrad.addColorStop(0, '#272c35');
      browGrad.addColorStop(1, '#0d0f14');
    } else {
      browGrad.addColorStop(0, '#f3f6fa');
      browGrad.addColorStop(1, '#8c96a6');
    }
    ctx.fillStyle = browGrad;
    ctx.fillRect(16, 18, W - 32, 30);

    // Luz de posição (pingo LED) no canto superior interno
    ctx.shadowColor = '#e0f2fe';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#f0f9ff';
    ctx.beginPath();
    ctx.arc(62, 136, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else if (style === 'golf-gti') {
    // Golf Mk7.5 GTI: Duplo projetor + assinatura DRL dupla em U/L + filete vermelho GTI
    drawOpticalProjector(ctx, 168, 118, 56, smoked);
    drawOpticalProjector(ctx, 336, 118, 48, smoked);

    // Assinatura DRL LED dupla em "L / U" (branco frio brilhante)
    ctx.save();
    ctx.strokeStyle = '#f0f8ff';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#bae6fd';
    ctx.shadowBlur = 18;

    // U externo
    ctx.beginPath();
    ctx.moveTo(86, 62);
    ctx.lineTo(86, 168);
    ctx.quadraticCurveTo(86, 192, 112, 192);
    ctx.lineTo(228, 192);
    ctx.stroke();

    // U interno
    ctx.beginPath();
    ctx.moveTo(268, 72);
    ctx.lineTo(268, 168);
    ctx.quadraticCurveTo(268, 192, 294, 192);
    ctx.lineTo(426, 192);
    ctx.stroke();
    ctx.restore();

    // Filete vermelho característico GTI atravessando a base
    const redGrad = ctx.createLinearGradient(0, 206, 0, 224);
    redGrad.addColorStop(0, '#ff3b5c');
    redGrad.addColorStop(0.5, '#dc2626');
    redGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = redGrad;
    ctx.fillRect(24, 208, W - 48, 14);

    // Seta âmbar LED fina no canto externo
    ctx.fillStyle = smoked ? '#b45309' : '#f59e0b';
    ctx.fillRect(436, 78, 46, 86);
  } else if (style === 'civic-g10') {
    // Civic G10: 4 módulos LED em linha + guia de luz DRL em asa/L + refletor âmbar lateral
    const cubeW = 72;
    const cubeH = 74;
    const startX = 64;
    for (let i = 0; i < 4; i++) {
      const x = startX + i * 84;
      const y = 62 + i * 4;
      const modGrad = ctx.createLinearGradient(x, y, x, y + cubeH);
      modGrad.addColorStop(0, smoked ? '#3a4252' : '#eef4fc');
      modGrad.addColorStop(0.45, smoked ? '#1b202b' : '#9aa8bc');
      modGrad.addColorStop(1, '#0e1118');

      ctx.fillStyle = modGrad;
      ctx.beginPath();
      ctx.roundRect(x, y, cubeW, cubeH, 10);
      ctx.fill();

      // Emissor LED central de cada cubo
      ctx.save();
      ctx.shadowColor = '#e0f2fe';
      ctx.shadowBlur = 12;
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.roundRect(x + 16, y + 18, cubeW - 32, cubeH - 36, 6);
      ctx.fill();
      ctx.restore();
    }

    // Guia de luz DRL em formato de asa/L na base e lateral
    ctx.save();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#bae6fd';
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.moveTo(34, 178);
    ctx.lineTo(392, 198);
    ctx.quadraticCurveTo(432, 198, 444, 162);
    ctx.lineTo(466, 66);
    ctx.stroke();
    ctx.restore();

    // Detalhe âmbar lateral estilo Civic Touring/Si
    ctx.fillStyle = smoked ? '#92400e' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(458, 128, 34, 72, 8);
    ctx.fill();
  } else {
    // Onix RS: Máscara negra esportiva + projetor principal + DRL em L invertido + seta prismática
    drawOpticalProjector(ctx, 190, 134, 62, true);
    drawParabolicReflector(ctx, 340, 140, 50, true);

    // Barra DRL LED em "L" invertido agressivo no topo e lateral
    ctx.save();
    ctx.strokeStyle = '#f0f9ff';
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#93c5fd';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.moveTo(46, 54);
    ctx.lineTo(380, 54);
    ctx.quadraticCurveTo(418, 54, 428, 88);
    ctx.lineTo(454, 174);
    ctx.stroke();
    ctx.restore();

    // Detalhe vermelho sutil RS na divisória interna
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(268, 86, 6, 114);

    // Seta âmbar na extremidade externa
    ctx.fillStyle = smoked ? '#9a3412' : '#f59e0b';
    ctx.beginPath();
    ctx.roundRect(446, 150, 44, 62, 10);
    ctx.fill();
  }

  // Escurecimento extra se smoked (máscara negra + lente levemente fumê)
  if (smoked) {
    ctx.fillStyle = 'rgba(8, 10, 14, 0.28)';
    ctx.fillRect(0, 0, W, H);
  }

  applyPolycarbonateLensFinish(ctx, W, H, smoked);

  const tex = finalizeTexture(canvas, false);
  textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Gera textura procedural em alta resolução (512x256) para lanternas traseiras
 * fiéis à identidade luminosa de cada carro.
 */
export function createTaillightTexture(
  style: CarModelId,
  smoked: boolean
): THREE.CanvasTexture {
  const cacheKey = `taillight:${style}:${smoked ? 'smoked' : 'clear'}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const W = 512;
  const H = 256;
  const { canvas, ctx } = createCanvas(W, H);

  if (style === 'gol-g5') {
    // Gol G5: Terço superior cristal translúcido + dois terços inferiores vermelho rubi com refletores circulares
    const splitY = Math.round(H * 0.34);

    // Terço superior cristal (seta e ré)
    const topGrad = ctx.createLinearGradient(0, 0, 0, splitY);
    topGrad.addColorStop(0, smoked ? '#4a505c' : '#e4e9f0');
    topGrad.addColorStop(0.5, smoked ? '#343942' : '#cfd7e2');
    topGrad.addColorStop(1, smoked ? '#252930' : '#a9b3c2');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, splitY);

    // Textura prismática de micro-lentes na faixa cristal
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1.5;
    for (let x = 14; x < W - 14; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, 10);
      ctx.lineTo(x, splitY - 6);
      ctx.stroke();
    }

    // Lâmpada de ré / seta interna sutil na faixa superior
    const revGrad = ctx.createRadialGradient(160, splitY * 0.52, 4, 160, splitY * 0.52, 34);
    revGrad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    revGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = revGrad;
    ctx.fillRect(110, 8, 100, splitY - 12);

    const turnGrad = ctx.createRadialGradient(365, splitY * 0.52, 4, 365, splitY * 0.52, 32);
    turnGrad.addColorStop(0, 'rgba(251, 191, 36, 0.72)');
    turnGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = turnGrad;
    ctx.fillRect(320, 8, 90, splitY - 12);

    // Dois terços inferiores vermelho rubi profundo
    const redGrad = ctx.createLinearGradient(0, splitY, 0, H);
    redGrad.addColorStop(0, smoked ? '#6b1018' : '#cc1422');
    redGrad.addColorStop(0.5, smoked ? '#4a090f' : '#9e0b16');
    redGrad.addColorStop(1, smoked ? '#2d0509' : '#6e060e');
    ctx.fillStyle = redGrad;
    ctx.fillRect(0, splitY, W, H - splitY);

    // Divisória horizontal escura
    ctx.fillStyle = 'rgba(20, 4, 6, 0.75)';
    ctx.fillRect(0, splitY - 3, W, 6);

    // Dois refletores circulares clássicos do Gol G5 (posição/freio)
    const centers = [155, 345];
    for (const cx of centers) {
      const cy = splitY + (H - splitY) * 0.52;
      const r = 56;
      const ringGrad = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      ringGrad.addColorStop(0, '#ff6b6b');
      ringGrad.addColorStop(0.35, '#ef233c');
      ringGrad.addColorStop(0.68, '#7f0913');
      ringGrad.addColorStop(0.84, '#ff4d5a');
      ringGrad.addColorStop(1, '#3d0409');

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = ringGrad;
      ctx.fill();

      // Anel refletor brilhante
      ctx.strokeStyle = 'rgba(255, 160, 160, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (style === 'golf-gti') {
    // Golf Mk7.5 GTI: Fundo rubi escuro + blocos LED vermelhos duplos em "L" + faixa seta central
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#4f070e');
    bgGrad.addColorStop(0.5, '#2b0408');
    bgGrad.addColorStop(1, '#3d050a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Blocos LED vermelhos duplos
    ctx.save();
    ctx.strokeStyle = '#ff2a3c';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#ff1e33';
    ctx.shadowBlur = 20;

    // L esquerdo
    ctx.beginPath();
    ctx.moveTo(54, 58);
    ctx.lineTo(192, 58);
    ctx.lineTo(192, 112);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(54, 198);
    ctx.lineTo(192, 198);
    ctx.lineTo(192, 152);
    ctx.stroke();

    // L direito
    ctx.beginPath();
    ctx.moveTo(246, 58);
    ctx.lineTo(448, 58);
    ctx.lineTo(448, 112);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(246, 198);
    ctx.lineTo(448, 198);
    ctx.lineTo(448, 152);
    ctx.stroke();
    ctx.restore();

    // Faixa central de seta dinâmica / ré escurecida
    ctx.fillStyle = smoked ? '#252930' : '#bfc8d6';
    ctx.fillRect(36, 120, W - 72, 22);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.fillRect(260, 123, 180, 16);
  } else if (style === 'civic-g10') {
    // Civic G10: Assinatura luminosa em "C" / bumerangue + miolo escurecido com lente de ré
    ctx.fillStyle = '#1b0508';
    ctx.fillRect(0, 0, W, H);

    // Miolo interno cristal/escurecido para ré e seta
    const coreGrad = ctx.createLinearGradient(140, 82, 140, 174);
    coreGrad.addColorStop(0, smoked ? '#2b303a' : '#8d97a6');
    coreGrad.addColorStop(1, smoked ? '#171a21' : '#586170');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.roundRect(148, 86, 260, 84, 16);
    ctx.fill();

    // Assinatura C / Bumerangue neon vermelho intenso
    ctx.save();
    ctx.strokeStyle = '#ff2438';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#ff172e';
    ctx.shadowBlur = 24;

    ctx.beginPath();
    ctx.moveTo(458, 44);
    ctx.lineTo(118, 44);
    ctx.quadraticCurveTo(48, 44, 48, 128);
    ctx.quadraticCurveTo(48, 212, 118, 212);
    ctx.lineTo(458, 212);
    ctx.stroke();

    // Núcleo mais claro do tubo de LED
    ctx.strokeStyle = '#ff8a95';
    ctx.lineWidth = 7;
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.restore();
  } else {
    // Onix RS: Duas barras LED horizontais esportivas com máscara escurecida
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#300509');
    bgGrad.addColorStop(0.5, '#190305');
    bgGrad.addColorStop(1, '#2c0408');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.fillStyle = '#ff263b';
    ctx.shadowColor = '#ff1e33';
    ctx.shadowBlur = 20;

    // Barra superior
    ctx.beginPath();
    ctx.roundRect(38, 44, W - 76, 36, 12);
    ctx.fill();

    // Barra inferior
    ctx.beginPath();
    ctx.roundRect(38, 176, W - 76, 36, 12);
    ctx.fill();

    // Núcleo brilhante das barras
    ctx.fillStyle = '#ff8c97';
    ctx.shadowBlur = 0;
    ctx.fillRect(54, 56, W - 108, 10);
    ctx.fillRect(54, 188, W - 108, 10);
    ctx.restore();

    // Faixa central cristal/fumê de ré e seta
    ctx.fillStyle = smoked ? '#2b3038' : '#cdd6e3';
    ctx.beginPath();
    ctx.roundRect(62, 108, W - 124, 40, 8);
    ctx.fill();
  }

  // Película fumê realista se smoked === true
  if (smoked) {
    ctx.fillStyle = 'rgba(6, 7, 10, 0.52)';
    ctx.fillRect(0, 0, W, H);
  }

  applyPolycarbonateLensFinish(ctx, W, H, smoked);

  const tex = finalizeTexture(canvas, false);
  textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Desenha uma grade em colmeia hexagonal de alta definição.
 */
function drawHoneycombPattern(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  hexRadius: number
): void {
  // Fundo preto fosco profundo (radiador atrás da grade)
  ctx.fillStyle = '#07080a';
  ctx.fillRect(0, 0, w, h);

  const dx = hexRadius * 1.5;
  const dy = hexRadius * Math.sqrt(3);

  for (let row = -1; row * dy < h + dy; row++) {
    for (let col = -1; col * dx < w + dx; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy * 0.5);

      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i;
        const px = cx + Math.cos(angle) * (hexRadius * 0.86);
        const py = cy + Math.sin(angle) * (hexRadius * 0.86);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      // Profundidade da célula
      const cellGrad = ctx.createLinearGradient(cx, cy - hexRadius, cx, cy + hexRadius);
      cellGrad.addColorStop(0, '#020203');
      cellGrad.addColorStop(1, '#111419');
      ctx.fillStyle = cellGrad;
      ctx.fill();

      // Parede chanfrada da colmeia
      ctx.strokeStyle = '#2d333d';
      ctx.lineWidth = 3.2;
      ctx.stroke();

      // Micro brilho superior para volume 3D
      ctx.strokeStyle = 'rgba(180, 194, 214, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}

/**
 * Gera textura procedural (512x256) para grades frontais automotivas:
 * - 'horizontal-slats': frisos horizontais profundos (Gol G5)
 * - 'honeycomb': colmeia hexagonal esportiva (Onix RS / Civic G10)
 * - 'gti-honeycomb': colmeia hexagonal com o icônico filete vermelho GTI
 */
export function createGrilleTexture(style: GrilleStyle): THREE.CanvasTexture {
  const cacheKey = `grille:${style}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const W = 512;
  const H = 256;
  const { canvas, ctx } = createCanvas(W, H);

  if (style === 'horizontal-slats') {
    // Fundo escuro profundo atrás das aletas
    ctx.fillStyle = '#060709';
    ctx.fillRect(0, 0, W, H);

    const slatCount = 6;
    const pitch = H / slatCount;
    const slatH = pitch * 0.54;

    for (let i = 0; i < slatCount; i++) {
      const y = i * pitch + (pitch - slatH) * 0.5;
      const slatGrad = ctx.createLinearGradient(0, y, 0, y + slatH);
      slatGrad.addColorStop(0, '#3a414d');
      slatGrad.addColorStop(0.22, '#22262e');
      slatGrad.addColorStop(0.75, '#12151a');
      slatGrad.addColorStop(1, '#050608');

      ctx.fillStyle = slatGrad;
      ctx.fillRect(0, y, W, slatH);

      // Filete especular na quina superior de cada aleta
      ctx.fillStyle = 'rgba(210, 220, 235, 0.24)';
      ctx.fillRect(0, y, W, 2);
    }

    // Nervuras verticais sutis de suporte atrás das aletas
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    for (let x = 64; x < W; x += 128) {
      ctx.fillRect(x - 3, 0, 6, H);
    }
  } else if (style === 'honeycomb') {
    drawHoneycombPattern(ctx, W, H, 18);
  } else {
    // 'gti-honeycomb'
    drawHoneycombPattern(ctx, W, H, 18);

    // Filete vermelho duplo clássico do Golf GTI na base da grade
    const stripeY = H - 34;
    const redGrad = ctx.createLinearGradient(0, stripeY, 0, stripeY + 18);
    redGrad.addColorStop(0, '#ff4d6a');
    redGrad.addColorStop(0.45, '#dc2626');
    redGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = redGrad;
    ctx.fillRect(0, stripeY, W, 18);

    // Friso cromado sutil acima do vermelho
    ctx.fillStyle = 'rgba(240, 245, 255, 0.65)';
    ctx.fillRect(0, stripeY - 3, W, 3);
  }

  const tex = finalizeTexture(canvas, style !== 'gti-honeycomb');
  textureCache.set(cacheKey, tex);
  return tex;
}

/**
 * Gera textura nítida em alta resolução (256x256) para o emblema da marca.
 */
export function createEmblemTexture(brand: EmblemBrand): THREE.CanvasTexture {
  const cacheKey = `emblem:${brand}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const S = 256;
  const { canvas, ctx } = createCanvas(S, S);
  const cx = S * 0.5;
  const cy = S * 0.5;

  ctx.clearRect(0, 0, S, S);

  const chromeGrad = ctx.createLinearGradient(32, 24, S - 32, S - 24);
  chromeGrad.addColorStop(0, '#ffffff');
  chromeGrad.addColorStop(0.32, '#cfd8e3');
  chromeGrad.addColorStop(0.52, '#7b8798');
  chromeGrad.addColorStop(0.75, '#e8eef5');
  chromeGrad.addColorStop(1, '#9aa6b8');

  if (brand === 'vw') {
    const r = 112;

    // Fundo circular preto piano com reflexo sutil
    const bgGrad = ctx.createRadialGradient(cx - 28, cy - 32, 12, cx, cy, r);
    bgGrad.addColorStop(0, '#2a303b');
    bgGrad.addColorStop(0.65, '#0d1015');
    bgGrad.addColorStop(1, '#050608');

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = bgGrad;
    ctx.fill();

    // Anel externo cromado
    ctx.strokeStyle = chromeGrad;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 9, 0, Math.PI * 2);
    ctx.stroke();

    // Letras geométricas V sobre W
    ctx.save();
    ctx.strokeStyle = chromeGrad;
    ctx.lineWidth = 16;
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'miter';

    // "V" superior
    ctx.beginPath();
    ctx.moveTo(cx - 46, cy - 82);
    ctx.lineTo(cx, cy + 4);
    ctx.lineTo(cx + 46, cy - 82);
    ctx.stroke();

    // "W" inferior
    ctx.beginPath();
    ctx.moveTo(cx - 78, cy - 52);
    ctx.lineTo(cx - 32, cy + 78);
    ctx.lineTo(cx, cy + 16);
    ctx.lineTo(cx + 32, cy + 78);
    ctx.lineTo(cx + 78, cy - 52);
    ctx.stroke();

    // Micro corte horizontal separando V e W (assinatura clássica VW)
    ctx.strokeStyle = '#0c0f14';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 10);
    ctx.lineTo(cx + 22, cy + 10);
    ctx.stroke();
    ctx.restore();
  } else if (brand === 'honda') {
    // Moldura trapezoidal arredondada preta/grafite
    ctx.fillStyle = '#0e1116';
    ctx.beginPath();
    ctx.roundRect(24, 38, S - 48, S - 76, 28);
    ctx.fill();

    ctx.strokeStyle = chromeGrad;
    ctx.lineWidth = 10;
    ctx.stroke();

    // "H" estilizado da Honda (mais largo no topo, pernas levemente inclinadas)
    ctx.fillStyle = chromeGrad;
    ctx.beginPath();
    // Perna esquerda
    ctx.moveTo(64, 64);
    ctx.lineTo(94, 64);
    ctx.lineTo(100, 126);
    ctx.lineTo(156, 126);
    ctx.lineTo(162, 64);
    ctx.lineTo(192, 64);
    ctx.lineTo(180, 192);
    ctx.lineTo(154, 192);
    ctx.lineTo(152, 152);
    ctx.lineTo(104, 152);
    ctx.lineTo(102, 192);
    ctx.lineTo(76, 192);
    ctx.closePath();
    ctx.fill();
  } else {
    // Chevrolet: Gravata borboleta (bowtie) preta RS com borda externa cromada/dourada chanfrada
    const traceBowtie = (scale: number): void => {
      ctx.beginPath();
      ctx.moveTo(cx - 104 * scale, cy - 22 * scale);
      ctx.lineTo(cx - 38 * scale, cy - 22 * scale);
      ctx.lineTo(cx - 34 * scale, cy - 42 * scale);
      ctx.lineTo(cx + 38 * scale, cy - 42 * scale);
      ctx.lineTo(cx + 34 * scale, cy - 22 * scale);
      ctx.lineTo(cx + 112 * scale, cy - 22 * scale);
      ctx.lineTo(cx + 96 * scale, cy + 22 * scale);
      ctx.lineTo(cx + 34 * scale, cy + 22 * scale);
      ctx.lineTo(cx + 30 * scale, cy + 42 * scale);
      ctx.lineTo(cx - 42 * scale, cy + 42 * scale);
      ctx.lineTo(cx - 38 * scale, cy + 22 * scale);
      ctx.lineTo(cx - 114 * scale, cy + 22 * scale);
      ctx.closePath();
    };

    // Borda externa cromada/champagne chanfrada
    const borderGrad = ctx.createLinearGradient(16, cy - 44, S - 16, cy + 44);
    borderGrad.addColorStop(0, '#f8fafc');
    borderGrad.addColorStop(0.5, '#cbd5e1');
    borderGrad.addColorStop(1, '#94a3b8');

    traceBowtie(1.0);
    ctx.fillStyle = borderGrad;
    ctx.fill();

    // Miolo preto piano esportivo (Onix RS)
    const innerGrad = ctx.createLinearGradient(cx, cy - 36, cx, cy + 36);
    innerGrad.addColorStop(0, '#2a303a');
    innerGrad.addColorStop(0.45, '#0b0d11');
    innerGrad.addColorStop(1, '#1b1f27');

    traceBowtie(0.84);
    ctx.fillStyle = innerGrad;
    ctx.fill();
  }

  const tex = finalizeTexture(canvas, false);
  textureCache.set(cacheKey, tex);
  return tex;
}
