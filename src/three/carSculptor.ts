import * as THREE from 'three';

export interface BodyStation {
  z: number;               // posição longitudinal (-traseira a +frente)
  yBottom: number;         // altura da base/saia inferior
  yBelt: number;           // altura da linha de cintura (base dos vidros / capô)
  yRoof: number;           // altura do topo (teto ou capô/porta-malas)
  halfWidthBottom: number; // meia largura na base
  halfWidthBelt: number;   // meia largura na linha de cintura (ombro)
  halfWidthRoof: number;   // meia largura no topo (tumblehome / estreitamento do teto)
  crownY?: number;         // abaulamento central do teto/capô (padrão 0.03)
  sideBulge?: number;      // curvatura lateral da porta/para-lama (padrão 0.035)
}

export interface WheelCutout {
  z: number;
  radius: number;
}

export type SurfacePatchRegion = 'top' | 'front' | 'rear' | 'lowerSide' | 'upperSide';

interface ResolvedStation {
  z: number;
  yBottom: number;
  yBelt: number;
  yRoof: number;
  halfWidthBottom: number;
  halfWidthBelt: number;
  halfWidthRoof: number;
  crownY: number;
  sideBulge: number;
}

const DEFAULT_CROWN_Y = 0.03;
const DEFAULT_SIDE_BULGE = 0.035;

function resolveStations(stations: BodyStation[]): ResolvedStation[] {
  return [...stations]
    .sort((a, b) => a.z - b.z)
    .map((s) => ({
      z: s.z,
      yBottom: s.yBottom,
      yBelt: s.yBelt,
      yRoof: s.yRoof,
      halfWidthBottom: Math.max(0.001, s.halfWidthBottom),
      halfWidthBelt: Math.max(0.001, s.halfWidthBelt),
      halfWidthRoof: Math.max(0.001, s.halfWidthRoof),
      crownY: s.crownY ?? DEFAULT_CROWN_Y,
      sideBulge: s.sideBulge ?? DEFAULT_SIDE_BULGE,
    }));
}

/**
 * Interpolação Hermite cúbica com tangentes Catmull-Rom ponderadas e proteção contra overshoot
 * (Fritsch-Carlson / monotonic-safe), garantindo curvas automotivas suaves sem ondulações artificiais.
 */
function interpolateSeriesCatmullRom(zs: number[], ys: number[], z: number): number {
  const n = zs.length;
  if (n === 0) return 0;
  if (n === 1) return ys[0];
  if (z <= zs[0]) return ys[0];
  if (z >= zs[n - 1]) return ys[n - 1];

  // Encontra o segmento [i, i + 1] contendo z
  let i = 0;
  while (i < n - 2 && z > zs[i + 1]) {
    i++;
  }

  const z0 = zs[i];
  const z1 = zs[i + 1];
  const h = Math.max(1e-6, z1 - z0);
  const t = THREE.MathUtils.clamp((z - z0) / h, 0, 1);

  const slope = (idx: number): number => {
    const dz = Math.max(1e-6, zs[idx + 1] - zs[idx]);
    return (ys[idx + 1] - ys[idx]) / dz;
  };

  const dCur = slope(i);

  // Tangente em i
  let m0: number;
  if (i === 0) {
    m0 = dCur;
  } else {
    const dPrev = slope(i - 1);
    if (dPrev * dCur <= 0) {
      m0 = 0;
    } else {
      // Média harmônica ponderada (suave e sem overshoot)
      const w1 = 2 * h + (zs[i] - zs[i - 1]);
      const w2 = h + 2 * (zs[i] - zs[i - 1]);
      m0 = (w1 + w2) / (w1 / dCur + w2 / dPrev);
    }
  }

  // Tangente em i + 1
  let m1: number;
  if (i === n - 2) {
    m1 = dCur;
  } else {
    const dNext = slope(i + 1);
    if (dCur * dNext <= 0) {
      m1 = 0;
    } else {
      const hNext = Math.max(1e-6, zs[i + 2] - zs[i + 1]);
      const w1 = 2 * hNext + h;
      const w2 = hNext + 2 * h;
      m1 = (w1 + w2) / (w1 / dNext + w2 / dCur);
    }
  }

  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;

  return h00 * ys[i] + h10 * h * m0 + h01 * ys[i + 1] + h11 * h * m1;
}

interface StationSeries {
  zs: number[];
  yBottom: number[];
  yBelt: number[];
  yRoof: number[];
  halfWidthBottom: number[];
  halfWidthBelt: number[];
  halfWidthRoof: number[];
  crownY: number[];
  sideBulge: number[];
}

function buildStationSeries(resolved: ResolvedStation[]): StationSeries {
  return {
    zs: resolved.map((s) => s.z),
    yBottom: resolved.map((s) => s.yBottom),
    yBelt: resolved.map((s) => s.yBelt),
    yRoof: resolved.map((s) => s.yRoof),
    halfWidthBottom: resolved.map((s) => s.halfWidthBottom),
    halfWidthBelt: resolved.map((s) => s.halfWidthBelt),
    halfWidthRoof: resolved.map((s) => s.halfWidthRoof),
    crownY: resolved.map((s) => s.crownY),
    sideBulge: resolved.map((s) => s.sideBulge),
  };
}

function sampleStationAtZ(series: StationSeries, z: number): ResolvedStation {
  const yBottom = interpolateSeriesCatmullRom(series.zs, series.yBottom, z);
  const yBelt = Math.max(yBottom + 0.04, interpolateSeriesCatmullRom(series.zs, series.yBelt, z));
  const yRoof = Math.max(yBelt, interpolateSeriesCatmullRom(series.zs, series.yRoof, z));

  return {
    z,
    yBottom,
    yBelt,
    yRoof,
    halfWidthBottom: Math.max(0.02, interpolateSeriesCatmullRom(series.zs, series.halfWidthBottom, z)),
    halfWidthBelt: Math.max(0.02, interpolateSeriesCatmullRom(series.zs, series.halfWidthBelt, z)),
    halfWidthRoof: Math.max(0.02, interpolateSeriesCatmullRom(series.zs, series.halfWidthRoof, z)),
    crownY: Math.max(0, interpolateSeriesCatmullRom(series.zs, series.crownY, z)),
    sideBulge: Math.max(0, interpolateSeriesCatmullRom(series.zs, series.sideBulge, z)),
  };
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Avalia um ponto na superfície superior (teto/capô/porta-malas) para uma estação.
 * xFrac ∈ [-1, 1], onde 0 é o centro e ±1 são as bordas laterais do topo.
 */
function evalTopPoint(st: ResolvedStation, xFrac: number): THREE.Vector3 {
  const clamped = THREE.MathUtils.clamp(xFrac, -1, 1);
  const absU = Math.abs(clamped);
  const x = clamped * st.halfWidthRoof;
  // Perfil parabólico/cossenoidal suave com tangente horizontal no centro
  const crownFactor = Math.cos(absU * Math.PI * 0.5);
  const y = st.yRoof + st.crownY * crownFactor * crownFactor;
  return new THREE.Vector3(x, y, st.z);
}

/**
 * Avalia um ponto na estufa / ombro superior (entre yBelt e yRoof).
 * v ∈ [0, 1]: 0 = yBelt (linha de cintura), 1 = yRoof (borda do teto).
 * side = +1 (lado direito/+X) ou -1 (lado esquerdo/-X).
 */
function evalUpperSidePoint(st: ResolvedStation, v: number, side: 1 | -1): THREE.Vector3 {
  const tv = THREE.MathUtils.clamp(v, 0, 1);
  const y = THREE.MathUtils.lerp(st.yBelt, st.yRoof, tv);
  // Curva leve de tumblehome convexa (vidros laterais e ombros levemente abaulados)
  const archOut = Math.sin(tv * Math.PI) * Math.min(0.018, (st.yRoof - st.yBelt) * 0.05);
  const hw = THREE.MathUtils.lerp(st.halfWidthBelt, st.halfWidthRoof, Math.pow(tv, 0.92)) + archOut;
  return new THREE.Vector3(side * hw, y, st.z);
}

/**
 * Avalia um ponto na lateral inferior (entre yBottom e yBelt).
 * v ∈ [0, 1]: 0 = yBottom (base/saia), 1 = yBelt (ombro/linha de cintura).
 * side = +1 (lado direito/+X) ou -1 (lado esquerdo/-X).
 */
function evalLowerSidePoint(
  st: ResolvedStation,
  v: number,
  side: 1 | -1,
  wheelArchLift = 0,
  fenderFlare = 0
): THREE.Vector3 {
  const tv = THREE.MathUtils.clamp(v, 0, 1);
  const effectiveBottom = Math.min(st.yBelt - 0.035, st.yBottom + wheelArchLift);
  const y = THREE.MathUtils.lerp(effectiveBottom, st.yBelt, tv);

  // Curvatura muscular da porta e para-lama (mais cheia do meio para cima, com tuck-in na base)
  const baseHw = THREE.MathUtils.lerp(st.halfWidthBottom, st.halfWidthBelt, Math.pow(tv, 0.78));
  const bulge = st.sideBulge * Math.sin(tv * Math.PI);
  // Alargamento sutil de caixa de roda (fender flare) próximo ao arco
  const flare = fenderFlare * Math.sin(Math.min(1, tv * 1.35) * Math.PI * 0.5);
  const hw = baseHw + bulge + flare;

  return new THREE.Vector3(side * hw, y, st.z);
}

/**
 * Calcula a elevação do arco de roda e o alargamento do para-lama para uma posição z.
 */
function computeWheelCutoutEffects(
  z: number,
  cutouts: WheelCutout[]
): { archLift: number; fenderFlare: number } {
  let maxLift = 0;
  let maxFlare = 0;

  for (const cutout of cutouts) {
    const rArch = cutout.radius * 1.07;
    const dist = Math.abs(z - cutout.z);

    if (dist < rArch) {
      const normalized = dist / rArch;
      // Arco semicircular perfeito com suavização nas extremidades para não formar degrau
      const semiCircle = Math.sqrt(Math.max(0, 1 - normalized * normalized));
      const edgeBlend = smoothstep(1.0, 0.92, normalized);
      const lift = rArch * 0.86 * semiCircle * edgeBlend;
      if (lift > maxLift) {
        maxLift = lift;
      }
    }

    const rFlare = cutout.radius * 1.24;
    if (dist < rFlare) {
      const flareT = 1 - dist / rFlare;
      const flare = 0.015 * Math.sin(flareT * Math.PI * 0.5);
      if (flare > maxFlare) {
        maxFlare = flare;
      }
    }
  }

  return { archLift: maxLift, fenderFlare: maxFlare };
}

/**
 * Gera amostras longitudinais adaptativas, concentrando mais resolução
 * ao redor dos arcos de roda, frente e traseira para silhueta impecável.
 */
function buildLongitudinalZSamples(
  zMin: number,
  zMax: number,
  stations: ResolvedStation[],
  cutouts: WheelCutout[],
  baseSamples: number
): number[] {
  const zSet: number[] = [];
  const count = Math.max(12, baseSamples);

  for (let i = 0; i <= count; i++) {
    const t = i / count;
    zSet.push(THREE.MathUtils.lerp(zMin, zMax, t));
  }

  // Garante amostragem nos pontos exatos das estações chave
  for (const s of stations) {
    zSet.push(s.z);
  }

  // Alta densidade angular ao redor de cada arco de roda para curva perfeitamente circular
  for (const cutout of cutouts) {
    const rArch = cutout.radius * 1.07;
    const archSteps = 18;
    for (let k = 0; k <= archSteps; k++) {
      const angle = (k / archSteps) * Math.PI;
      const zSample = cutout.z - Math.cos(angle) * rArch;
      if (zSample > zMin + 0.01 && zSample < zMax - 0.01) {
        zSet.push(zSample);
      }
    }
  }

  zSet.sort((a, b) => a - b);

  // Deduplica amostras muito próximas (< 0.006m) mantendo os extremos exatos
  const merged: number[] = [zSet[0]];
  for (let i = 1; i < zSet.length; i++) {
    if (zSet[i] - merged[merged.length - 1] >= 0.006 || i === zSet.length - 1) {
      merged.push(zSet[i]);
    }
  }
  return merged;
}

/**
 * Gera um anel fechado de vértices (seção transversal) para uma estação.
 * Percorre em sentido que garante normais externas (CCW visto de fora):
 * Topo centro -> Topo +X -> Ombro +X -> Lateral +X -> Fundo +X -> Fundo centro -> Fundo -X -> Lateral -X -> Ombro -X -> Topo -X -> Topo centro.
 */
function buildCrossSectionRing(
  st: ResolvedStation,
  archLift: number,
  fenderFlare: number,
  scaleXY = 1.0,
  zOverride?: number
): { points: THREE.Vector3[]; vCoords: number[] } {
  const topSegs = 6;
  const upperSegs = 5;
  const lowerSegs = 6;
  const bottomSegs = 4;

  const rawPoints: THREE.Vector3[] = [];
  const z = zOverride ?? st.z;

  // 1. Topo centro -> borda +X
  for (let i = 0; i <= topSegs; i++) {
    const u = i / topSegs;
    rawPoints.push(evalTopPoint(st, u));
  }

  // 2. Estufa / ombro +X (de yRoof até yBelt)
  for (let i = 1; i <= upperSegs; i++) {
    const v = 1 - i / upperSegs;
    rawPoints.push(evalUpperSidePoint(st, v, 1));
  }

  // 3. Lateral inferior +X (de yBelt até yBottom com recorte de roda)
  for (let i = 1; i <= lowerSegs; i++) {
    const v = 1 - i / lowerSegs;
    rawPoints.push(evalLowerSidePoint(st, v, 1, archLift, fenderFlare));
  }

  // 4. Assoalho de +X até -X (elevando suavemente apenas nas extremidades do arco de roda)
  const effectiveBottomOuter = Math.min(st.yBelt - 0.035, st.yBottom + archLift);
  for (let i = 1; i < bottomSegs; i++) {
    const u = 1 - (2 * i) / bottomSegs; // +1 -> -1
    const x = u * st.halfWidthBottom;
    // Transição suave entre o arco de roda nas laterais e o assoalho plano no centro
    const outerWeight = smoothstep(0.55, 0.95, Math.abs(u));
    const y = THREE.MathUtils.lerp(st.yBottom, effectiveBottomOuter, outerWeight);
    rawPoints.push(new THREE.Vector3(x, y, st.z));
  }

  // 5. Lateral inferior -X (de yBottom até yBelt)
  for (let i = 0; i <= lowerSegs; i++) {
    const v = i / lowerSegs;
    rawPoints.push(evalLowerSidePoint(st, v, -1, archLift, fenderFlare));
  }

  // 6. Estufa / ombro -X (de yBelt até yRoof)
  for (let i = 1; i <= upperSegs; i++) {
    const v = i / upperSegs;
    rawPoints.push(evalUpperSidePoint(st, v, -1));
  }

  // 7. Topo borda -X -> centro (fecha o anel exatamente no ponto inicial)
  for (let i = 1; i <= topSegs; i++) {
    const u = -1 + i / topSegs;
    rawPoints.push(evalTopPoint(st, u));
  }

  // Centroide da seção para aplicar bevel suave nas extremidades (nariz/traseira)
  const centerY = (st.yBottom + st.yRoof) * 0.5;
  const points = rawPoints.map((p) => {
    const sx = p.x * scaleXY;
    const sy = centerY + (p.y - centerY) * scaleXY;
    return new THREE.Vector3(sx, sy, z);
  });

  // Coordenada V normalizada ao longo do perímetro da seção
  const vCoords: number[] = [0];
  let totalLen = 0;
  for (let i = 1; i < points.length; i++) {
    totalLen += points[i].distanceTo(points[i - 1]);
    vCoords.push(totalLen);
  }
  const invLen = totalLen > 1e-6 ? 1 / totalLen : 1;
  for (let i = 0; i < vCoords.length; i++) {
    vCoords[i] *= invLen;
  }

  return { points, vCoords };
}

/**
 * Cria a malha principal da carroceria automotiva por lofting Catmull-Rom suave,
 * com recortes semicirculares nos arcos de roda, fechamento suave frente/traseira,
 * normais suaves e UVs limpos.
 */
export function createLoftedCarBody(
  stations: BodyStation[],
  wheelCutouts: WheelCutout[],
  longitudinalSamples = 48
): THREE.BufferGeometry {
  const resolved = resolveStations(stations);
  if (resolved.length < 2) {
    return new THREE.BoxGeometry(1.6, 0.8, 3.8);
  }

  const series = buildStationSeries(resolved);
  const zMin = resolved[0].z;
  const zMax = resolved[resolved.length - 1].z;
  const zSpan = Math.max(1e-4, zMax - zMin);

  const zSamples = buildLongitudinalZSamples(zMin, zMax, resolved, wheelCutouts, longitudinalSamples);

  const rings: { points: THREE.Vector3[]; vCoords: number[]; uCoord: number }[] = [];

  // Bevel suave de fechamento traseiro (2 anéis extras para evitar canto vivo)
  const rearSt = sampleStationAtZ(series, zMin);
  const rearCut = computeWheelCutoutEffects(zMin, wheelCutouts);
  const rearBevelDepth = Math.min(0.032, zSpan * 0.01);
  rings.push({
    ...buildCrossSectionRing(rearSt, rearCut.archLift, rearCut.fenderFlare, 0.72, zMin - rearBevelDepth),
    uCoord: 0,
  });
  rings.push({
    ...buildCrossSectionRing(rearSt, rearCut.archLift, rearCut.fenderFlare, 0.93, zMin - rearBevelDepth * 0.38),
    uCoord: 0.008,
  });

  // Corpo principal loftado
  for (const z of zSamples) {
    const st = sampleStationAtZ(series, z);
    const { archLift, fenderFlare } = computeWheelCutoutEffects(z, wheelCutouts);
    const uCoord = (z - zMin) / zSpan;
    rings.push({
      ...buildCrossSectionRing(st, archLift, fenderFlare, 1.0, z),
      uCoord,
    });
  }

  // Bevel suave de fechamento frontal (nariz arredondado)
  const frontSt = sampleStationAtZ(series, zMax);
  const frontCut = computeWheelCutoutEffects(zMax, wheelCutouts);
  const frontBevelDepth = Math.min(0.038, zSpan * 0.012);
  rings.push({
    ...buildCrossSectionRing(frontSt, frontCut.archLift, frontCut.fenderFlare, 0.92, zMax + frontBevelDepth * 0.4),
    uCoord: 0.992,
  });
  rings.push({
    ...buildCrossSectionRing(frontSt, frontCut.archLift, frontCut.fenderFlare, 0.7, zMax + frontBevelDepth),
    uCoord: 1,
  });

  const ringCount = rings.length;
  const ringVerts = rings[0].points.length;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < ringCount; i++) {
    const ring = rings[i];
    for (let j = 0; j < ringVerts; j++) {
      const p = ring.points[j];
      positions.push(p.x, p.y, p.z);
      uvs.push(ring.uCoord, ring.vCoords[j]);
    }
  }

  // Conectividade dos quads (winding CCW visto de fora)
  for (let i = 0; i < ringCount - 1; i++) {
    for (let j = 0; j < ringVerts - 1; j++) {
      const a = i * ringVerts + j;
      const b = (i + 1) * ringVerts + j;
      const c = i * ringVerts + (j + 1);
      const d = (i + 1) * ringVerts + (j + 1);

      indices.push(a, b, d);
      indices.push(a, d, c);
    }
  }

  // Fechamento traseiro (normal apontando para -Z)
  const rearCenterIndex = positions.length / 3;
  const rearCenterY = (rearSt.yBottom + rearSt.yRoof) * 0.5;
  positions.push(0, rearCenterY, zMin - rearBevelDepth * 1.18);
  uvs.push(0, 0.5);
  for (let j = 0; j < ringVerts - 1; j++) {
    indices.push(rearCenterIndex, j, j + 1);
  }

  // Fechamento frontal (normal apontando para +Z)
  const frontCenterIndex = positions.length / 3;
  const frontRingStart = (ringCount - 1) * ringVerts;
  const frontCenterY = (frontSt.yBottom + frontSt.yRoof) * 0.5;
  positions.push(0, frontCenterY, zMax + frontBevelDepth * 1.18);
  uvs.push(1, 0.5);
  for (let j = 0; j < ringVerts - 1; j++) {
    indices.push(frontCenterIndex, frontRingStart + j + 1, frontRingStart + j);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Helper para construir uma malha de grade (grid) deslocada ao longo da própria normal de superfície.
 */
function buildOffsetGridGeometry(
  grid: THREE.Vector3[][],
  offset: number,
  flipWinding = false
): THREE.BufferGeometry {
  const rows = grid.length;
  const cols = grid[0].length;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const indices: number[] = [];

  // Calcula normais locais por diferenças finitas para aplicar offset exatamente perpendicular à lataria
  const du = new THREE.Vector3();
  const dv = new THREE.Vector3();
  const normal = new THREE.Vector3();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = grid[r][c];
      const pRPrev = grid[Math.max(0, r - 1)][c];
      const pRNext = grid[Math.min(rows - 1, r + 1)][c];
      const pCPrev = grid[r][Math.max(0, c - 1)];
      const pCNext = grid[r][Math.min(cols - 1, c + 1)];

      du.subVectors(pRNext, pRPrev);
      dv.subVectors(pCNext, pCPrev);
      normal.crossVectors(du, dv);
      if (flipWinding) normal.negate();
      if (normal.lengthSq() > 1e-10) {
        normal.normalize();
      } else {
        normal.set(0, 1, 0);
      }

      const idx = r * cols + c;
      positions[idx * 3] = p.x + normal.x * offset;
      positions[idx * 3 + 1] = p.y + normal.y * offset;
      positions[idx * 3 + 2] = p.z + normal.z * offset;

      uvs[idx * 2] = cols > 1 ? c / (cols - 1) : 0;
      uvs[idx * 2 + 1] = rows > 1 ? r / (rows - 1) : 0;
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const d = (r + 1) * cols + (c + 1);
      const e = r * cols + (c + 1);

      if (flipWinding) {
        indices.push(a, d, b);
        indices.push(a, e, d);
      } else {
        indices.push(a, b, d);
        indices.push(a, d, e);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Combina múltiplas BufferGeometries compatíveis (position, normal, uv, index) em uma só.
 */
function mergeSimpleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of geometries) {
    const pos = g.getAttribute('position');
    totalVerts += pos.count;
    totalIndices += g.index ? g.index.count : pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices: number[] = new Array(totalIndices);

  let vertOffset = 0;
  let idxOffset = 0;

  for (const g of geometries) {
    const pos = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) {
      positions[(vertOffset + i) * 3] = pos.getX(i);
      positions[(vertOffset + i) * 3 + 1] = pos.getY(i);
      positions[(vertOffset + i) * 3 + 2] = pos.getZ(i);
      uvs[(vertOffset + i) * 2] = uv ? uv.getX(i) : 0;
      uvs[(vertOffset + i) * 2 + 1] = uv ? uv.getY(i) : 0;
    }

    if (g.index) {
      for (let i = 0; i < g.index.count; i++) {
        indices[idxOffset + i] = g.index.getX(i) + vertOffset;
      }
      idxOffset += g.index.count;
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices[idxOffset + i] = vertOffset + i;
      }
      idxOffset += pos.count;
    }

    vertOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(indices);
  merged.computeVertexNormals();
  return merged;
}

/**
 * Gera um painel de superfície que acompanha exatamente a curvatura da carroceria
 * com pequeno offset externo, ideal para envelopamentos (capô, teto, bocão frontal,
 * para-choque, parte inferior traseira), vidros, faróis e lanternas rentes à lataria.
 */
export function createSurfacePatch(
  stations: BodyStation[],
  zMin: number,
  zMax: number,
  xFracMin: number,
  xFracMax: number,
  region: SurfacePatchRegion,
  offset = 0.005
): THREE.BufferGeometry {
  const resolved = resolveStations(stations);
  if (resolved.length < 2) {
    return new THREE.PlaneGeometry(0.5, 0.5);
  }

  const series = buildStationSeries(resolved);
  const zStart = Math.min(zMin, zMax);
  const zEnd = Math.max(zMin, zMax);

  if (region === 'top') {
    const zSegs = 16;
    const xSegs = 14;
    const x0 = Math.min(xFracMin, xFracMax);
    const x1 = Math.max(xFracMin, xFracMax);
    const grid: THREE.Vector3[][] = [];

    for (let r = 0; r <= zSegs; r++) {
      const z = THREE.MathUtils.lerp(zStart, zEnd, r / zSegs);
      const st = sampleStationAtZ(series, z);
      const row: THREE.Vector3[] = [];
      for (let c = 0; c <= xSegs; c++) {
        const xf = THREE.MathUtils.lerp(x0, x1, c / xSegs);
        row.push(evalTopPoint(st, xf));
      }
      grid.push(row);
    }

    // row cresce em +Z, col cresce em +X => du × dv = (0,0,1) × (1,0,0) = (0,+1,0) (cima!)
    return buildOffsetGridGeometry(grid, offset, false);
  }

  if (region === 'lowerSide' || region === 'upperSide') {
    const buildOneSide = (side: 1 | -1, v0: number, v1: number): THREE.BufferGeometry => {
      const zSegs = 16;
      const vSegs = 8;
      const grid: THREE.Vector3[][] = [];

      for (let r = 0; r <= zSegs; r++) {
        const z = THREE.MathUtils.lerp(zStart, zEnd, r / zSegs);
        const st = sampleStationAtZ(series, z);
        const row: THREE.Vector3[] = [];
        for (let c = 0; c <= vSegs; c++) {
          const v = THREE.MathUtils.lerp(v0, v1, c / vSegs);
          const p =
            region === 'lowerSide'
              ? evalLowerSidePoint(st, v, side)
              : evalUpperSidePoint(st, v, side);
          row.push(p);
        }
        grid.push(row);
      }

      // row cresce em +Z, col cresce em +Y:
      // du × dv = (0,0,1) × (0,1,0) = (-1,0,0).
      // Para side = -1, normal já aponta para fora (-X). Para side = +1, invertemos winding (+X).
      return buildOffsetGridGeometry(grid, offset, side === 1);
    };

    // Interpretação intuitiva de xFracMin/xFracMax para laterais:
    // - ambos >= 0: lado +X, fração vertical [xFracMin, xFracMax]
    // - ambos <= 0: lado -X, fração vertical [|xFracMax|, |xFracMin|]
    // - atravessa 0 (ex: -1 a 1): gera ambos os lados simetricamente [0, 1]
    if (xFracMin < 0 && xFracMax > 0) {
      const vMax = Math.min(1, Math.max(Math.abs(xFracMin), Math.abs(xFracMax)));
      return mergeSimpleGeometries([
        buildOneSide(1, 0, vMax),
        buildOneSide(-1, 0, vMax),
      ]);
    }

    if (xFracMax <= 0) {
      const v0 = THREE.MathUtils.clamp(Math.min(Math.abs(xFracMin), Math.abs(xFracMax)), 0, 1);
      const v1 = THREE.MathUtils.clamp(Math.max(Math.abs(xFracMin), Math.abs(xFracMax)), 0, 1);
      return buildOneSide(-1, v0, Math.max(v0 + 0.01, v1));
    }

    const v0 = THREE.MathUtils.clamp(Math.min(xFracMin, xFracMax), 0, 1);
    const v1 = THREE.MathUtils.clamp(Math.max(xFracMin, xFracMax), 0, 1);
    return buildOneSide(1, v0, Math.max(v0 + 0.01, v1));
  }

  // Regiões 'front' e 'rear'
  const isFront = region === 'front';
  const ySegs = 10;
  const xSegs = 16;
  const x0 = Math.min(xFracMin, xFracMax);
  const x1 = Math.max(xFracMin, xFracMax);

  const zBodyEnd = isFront ? resolved[resolved.length - 1].z : resolved[0].z;
  const zRef = Math.abs(zEnd - zStart) < 0.015 ? (zStart + zEnd) * 0.5 : isFront ? zEnd : zStart;
  const stRef = sampleStationAtZ(series, zRef);
  const stInner = sampleStationAtZ(series, isFront ? zStart : zEnd);

  // Curvatura horizontal natural do nariz/traseira (o centro avança suavemente em relação às quinas)
  const planCurveDepth = isFront ? 0.065 : 0.05;
  const dirZ = isFront ? 1 : -1;

  const grid: THREE.Vector3[][] = [];
  for (let r = 0; r <= ySegs; r++) {
    const v = r / ySegs; // 0 = base, 1 = linha de cintura/topo frontal
    const yBottom = THREE.MathUtils.lerp(stRef.yBottom, stInner.yBottom, 0.2);
    const yTop = THREE.MathUtils.lerp(stRef.yBelt, stInner.yBelt, 0.35);
    const y = THREE.MathUtils.lerp(yBottom, yTop, v);

    // Inclinação longitudinal suave do para-choque (base ligeiramente mais à frente/recuada conforme perfil)
    const zBase = Math.abs(zEnd - zStart) >= 0.015
      ? THREE.MathUtils.lerp(isFront ? zEnd : zStart, isFront ? zStart : zEnd, v)
      : zRef;

    const hw =
      THREE.MathUtils.lerp(stRef.halfWidthBottom, stRef.halfWidthBelt, Math.pow(v, 0.8)) +
      stRef.sideBulge * Math.sin(v * Math.PI) * 0.65;

    const row: THREE.Vector3[] = [];
    for (let c = 0; c <= xSegs; c++) {
      const xf = THREE.MathUtils.lerp(x0, x1, c / xSegs);
      const x = xf * hw;
      const absX = Math.abs(xf);
      // Envolvimento curvo nas quinas (acompanha o arredondamento frontal/traseiro do loft)
      const curveZ = dirZ * planCurveDepth * (Math.cos(absX * Math.PI * 0.5) - 1);
      // Garante que o painel acompanhe a ponta real quando zRef está no extremo
      const zCapBias = Math.abs(zRef - zBodyEnd) < 0.05 ? dirZ * 0.014 * Math.cos(absX * Math.PI * 0.5) : 0;
      row.push(new THREE.Vector3(x, y, zBase + curveZ + zCapBias));
    }
    grid.push(row);
  }

  // row cresce em +Y, col cresce em +X => du × dv = (0,1,0) × (1,0,0) = (0,0,-1) (aponta para -Z).
  // Para 'rear' (-Z), flipWinding = false. Para 'front' (+Z), flipWinding = true.
  return buildOffsetGridGeometry(grid, offset, isFront);
}

/**
 * Cria um para-brisa dianteiro ou vidro traseiro curvo realista, com abaulamento
 * horizontal (wrap-around) e leve curvatura vertical, normais externas e UVs limpos.
 */
export function createCurvedWindshield(
  zBottom: number,
  yBottom: number,
  hwBottom: number,
  zTop: number,
  yTop: number,
  hwTop: number,
  curveDepth = 0.08
): THREE.BufferGeometry {
  const xSegs = 22;
  const ySegs = 10;

  // Para-brisa dianteiro tem zBottom > zTop (inclinado para trás, curvado para +Z).
  // Vidro traseiro tem zBottom < zTop (inclinado para frente, curvado para -Z).
  const isFront = zBottom >= zTop;
  const dirZ = isFront ? 1 : -1;

  const grid: THREE.Vector3[][] = [];
  for (let r = 0; r <= ySegs; r++) {
    const v = r / ySegs; // 0 = base, 1 = topo
    const yBase = THREE.MathUtils.lerp(yBottom, yTop, v);
    const zBase = THREE.MathUtils.lerp(zBottom, zTop, v);
    const hw = THREE.MathUtils.lerp(hwBottom, hwTop, v);

    // Leve arqueamento longitudinal no meio do vidro
    const verticalCrown = Math.sin(v * Math.PI) * curveDepth * 0.18;

    const row: THREE.Vector3[] = [];
    for (let c = 0; c <= xSegs; c++) {
      const xf = -1 + (2 * c) / xSegs; // -1 a +1
      const x = xf * hw;
      const cosArc = Math.cos(Math.abs(xf) * Math.PI * 0.5);
      // Centro do vidro projeta-se suavemente para fora, quinas envolvem as colunas A/C
      const zCurve = dirZ * (curveDepth * cosArc + verticalCrown);
      const yCurve = curveDepth * 0.22 * cosArc * (0.35 + 0.65 * v);
      row.push(new THREE.Vector3(x, yBase + yCurve, zBase + zCurve));
    }
    grid.push(row);
  }

  // row cresce em +Y (base->topo), col cresce em +X (-hw->+hw):
  // du × dv aponta aproximadamente para -Z (para fora no vidro traseiro).
  // No para-brisa dianteiro, precisamos flipWinding = true para a normal apontar para +Z/+Y.
  return buildOffsetGridGeometry(grid, 0, isFront);
}

/**
 * Cria uma caixa de roda interna semicircular (liner escuro) perfeitamente encaixada
 * para dar profundidade realista atrás de cada roda e evitar transparência pelo chassi.
 * O arco fica no plano Y-Z (centro na origem, Y >= 0) e a profundidade estende-se em X ∈ [-depth/2, +depth/2].
 */
export function createWheelWellArch(radius: number, depth: number): THREE.BufferGeometry {
  const segs = 28;
  const halfDepth = depth * 0.5;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // 1. Casca semicircular (visível tanto por dentro quanto por fora com normais para o centro da roda)
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * Math.PI; // 0 (+Z) até PI (-Z), arco superior (Y >= 0)
    const z = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    // Borda esquerda (-halfDepth) e direita (+halfDepth)
    positions.push(-halfDepth, y, z);
    uvs.push(t, 0);

    positions.push(halfDepth, y, z);
    uvs.push(t, 1);
  }

  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;

    // Face interna (voltada para a roda)
    indices.push(a, c, d);
    indices.push(a, d, b);
    // Face externa (evita buraco de qualquer ângulo baixo)
    indices.push(a, d, c);
    indices.push(a, b, d);
  }

  // 2. Parede interna traseira (bloqueia visão através do carro em x = 0)
  const wallCenterIdx = positions.length / 3;
  positions.push(0, 0, 0);
  uvs.push(0.5, 0.5);

  const wallRingStart = positions.length / 3;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const angle = t * Math.PI;
    const z = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    positions.push(0, y, z);
    uvs.push(0.5 + 0.5 * Math.cos(angle), 0.5 + 0.5 * Math.sin(angle));
  }

  for (let i = 0; i < segs; i++) {
    const v1 = wallRingStart + i;
    const v2 = wallRingStart + i + 1;
    indices.push(wallCenterIdx, v1, v2);
    indices.push(wallCenterIdx, v2, v1);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
