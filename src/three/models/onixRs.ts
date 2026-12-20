import * as THREE from 'three';
import type { BuiltCarModel, WrapZone } from '../../types/car';
import { createEmptyZoneMap, type CarMaterialLibrary } from '../materials';
import {
  createCurvedWindshield,
  createLoftedCarBody,
  createSurfacePatch,
  createWheelWellArch,
  type BodyStation,
  type WheelCutout,
} from '../carSculptor';
import {
  createEmblemTexture,
  createGrilleTexture,
  createHeadlightTexture,
  createTaillightTexture,
} from '../detailTextures';

// Blueprint real — Chevrolet Onix RS (2023 Hatch Turbo)
// Comprimento: 4.16m (z de -2.00 a +2.16), Largura: 1.73m (halfWidth máx ~0.865), Altura: 1.47m
// Entre-eixos: 2.55m (FRONT_AXLE_Z = +1.28, REAR_AXLE_Z = -1.27)
const FRONT_AXLE_Z = 1.28;
const REAR_AXLE_Z = -1.27;
const TRACK_HALF_X = 0.76;
const WHEEL_RADIUS = 0.31;
const WHEEL_WIDTH = 0.205;

const ONIX_RS_STATIONS: BodyStation[] = [
  // Traseira hatch moderna (~33°) com ombros largos
  {
    z: -1.97,
    yBottom: 0.30,
    yBelt: 0.90,
    yRoof: 0.92,
    halfWidthBottom: 0.72,
    halfWidthBelt: 0.77,
    halfWidthRoof: 0.68,
    crownY: 0.018,
    sideBulge: 0.024,
  },
  {
    z: -1.86,
    yBottom: 0.25,
    yBelt: 0.96,
    yRoof: 1.01,
    halfWidthBottom: 0.78,
    halfWidthBelt: 0.825,
    halfWidthRoof: 0.70,
    crownY: 0.024,
    sideBulge: 0.032,
  },
  {
    z: -1.62,
    yBottom: 0.24,
    yBelt: 0.98,
    yRoof: 1.19,
    halfWidthBottom: 0.81,
    halfWidthBelt: 0.84,
    halfWidthRoof: 0.64,
    crownY: 0.028,
    sideBulge: 0.036,
  },
  // Topo coluna C / início do teto bi-tom
  {
    z: -1.35,
    yBottom: 0.24,
    yBelt: 0.975,
    yRoof: 1.385,
    halfWidthBottom: 0.815,
    halfWidthBelt: 0.84,
    halfWidthRoof: 0.59,
    crownY: 0.032,
    sideBulge: 0.036,
  },
  // Teto arqueado (atinge 1.47m no centro com crownY)
  {
    z: -0.82,
    yBottom: 0.22,
    yBelt: 0.96,
    yRoof: 1.43,
    halfWidthBottom: 0.81,
    halfWidthBelt: 0.835,
    halfWidthRoof: 0.585,
    crownY: 0.036,
    sideBulge: 0.035,
  },
  {
    z: -0.18,
    yBottom: 0.22,
    yBelt: 0.935,
    yRoof: 1.435,
    halfWidthBottom: 0.81,
    halfWidthBelt: 0.835,
    halfWidthRoof: 0.585,
    crownY: 0.035,
    sideBulge: 0.035,
  },
  // Topo do para-brisa (~59° de inclinação)
  {
    z: 0.26,
    yBottom: 0.22,
    yBelt: 0.92,
    yRoof: 1.405,
    halfWidthBottom: 0.81,
    halfWidthBelt: 0.835,
    halfWidthRoof: 0.595,
    crownY: 0.030,
    sideBulge: 0.034,
  },
  {
    z: 0.64,
    yBottom: 0.23,
    yBelt: 0.91,
    yRoof: 1.16,
    halfWidthBottom: 0.815,
    halfWidthBelt: 0.838,
    halfWidthRoof: 0.65,
    crownY: 0.028,
    sideBulge: 0.035,
  },
  // Base do para-brisa / início do capô (~14° de inclinação)
  {
    z: 1.00,
    yBottom: 0.24,
    yBelt: 0.905,
    yRoof: 0.915,
    halfWidthBottom: 0.82,
    halfWidthBelt: 0.84,
    halfWidthRoof: 0.74,
    crownY: 0.032,
    sideBulge: 0.036,
  },
  {
    z: 1.42,
    yBottom: 0.24,
    yBelt: 0.84,
    yRoof: 0.855,
    halfWidthBottom: 0.82,
    halfWidthBelt: 0.835,
    halfWidthRoof: 0.73,
    crownY: 0.035,
    sideBulge: 0.036,
  },
  {
    z: 1.84,
    yBottom: 0.24,
    yBelt: 0.74,
    yRoof: 0.755,
    halfWidthBottom: 0.79,
    halfWidthBelt: 0.805,
    halfWidthRoof: 0.69,
    crownY: 0.030,
    sideBulge: 0.030,
  },
  // Nariz esportivo / para-choque dianteiro
  {
    z: 2.04,
    yBottom: 0.25,
    yBelt: 0.66,
    yRoof: 0.67,
    halfWidthBottom: 0.73,
    halfWidthBelt: 0.745,
    halfWidthRoof: 0.62,
    crownY: 0.022,
    sideBulge: 0.022,
  },
  {
    z: 2.12,
    yBottom: 0.29,
    yBelt: 0.59,
    yRoof: 0.595,
    halfWidthBottom: 0.64,
    halfWidthBelt: 0.66,
    halfWidthRoof: 0.54,
    crownY: 0.015,
    sideBulge: 0.015,
  },
];

// Recortes de caixa de roda dimensionados para folga limpa sobre o pneu (WHEEL_RADIUS = 0.31)
const ONIX_RS_WHEEL_CUTOUTS: WheelCutout[] = [
  { z: FRONT_AXLE_Z, radius: 0.415 },
  { z: REAR_AXLE_Z, radius: 0.415 },
];

interface ExtrudeOptions {
  depth: number;
  bevelEnabled?: boolean;
  bevelThickness?: number;
  bevelSize?: number;
  bevelSegments?: number;
  curveSegments?: number;
}

function createMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  name: string,
  castShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Extruda perfil 2D no plano lateral (Z, Y) ao longo de X, centralizado em X = 0.
 * Shape x -> +Z, Shape y -> +Y.
 */
function extrudeSideProfile(shape: THREE.Shape, opts: ExtrudeOptions): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: opts.depth,
    bevelEnabled: opts.bevelEnabled ?? true,
    bevelThickness: opts.bevelThickness ?? 0.018,
    bevelSize: opts.bevelSize ?? 0.012,
    bevelSegments: opts.bevelSegments ?? 3,
    curveSegments: opts.curveSegments ?? 20,
  });
  geo.translate(0, 0, -opts.depth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extruda perfil 2D no plano frontal (X, Y) ao longo de Z, centralizado em Z = 0.
 */
function extrudeFrontProfile(shape: THREE.Shape, opts: ExtrudeOptions): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: opts.depth,
    bevelEnabled: opts.bevelEnabled ?? true,
    bevelThickness: opts.bevelThickness ?? 0.014,
    bevelSize: opts.bevelSize ?? 0.01,
    bevelSegments: opts.bevelSegments ?? 3,
    curveSegments: opts.curveSegments ?? 18,
  });
  geo.translate(0, 0, -opts.depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Cria um painel curvo conformado para faróis, grades ou lanternas com UVs limpos [0, 1] x [0, 1].
 */
function createCurvedDetailPanel(params: {
  widthBottom: number;
  widthTop: number;
  height: number;
  curveZ: number;
  tiltZ?: number;
  skewY?: number;
  facing: 'front' | 'rear';
  mirrorU?: boolean;
}): THREE.BufferGeometry {
  const cols = 14;
  const rows = 6;
  const dir = params.facing === 'front' ? 1 : -1;
  const tiltZ = params.tiltZ ?? 0;
  const skewY = params.skewY ?? 0;

  const positions = new Float32Array((rows + 1) * (cols + 1) * 3);
  const uvs = new Float32Array((rows + 1) * (cols + 1) * 2);
  const indices: number[] = [];

  for (let r = 0; r <= rows; r++) {
    const v = r / rows; // 0 = base, 1 = topo
    const halfW = THREE.MathUtils.lerp(params.widthBottom, params.widthTop, v) * 0.5;
    const yBase = (v - 0.5) * params.height;
    const zTilt = (v - 0.5) * tiltZ;

    for (let c = 0; c <= cols; c++) {
      const u = c / cols; // 0 = -X, 1 = +X
      const xf = -1 + 2 * u;
      const x = xf * halfW;
      const y = yBase + xf * skewY;
      // Curvatura suave envolvendo o nariz/traseira
      const zCurve = dir * params.curveZ * (Math.cos(Math.abs(xf) * Math.PI * 0.5) - 1);
      const z = zCurve + zTilt;

      const idx = r * (cols + 1) + c;
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      uvs[idx * 2] = params.mirrorU ? 1 - u : u;
      uvs[idx * 2 + 1] = v;
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = (r + 1) * (cols + 1) + c;
      const d = (r + 1) * (cols + 1) + (c + 1);
      const e = r * (cols + 1) + (c + 1);

      if (params.facing === 'front') {
        indices.push(a, e, d);
        indices.push(a, d, b);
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
 * Constrói o modelo 3D esculpido do Chevrolet Onix RS (2023 Hatch Turbo)
 * usando o motor de lofting automotivo suave (`carSculptor.ts`) e texturas reais (`detailTextures.ts`).
 */
export function buildOnixRs(materials: CarMaterialLibrary): BuiltCarModel {
  const root = new THREE.Group();
  root.name = 'onix-rs-root';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'onix-rs-body';
  root.add(bodyGroup);

  const zoneMeshes = createEmptyZoneMap();
  const bodyMeshes: THREE.Mesh[] = [];
  const glassMeshes: THREE.Mesh[] = [];
  const headlightLensMeshes: THREE.Mesh[] = [];
  const headlightHousingMeshes: THREE.Mesh[] = [];
  const headlightBeamMeshes: THREE.Mesh[] = [];
  const taillightMeshes: THREE.Mesh[] = [];
  const plateMeshes: THREE.Mesh[] = [];

  const registerZone = (zone: WrapZone, mesh: THREE.Mesh): THREE.Mesh => {
    zoneMeshes[zone].push(mesh);
    bodyGroup.add(mesh);
    return mesh;
  };

  const registerBody = (mesh: THREE.Mesh): THREE.Mesh => {
    bodyMeshes.push(mesh);
    bodyGroup.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. CARROCERIA PRINCIPAL ESCULPIDA (LOFT CATMULL-ROM SUAVE)
  // =========================================================================
  const mainBodyGeo = createLoftedCarBody(ONIX_RS_STATIONS, ONIX_RS_WHEEL_CUTOUTS, 56);
  registerBody(createMesh(mainBodyGeo, materials.bodyPaint, 'onix-rs-body-loft'));

  // Assoalho / chassi inferior fechado
  const underbodyGeo = new THREE.BoxGeometry(1.44, 0.06, 3.66);
  const underbody = createMesh(underbodyGeo, materials.darkTrim, 'onix-rs-underbody');
  underbody.position.set(0, 0.23, 0.04);
  bodyGroup.add(underbody);

  // 4 caixas de roda internas (wheel well liners escuros)
  const wheelWellGeo = createWheelWellArch(0.39, 0.30);
  const wheelWellCoords: [number, number][] = [
    [-0.69, FRONT_AXLE_Z],
    [0.69, FRONT_AXLE_Z],
    [-0.69, REAR_AXLE_Z],
    [0.69, REAR_AXLE_Z],
  ];
  for (let i = 0; i < wheelWellCoords.length; i++) {
    const [wx, wz] = wheelWellCoords[i];
    const liner = createMesh(wheelWellGeo, materials.darkTrim, `onix-rs-wheel-well-${i}`);
    liner.position.set(wx, 0.29, wz);
    bodyGroup.add(liner);
  }

  // Interior escuro sutil (painel e bancos) para dar profundidade sob o vidro claro
  const dashGeo = new THREE.BoxGeometry(1.22, 0.20, 0.42);
  const dash = createMesh(dashGeo, materials.darkTrim, 'onix-rs-interior-dash', false);
  dash.position.set(0, 0.94, 0.56);
  bodyGroup.add(dash);

  const seatGeo = new THREE.BoxGeometry(0.42, 0.42, 0.14);
  for (const side of [-1, 1] as const) {
    const seat = createMesh(
      seatGeo,
      materials.darkTrim,
      side < 0 ? 'onix-rs-seat-left' : 'onix-rs-seat-right',
      false,
    );
    seat.position.set(side * 0.30, 1.07, -0.22);
    seat.rotation.x = -0.22;
    bodyGroup.add(seat);
  }

  // =========================================================================
  // 2. ZONA: HOOD (CAPÔ CONFORMADO + VINCOS ESPORTIVOS RS)
  // =========================================================================
  const hoodPatchGeo = createSurfacePatch(ONIX_RS_STATIONS, 1.02, 2.02, -0.88, 0.88, 'top', 0.006);
  registerZone('hood', createMesh(hoodPatchGeo, materials.bodyPaint, 'onix-rs-hood-patch'));

  // Dois vincos longitudinais sutis do capô Onix RS
  const hoodCreaseShape = new THREE.Shape();
  hoodCreaseShape.moveTo(1.06, 0.935);
  hoodCreaseShape.bezierCurveTo(1.38, 0.895, 1.70, 0.81, 1.97, 0.725);
  hoodCreaseShape.lineTo(1.96, 0.708);
  hoodCreaseShape.bezierCurveTo(1.69, 0.79, 1.37, 0.875, 1.05, 0.916);
  hoodCreaseShape.closePath();

  const hoodCreaseGeo = extrudeSideProfile(hoodCreaseShape, {
    depth: 0.055,
    bevelThickness: 0.022,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 18,
  });
  for (const side of [-1, 1] as const) {
    const crease = createMesh(
      hoodCreaseGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-rs-hood-crease-left' : 'onix-rs-hood-crease-right',
    );
    crease.position.x = side * 0.34;
    registerZone('hood', crease);
  }

  // =========================================================================
  // 3. ZONA: ROOF (TETO BI-TOM RS + ANTENA SHARK FIN)
  // =========================================================================
  const roofPatchGeo = createSurfacePatch(ONIX_RS_STATIONS, -1.36, 0.27, -0.97, 0.97, 'top', 0.006);
  registerZone('roof', createMesh(roofPatchGeo, materials.bodyPaint, 'onix-rs-roof-patch'));

  // Antena Shark Fin esportiva no teto
  const sharkFinShape = new THREE.Shape();
  sharkFinShape.moveTo(-0.94, 1.445);
  sharkFinShape.bezierCurveTo(-1.02, 1.485, -1.10, 1.525, -1.17, 1.525);
  sharkFinShape.lineTo(-1.14, 1.435);
  sharkFinShape.closePath();

  const sharkFinGeo = extrudeSideProfile(sharkFinShape, {
    depth: 0.024,
    bevelThickness: 0.009,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 14,
  });
  registerZone('roof', createMesh(sharkFinGeo, materials.bodyPaint, 'onix-rs-shark-fin'));

  // =========================================================================
  // 4. ZONA: FRONT BUMPER (PARA-CHOQUE DIANTEIRO CONFORMADO)
  // =========================================================================
  const frontBumperPatchGeo = createSurfacePatch(
    ONIX_RS_STATIONS,
    1.98,
    2.12,
    -0.98,
    0.98,
    'front',
    0.006,
  );
  registerZone(
    'frontBumper',
    createMesh(frontBumperPatchGeo, materials.bodyPaint, 'onix-rs-front-bumper-patch'),
  );

  // Extensões laterais do para-choque dianteiro até a caixa de roda
  const bumperSideR = createSurfacePatch(ONIX_RS_STATIONS, 1.72, 2.08, 0.05, 0.88, 'lowerSide', 0.006);
  const bumperSideL = createSurfacePatch(ONIX_RS_STATIONS, 1.72, 2.08, -0.88, -0.05, 'lowerSide', 0.006);
  registerZone('frontBumper', createMesh(bumperSideR, materials.bodyPaint, 'onix-rs-front-bumper-right'));
  registerZone('frontBumper', createMesh(bumperSideL, materials.bodyPaint, 'onix-rs-front-bumper-left'));

  // =========================================================================
  // 5. ZONA: FRONT MOUTH (GRANDE GRADE DUPLA DUAL-PORT COLMEIA RS + GRAVATA)
  // =========================================================================
  // Moldura envolvente Dual-Port envelopável
  const frontMouthPatchGeo = createSurfacePatch(
    ONIX_RS_STATIONS,
    2.04,
    2.12,
    -0.68,
    0.68,
    'front',
    0.012,
  );
  registerZone(
    'frontMouth',
    createMesh(frontMouthPatchGeo, materials.bodyPaint, 'onix-rs-front-mouth-surround'),
  );

  // Textura colmeia real da grade RS
  const honeycombBaseTex = createGrilleTexture('honeycomb');

  const upperGrilleTex = honeycombBaseTex.clone();
  upperGrilleTex.needsUpdate = true;
  upperGrilleTex.repeat.set(3.2, 0.65);

  const lowerGrilleTex = honeycombBaseTex.clone();
  lowerGrilleTex.needsUpdate = true;
  lowerGrilleTex.repeat.set(3.4, 1.65);

  const upperGrilleMat = new THREE.MeshStandardMaterial({
    map: upperGrilleTex,
    roughness: 0.55,
    metalness: 0.22,
    envMapIntensity: 0.65,
  });

  const lowerGrilleMat = new THREE.MeshStandardMaterial({
    map: lowerGrilleTex,
    roughness: 0.55,
    metalness: 0.22,
    envMapIntensity: 0.65,
  });

  // Grade superior Dual-Port (estreita entre os faróis)
  const upperGrilleGeo = createCurvedDetailPanel({
    widthBottom: 0.84,
    widthTop: 0.88,
    height: 0.075,
    curveZ: 0.055,
    tiltZ: -0.02,
    facing: 'front',
  });
  const upperGrilleMesh = createMesh(upperGrilleGeo, upperGrilleMat, 'onix-rs-grille-upper', false);
  upperGrilleMesh.position.set(0, 0.618, 2.138);
  bodyGroup.add(upperGrilleMesh);

  // Grande grade inferior colmeia trapezoidal RS
  const lowerGrilleGeo = createCurvedDetailPanel({
    widthBottom: 0.88,
    widthTop: 0.98,
    height: 0.235,
    curveZ: 0.065,
    tiltZ: -0.032,
    facing: 'front',
  });
  const lowerGrilleMesh = createMesh(lowerGrilleGeo, lowerGrilleMat, 'onix-rs-grille-lower', false);
  lowerGrilleMesh.position.set(0, 0.415, 2.156);
  bodyGroup.add(lowerGrilleMesh);

  // Barra divisória horizontal central Dual-Port (envelopável em frontMouth)
  const dividerGeo = createCurvedDetailPanel({
    widthBottom: 0.98,
    widthTop: 0.96,
    height: 0.044,
    curveZ: 0.062,
    tiltZ: -0.008,
    facing: 'front',
  });
  const dividerMesh = createMesh(dividerGeo, materials.bodyPaint, 'onix-rs-grille-divider');
  dividerMesh.position.set(0, 0.558, 2.155);
  registerZone('frontMouth', dividerMesh);

  // Gravata Chevrolet frontal (emblema real com textura procedural)
  const chevyEmblemTex = createEmblemTexture('chevrolet');
  const chevyEmblemMat = new THREE.MeshStandardMaterial({
    map: chevyEmblemTex,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.22,
    metalness: 0.72,
    envMapIntensity: 1.4,
  });

  const frontEmblemGeo = new THREE.PlaneGeometry(0.165, 0.165);
  const frontEmblem = createMesh(frontEmblemGeo, chevyEmblemMat, 'onix-rs-front-emblem', false);
  frontEmblem.position.set(0, 0.562, 2.166);
  bodyGroup.add(frontEmblem);

  // =========================================================================
  // 6. ZONA: FRONT LIP (SPOILER / LIP DIANTEIRO ESPORTIVO RS)
  // =========================================================================
  const frontLipShape = new THREE.Shape();
  frontLipShape.moveTo(-0.77, 0.265);
  frontLipShape.lineTo(-0.71, 0.215);
  frontLipShape.quadraticCurveTo(-0.36, 0.20, 0, 0.20);
  frontLipShape.quadraticCurveTo(0.36, 0.20, 0.71, 0.215);
  frontLipShape.lineTo(0.77, 0.265);
  frontLipShape.lineTo(0.70, 0.275);
  frontLipShape.lineTo(-0.70, 0.275);
  frontLipShape.closePath();

  const frontLipGeo = extrudeFrontProfile(frontLipShape, {
    depth: 0.22,
    bevelThickness: 0.022,
    bevelSize: 0.015,
    bevelSegments: 3,
    curveSegments: 20,
  });
  const frontLip = createMesh(frontLipGeo, materials.bodyPaint, 'onix-rs-front-lip');
  frontLip.position.set(0, 0, 2.04);
  registerZone('frontLip', frontLip);

  // Winglets aerodinâmicos laterais do lip RS
  const lipWingGeo = new THREE.BoxGeometry(0.036, 0.068, 0.20);
  for (const side of [-1, 1] as const) {
    const wing = createMesh(
      lipWingGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-rs-lip-wing-left' : 'onix-rs-lip-wing-right',
    );
    wing.position.set(side * 0.775, 0.242, 1.98);
    wing.rotation.z = side * -0.14;
    registerZone('frontLip', wing);
  }

  // =========================================================================
  // 7. ZONA: SIDE SKIRTS (SAIAS LATERAIS CONFORMADAS + PERFIL RS)
  // =========================================================================
  const skirtPatchR = createSurfacePatch(ONIX_RS_STATIONS, -0.84, 0.86, 0.0, 0.20, 'lowerSide', 0.010);
  const skirtPatchL = createSurfacePatch(ONIX_RS_STATIONS, -0.84, 0.86, -0.20, 0.0, 'lowerSide', 0.010);
  registerZone('sideSkirts', createMesh(skirtPatchR, materials.bodyPaint, 'onix-rs-skirt-patch-right'));
  registerZone('sideSkirts', createMesh(skirtPatchL, materials.bodyPaint, 'onix-rs-skirt-patch-left'));

  const skirtBladeShape = new THREE.Shape();
  skirtBladeShape.moveTo(-0.84, 0.205);
  skirtBladeShape.lineTo(0.86, 0.205);
  skirtBladeShape.lineTo(0.84, 0.255);
  skirtBladeShape.lineTo(-0.82, 0.26);
  skirtBladeShape.closePath();

  const skirtBladeGeo = extrudeSideProfile(skirtBladeShape, {
    depth: 0.045,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 12,
  });
  for (const side of [-1, 1] as const) {
    const blade = createMesh(
      skirtBladeGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-rs-skirt-blade-left' : 'onix-rs-skirt-blade-right',
    );
    blade.position.x = side * 0.825;
    registerZone('sideSkirts', blade);
  }

  // =========================================================================
  // 8. ZONA: B-PILLAR (COLUNA B CONFORMADA À ESTUFA)
  // =========================================================================
  const bPillarR = createSurfacePatch(ONIX_RS_STATIONS, -0.25, -0.08, 0.05, 0.94, 'upperSide', 0.009);
  const bPillarL = createSurfacePatch(ONIX_RS_STATIONS, -0.25, -0.08, -0.94, -0.05, 'upperSide', 0.009);
  registerZone('bPillar', createMesh(bPillarR, materials.bodyPaint, 'onix-rs-bpillar-right'));
  registerZone('bPillar', createMesh(bPillarL, materials.bodyPaint, 'onix-rs-bpillar-left'));

  // =========================================================================
  // 9. ZONA: MIRRORS (RETROVISORES ESPORTIVOS AERODINÂMICOS)
  // =========================================================================
  const mirrorCapShape = new THREE.Shape();
  mirrorCapShape.moveTo(0, 0);
  mirrorCapShape.bezierCurveTo(0.06, 0.022, 0.14, 0.032, 0.19, 0.015);
  mirrorCapShape.quadraticCurveTo(0.22, -0.02, 0.19, -0.072);
  mirrorCapShape.bezierCurveTo(0.13, -0.092, 0.05, -0.082, 0, -0.058);
  mirrorCapShape.closePath();

  const mirrorCapGeo = extrudeFrontProfile(mirrorCapShape, {
    depth: 0.105,
    bevelThickness: 0.022,
    bevelSize: 0.016,
    bevelSegments: 4,
    curveSegments: 16,
  });

  const mirrorStemGeo = new THREE.BoxGeometry(0.085, 0.032, 0.062);
  const mirrorGlassGeo = new THREE.PlaneGeometry(0.135, 0.072);

  for (const side of [-1, 1] as const) {
    const label = side < 0 ? 'left' : 'right';

    const stem = createMesh(mirrorStemGeo, materials.darkTrim, `onix-rs-mirror-stem-${label}`);
    stem.position.set(side * 0.79, 0.955, 0.62);
    stem.rotation.z = side * 0.24;
    bodyGroup.add(stem);

    const cap = createMesh(mirrorCapGeo, materials.bodyPaint, `onix-rs-mirror-cap-${label}`);
    cap.position.set(side * 0.815, 1.02, 0.60);
    cap.scale.x = side;
    cap.rotation.y = side * -0.18;
    registerZone('mirrors', cap);

    const glassFace = createMesh(
      mirrorGlassGeo,
      materials.chrome,
      `onix-rs-mirror-glass-${label}`,
      false,
    );
    glassFace.position.set(side * 0.915, 0.985, 0.53);
    glassFace.rotation.y = Math.PI + side * -0.18;
    bodyGroup.add(glassFace);
  }

  // =========================================================================
  // 10. ZONA: REAR LOWER (DIFUSOR TRASEIRO RS + ALETAS + ESCAPAMENTO)
  // =========================================================================
  const rearLowerPatchGeo = createSurfacePatch(
    ONIX_RS_STATIONS,
    -1.97,
    -1.88,
    -0.88,
    0.88,
    'rear',
    0.008,
  );
  // Recorte visual inferior complementado pelo difusor esculpido RS
  const rearDiffuserShape = new THREE.Shape();
  rearDiffuserShape.moveTo(-0.74, 0.45);
  rearDiffuserShape.lineTo(0.74, 0.45);
  rearDiffuserShape.quadraticCurveTo(0.78, 0.34, 0.71, 0.24);
  rearDiffuserShape.lineTo(-0.71, 0.24);
  rearDiffuserShape.quadraticCurveTo(-0.78, 0.34, -0.74, 0.45);

  const rearDiffuserGeo = extrudeFrontProfile(rearDiffuserShape, {
    depth: 0.14,
    bevelThickness: 0.025,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 18,
  });
  const rearDiffuser = createMesh(rearDiffuserGeo, materials.bodyPaint, 'onix-rs-rear-diffuser');
  rearDiffuser.position.set(0, 0, -1.96);
  registerZone('rearLower', rearDiffuser);

  // Patch conformado na base traseira para envolver o difusor sem frestas
  const rearLowerMesh = createMesh(rearLowerPatchGeo, materials.bodyPaint, 'onix-rs-rear-lower-patch');
  rearLowerMesh.scale.set(0.96, 0.42, 1.0);
  rearLowerMesh.position.set(0, 0.165, -0.012);
  registerZone('rearLower', rearLowerMesh);

  // 4 aletas verticais esportivas do difusor RS
  const finGeo = new THREE.BoxGeometry(0.024, 0.145, 0.095);
  for (const fx of [-0.36, -0.14, 0.14, 0.36]) {
    const fin = createMesh(finGeo, materials.bodyPaint, `onix-rs-diffuser-fin-${fx}`);
    fin.position.set(fx, 0.31, -2.015);
    registerZone('rearLower', fin);
  }

  // Ponteira esportiva cromada saindo do difusor (lado direito)
  const exhaustGeo = new THREE.CylinderGeometry(0.036, 0.04, 0.14, 20);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustTip = createMesh(exhaustGeo, materials.chrome, 'onix-rs-exhaust-tip');
  exhaustTip.position.set(0.49, 0.295, -2.01);
  bodyGroup.add(exhaustTip);

  const exhaustInnerGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.04, 16);
  exhaustInnerGeo.rotateX(Math.PI / 2);
  const exhaustInner = createMesh(exhaustInnerGeo, materials.darkTrim, 'onix-rs-exhaust-inner');
  exhaustInner.position.set(0.49, 0.295, -2.068);
  bodyGroup.add(exhaustInner);

  // =========================================================================
  // 11. ZONA: SPOILER (AEROFÓLIO PRONUNCIADO RS)
  // =========================================================================
  const spoilerProfile = new THREE.Shape();
  spoilerProfile.moveTo(-1.31, 1.405);
  spoilerProfile.bezierCurveTo(-1.46, 1.43, -1.61, 1.44, -1.72, 1.418);
  spoilerProfile.lineTo(-1.70, 1.372);
  spoilerProfile.bezierCurveTo(-1.58, 1.384, -1.43, 1.375, -1.32, 1.365);
  spoilerProfile.closePath();

  const spoilerGeo = extrudeSideProfile(spoilerProfile, {
    depth: 1.22,
    bevelThickness: 0.024,
    bevelSize: 0.014,
    bevelSegments: 4,
    curveSegments: 20,
  });
  registerZone('spoiler', createMesh(spoilerGeo, materials.bodyPaint, 'onix-rs-spoiler-wing'));

  // Abas laterais do aerofólio envolvendo o topo da vigia traseira
  const endplateGeo = new THREE.BoxGeometry(0.038, 0.185, 0.165);
  for (const side of [-1, 1] as const) {
    const endplate = createMesh(
      endplateGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-rs-spoiler-endplate-left' : 'onix-rs-spoiler-endplate-right',
    );
    endplate.position.set(side * 0.615, 1.305, -1.56);
    endplate.rotation.x = 0.56;
    registerZone('spoiler', endplate);
  }

  // =========================================================================
  // 12. VIDROS CURVOS (PARA-BRISA, LATERAIS CONFORMADAS E VIGIA TRASEIRA)
  // =========================================================================
  const windshieldGeo = createCurvedWindshield(0.97, 0.915, 0.70, 0.26, 1.405, 0.56, 0.058);
  const windshield = createMesh(windshieldGeo, materials.glass, 'onix-rs-windshield', false);
  glassMeshes.push(windshield);
  bodyGroup.add(windshield);

  const rearGlassGeo = createCurvedWindshield(-1.82, 0.995, 0.65, -1.36, 1.378, 0.54, 0.048);
  const rearGlass = createMesh(rearGlassGeo, materials.glass, 'onix-rs-rear-glass', false);
  glassMeshes.push(rearGlass);
  bodyGroup.add(rearGlass);

  const sideGlassR = createSurfacePatch(ONIX_RS_STATIONS, -1.32, 0.78, 0.06, 0.91, 'upperSide', 0.005);
  const sideGlassL = createSurfacePatch(ONIX_RS_STATIONS, -1.32, 0.78, -0.91, -0.06, 'upperSide', 0.005);

  const sideGlassMeshR = createMesh(sideGlassR, materials.glass, 'onix-rs-side-glass-right', false);
  const sideGlassMeshL = createMesh(sideGlassL, materials.glass, 'onix-rs-side-glass-left', false);
  glassMeshes.push(sideGlassMeshR, sideGlassMeshL);
  bodyGroup.add(sideGlassMeshR, sideGlassMeshL);

  // =========================================================================
  // 13. FARÓIS PROJETORES AFILADOS + DRLs EM L (COM detailTextures.ts)
  // =========================================================================
  const headlightTex = createHeadlightTexture('onix-rs', false);
  const headlightDetailMat = new THREE.MeshPhysicalMaterial({
    map: headlightTex,
    emissiveMap: headlightTex,
    emissive: new THREE.Color('#dbeafe'),
    emissiveIntensity: 0.45,
    roughness: 0.1,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.5,
  });

  // DRL em L vertical no para-choque dianteiro
  const drlLShape = new THREE.Shape();
  drlLShape.moveTo(0, 0);
  drlLShape.lineTo(0.088, 0);
  drlLShape.lineTo(0.088, 0.022);
  drlLShape.lineTo(0.022, 0.022);
  drlLShape.lineTo(0.022, 0.145);
  drlLShape.lineTo(0, 0.145);
  drlLShape.closePath();

  const drlLBeamGeo = extrudeFrontProfile(drlLShape, {
    depth: 0.014,
    bevelThickness: 0.003,
    bevelSize: 0.002,
    bevelSegments: 2,
  });

  const drlHousingGeo = new THREE.BoxGeometry(0.12, 0.18, 0.028);
  const drlLensGeo = new THREE.BoxGeometry(0.108, 0.168, 0.01);

  for (const side of [-1, 1] as const) {
    const label = side < 0 ? 'left' : 'right';

    // Painel interno texturizado do farol afilado (espelhado para manter seta externa)
    const hlDetailGeo = createCurvedDetailPanel({
      widthBottom: 0.34,
      widthTop: 0.36,
      height: 0.105,
      curveZ: 0.042,
      tiltZ: -0.028,
      skewY: side * 0.022,
      facing: 'front',
      mirrorU: side < 0,
    });
    const hlDetail = createMesh(hlDetailGeo, headlightDetailMat, `onix-rs-headlight-detail-${label}`, false);
    hlDetail.position.set(side * 0.56, 0.655, 2.09);
    hlDetail.rotation.y = side * 0.34;
    bodyGroup.add(hlDetail);

    // Moldura / carcaça externa do farol (responde a headlightSmoke)
    const hlBezelGeo = createCurvedDetailPanel({
      widthBottom: 0.365,
      widthTop: 0.385,
      height: 0.12,
      curveZ: 0.042,
      tiltZ: -0.028,
      skewY: side * 0.022,
      facing: 'front',
    });
    const hlHousing = createMesh(hlBezelGeo, materials.headlightHousing, `onix-rs-headlight-housing-${label}`);
    hlHousing.position.set(side * 0.56, 0.655, 2.082);
    hlHousing.rotation.y = side * 0.34;
    headlightHousingMeshes.push(hlHousing);
    bodyGroup.add(hlHousing);

    // Lente externa translúcida (responde a headlightSmoke sem esconder a textura)
    const hlLens = createMesh(hlDetailGeo, materials.headlightLens, `onix-rs-headlight-lens-${label}`, false);
    hlLens.position.set(side * 0.56, 0.655, 2.097);
    hlLens.rotation.y = side * 0.34;
    headlightLensMeshes.push(hlLens);
    bodyGroup.add(hlLens);

    // Filete LED superior do farol que acende forte quando showLightsOn = true
    const browLedGeo = new THREE.BoxGeometry(0.27, 0.012, 0.012);
    const browLed = createMesh(browLedGeo, materials.headlightBeam, `onix-rs-headlight-brow-${label}`, false);
    browLed.position.set(side * 0.555, 0.695, 2.092);
    browLed.rotation.y = side * 0.34;
    browLed.rotation.z = side * 0.12;
    headlightBeamMeshes.push(browLed);
    bodyGroup.add(browLed);

    // DRL em L vertical nas laterais do para-choque dianteiro
    const drlHousing = createMesh(drlHousingGeo, materials.headlightHousing, `onix-rs-drl-housing-${label}`);
    drlHousing.position.set(side * 0.62, 0.435, 2.092);
    drlHousing.rotation.y = side * 0.36;
    headlightHousingMeshes.push(drlHousing);
    bodyGroup.add(drlHousing);

    const drlBeam = createMesh(drlLBeamGeo, materials.headlightBeam, `onix-rs-drl-beam-${label}`, false);
    drlBeam.position.set(side * 0.655, 0.368, 2.104);
    drlBeam.scale.x = -side;
    drlBeam.rotation.y = side * 0.36;
    headlightBeamMeshes.push(drlBeam);
    bodyGroup.add(drlBeam);

    const drlLens = createMesh(drlLensGeo, materials.headlightLens, `onix-rs-drl-lens-${label}`, false);
    drlLens.position.set(side * 0.62, 0.435, 2.11);
    drlLens.rotation.y = side * 0.36;
    headlightLensMeshes.push(drlLens);
    bodyGroup.add(drlLens);
  }

  // =========================================================================
  // 14. LANTERNAS HORIZONTAIS POLIGONAIS (COM detailTextures.ts) + EMBLEMA
  // =========================================================================
  const taillightTex = createTaillightTexture('onix-rs', false);
  const taillightDetailMat = new THREE.MeshPhysicalMaterial({
    map: taillightTex,
    emissiveMap: taillightTex,
    emissive: new THREE.Color('#ff2233'),
    emissiveIntensity: 0.95,
    roughness: 0.1,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
  });

  const rearReflectorGeo = new THREE.BoxGeometry(0.16, 0.024, 0.018);

  for (const side of [-1, 1] as const) {
    const label = side < 0 ? 'left' : 'right';

    const tlGeo = createCurvedDetailPanel({
      widthBottom: 0.40,
      widthTop: 0.43,
      height: 0.115,
      curveZ: 0.042,
      tiltZ: 0.018,
      skewY: side * 0.008,
      facing: 'rear',
      mirrorU: side < 0,
    });
    const tailDetail = createMesh(tlGeo, taillightDetailMat, `onix-rs-taillight-detail-${label}`, false);
    tailDetail.position.set(side * 0.515, 0.84, -1.975);
    tailDetail.rotation.y = side * -0.18;
    bodyGroup.add(tailDetail);

    // Filete luminoso de freio/posição na base da lanterna (responde a taillightSmoke/showLightsOn)
    const tailBarGeo = new THREE.BoxGeometry(0.36, 0.016, 0.014);
    const tailBar = createMesh(tailBarGeo, materials.taillightLens, `onix-rs-taillight-bar-${label}`, false);
    tailBar.position.set(side * 0.515, 0.79, -1.988);
    tailBar.rotation.y = side * -0.18;
    taillightMeshes.push(tailBar);
    bodyGroup.add(tailBar);

    // Refletor traseiro inferior no para-choque
    const reflector = createMesh(rearReflectorGeo, materials.taillightLens, `onix-rs-rear-reflector-${label}`, false);
    reflector.position.set(side * 0.58, 0.485, -1.998);
    reflector.rotation.y = side * -0.16;
    taillightMeshes.push(reflector);
    bodyGroup.add(reflector);
  }

  // Terceira luz de freio (brake light) central no aerofólio
  const brakeLightGeo = new THREE.BoxGeometry(0.28, 0.022, 0.026);
  const brakeLight = createMesh(brakeLightGeo, materials.taillightLens, 'onix-rs-brake-light', false);
  brakeLight.position.set(0, 1.396, -1.725);
  taillightMeshes.push(brakeLight);
  bodyGroup.add(brakeLight);

  // Gravata Chevrolet traseira central
  const rearEmblemGeo = new THREE.PlaneGeometry(0.145, 0.145);
  const rearEmblem = createMesh(rearEmblemGeo, chevyEmblemMat, 'onix-rs-rear-emblem', false);
  rearEmblem.position.set(0, 0.865, -2.01);
  rearEmblem.rotation.y = Math.PI;
  bodyGroup.add(rearEmblem);

  // =========================================================================
  // 15. MAÇANETAS DAS 4 PORTAS
  // =========================================================================
  const handleGeo = new THREE.BoxGeometry(0.028, 0.028, 0.14);
  const handleZs = [0.06, -0.74];
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < handleZs.length; i++) {
      const handle = createMesh(
        handleGeo,
        materials.bodyPaint,
        `onix-rs-door-handle-${side < 0 ? 'l' : 'r'}-${i}`,
      );
      handle.position.set(side * 0.858, 0.855 + i * 0.018, handleZs[i]);
      registerBody(handle);
    }
  }

  // =========================================================================
  // 16. PLACAS MERCOSUL (FRENTE E TRÁS NA TAMPA)
  // =========================================================================
  const plateFrameGeo = new THREE.BoxGeometry(0.42, 0.142, 0.016);
  const plateFaceGeo = new THREE.PlaneGeometry(0.40, 0.128);

  // Dianteira
  const frontPlateFrame = createMesh(plateFrameGeo, materials.darkTrim, 'onix-rs-front-plate-frame');
  frontPlateFrame.position.set(0, 0.415, 2.156);
  bodyGroup.add(frontPlateFrame);

  const frontPlate = createMesh(plateFaceGeo, materials.plateMat, 'onix-rs-front-plate', false);
  frontPlate.position.set(0, 0.415, 2.166);
  plateMeshes.push(frontPlate);
  bodyGroup.add(frontPlate);

  // Traseira (na tampa do porta-malas)
  const rearPlateFrame = createMesh(plateFrameGeo, materials.darkTrim, 'onix-rs-rear-plate-frame');
  rearPlateFrame.position.set(0, 0.64, -2.005);
  bodyGroup.add(rearPlateFrame);

  const rearPlate = createMesh(plateFaceGeo, materials.plateMat, 'onix-rs-rear-plate', false);
  rearPlate.position.set(0, 0.64, -2.016);
  rearPlate.rotation.y = Math.PI;
  plateMeshes.push(rearPlate);
  bodyGroup.add(rearPlate);

  // =========================================================================
  // 17. 4 WHEEL NODES DIRETAMENTE EM ROOT (FORA DE bodyGroup)
  // =========================================================================
  const wheelDefinitions: { name: string; pos: [number, number, number] }[] = [
    { name: 'wheel-fl', pos: [-TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'wheel-fr', pos: [TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'wheel-rl', pos: [-TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
    { name: 'wheel-rr', pos: [TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
  ];

  const wheelNodes: THREE.Group[] = wheelDefinitions.map(({ name, pos }) => {
    const node = new THREE.Group();
    node.name = name;
    node.position.set(pos[0], pos[1], pos[2]);
    root.add(node);
    return node;
  });

  return {
    root,
    bodyGroup,
    wheelNodes,
    zoneMeshes,
    bodyMeshes,
    glassMeshes,
    headlightLensMeshes,
    headlightHousingMeshes,
    headlightBeamMeshes,
    taillightMeshes,
    plateMeshes,
    wheelRadius: WHEEL_RADIUS,
    wheelWidth: WHEEL_WIDTH,
  };
}
