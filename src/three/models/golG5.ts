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

// Blueprint Real — Volkswagen Gol G5 2010 (4 portas)
// Comprimento: ~3.90m (z: -1.89 a +2.01), Largura: ~1.66m, Altura: ~1.46m, Entre-eixos: 2.465m
const WHEEL_RADIUS = 0.295;
const WHEEL_WIDTH = 0.195;
const FRONT_AXLE_Z = 1.25;
const REAR_AXLE_Z = -1.215;
const TRACK_HALF_X = 0.72;

// Compensação longitudinal para que patches frontais/traseiros abracem exatamente o cap bevel do loft
const FRONT_CAP_Z_BIAS = 0.032;
const REAR_CAP_Z_BIAS = -0.028;

function enableShadows(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * Cria estações derivadas recortadas para uma sub-faixa vertical [yMin, yMax]
 * preservando a interpolação de largura e abaulamento lateral da carroceria original,
 * permitindo usar `createSurfacePatch` em sub-regiões frontais e traseiras.
 */
function sliceStationsVerticalBand(
  stations: BodyStation[],
  yMin: number,
  yMax: number
): BodyStation[] {
  return stations.map((st) => {
    const span = Math.max(0.05, st.yBelt - st.yBottom);
    const t0 = THREE.MathUtils.clamp((yMin - st.yBottom) / span, 0, 1);
    const t1 = THREE.MathUtils.clamp((yMax - st.yBottom) / span, 0, 1);
    const sideBulge = st.sideBulge ?? 0.035;

    const hwAt = (t: number): number =>
      THREE.MathUtils.lerp(st.halfWidthBottom, st.halfWidthBelt, Math.pow(t, 0.78)) +
      sideBulge * Math.sin(t * Math.PI) * 0.45;

    const bandBottom = Math.min(yMin, yMax - 0.02);
    const bandTop = Math.max(yMax, bandBottom + 0.02);

    return {
      ...st,
      yBottom: bandBottom,
      yBelt: bandTop,
      yRoof: Math.max(st.yRoof, bandTop),
      halfWidthBottom: Math.max(0.05, hwAt(t0)),
      halfWidthBelt: Math.max(0.05, hwAt(t1)),
      sideBulge: sideBulge * Math.max(0.18, t1 - t0),
    };
  });
}

/**
 * Aplica um afunilamento trapezoidal suave em X ao longo da altura Y de um patch
 * (ideal para o famoso "Bocão" trapezoidal do Gol G5).
 */
function applyTrapezoidTaper(
  geometry: THREE.BufferGeometry,
  yMin: number,
  yMax: number,
  bottomScaleX: number,
  topScaleX: number
): void {
  const pos = geometry.getAttribute('position');
  const span = Math.max(1e-4, yMax - yMin);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = THREE.MathUtils.clamp((y - yMin) / span, 0, 1);
    const scaleX = THREE.MathUtils.lerp(bottomScaleX, topScaleX, t);
    pos.setX(i, pos.getX(i) * scaleX);
  }
  pos.needsUpdate = true;
  geometry.computeVertexNormals();
}

/**
 * Espelha horizontalmente as coordenadas U de uma geometria (para simetria de texturas L/R).
 */
function mirrorGeometryU(geometry: THREE.BufferGeometry): void {
  const uv = geometry.getAttribute('uv');
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1 - uv.getX(i));
  }
  uv.needsUpdate = true;
}

/**
 * Gera um patch frontal perfeitamente conformado à curvatura do nariz do carro.
 */
function createFrontBandPatch(
  stations: BodyStation[],
  yMin: number,
  yMax: number,
  xFracMin: number,
  xFracMax: number,
  offset: number,
  zInner = 1.91,
  zOuter = 1.97
): THREE.BufferGeometry {
  const sliced = sliceStationsVerticalBand(stations, yMin, yMax);
  const geo = createSurfacePatch(sliced, zInner, zOuter, xFracMin, xFracMax, 'front', offset);
  geo.translate(0, 0, FRONT_CAP_Z_BIAS);
  return geo;
}

/**
 * Gera um patch traseiro perfeitamente conformado à curvatura traseira do carro.
 */
function createRearBandPatch(
  stations: BodyStation[],
  yMin: number,
  yMax: number,
  xFracMin: number,
  xFracMax: number,
  offset: number,
  zOuter = -1.86,
  zInner = -1.81
): THREE.BufferGeometry {
  const sliced = sliceStationsVerticalBand(stations, yMin, yMax);
  const geo = createSurfacePatch(sliced, zOuter, zInner, xFracMin, xFracMax, 'rear', offset);
  geo.translate(0, 0, REAR_CAP_Z_BIAS);
  return geo;
}

export function buildGolG5(materials: CarMaterialLibrary): BuiltCarModel {
  const root = new THREE.Group();
  root.name = 'gol-g5-root';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'gol-g5-body-group';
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
    enableShadows(mesh);
    zoneMeshes[zone].push(mesh);
    return mesh;
  };

  const registerBody = (mesh: THREE.Mesh): THREE.Mesh => {
    enableShadows(mesh);
    bodyMeshes.push(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. ESTACOES LONGITUDINAIS DO VW GOL G5 2010 (4 PORTAS)
  //    Com bevels do loft: ponta traseira ~ -1.898m, dianteira ~ +2.015m (3.91m)
  //    Largura maxima: ~1.66m (halfWidthBelt 0.798 + sideBulge 0.032 = 0.83m)
  //    Altura maxima: ~1.465m (yRoof 1.430 + crownY 0.035)
  // =========================================================================
  const stations: BodyStation[] = [
    // Traseira hatch quase vertical (~16 deg na tampa inferior) e cantos arredondados
    {
      z: -1.86,
      yBottom: 0.25,
      yBelt: 0.935,
      yRoof: 0.96,
      halfWidthBottom: 0.62,
      halfWidthBelt: 0.67,
      halfWidthRoof: 0.61,
      crownY: 0.014,
      sideBulge: 0.018,
    },
    {
      z: -1.78,
      yBottom: 0.235,
      yBelt: 0.94,
      yRoof: 1.01,
      halfWidthBottom: 0.72,
      halfWidthBelt: 0.77,
      halfWidthRoof: 0.635,
      crownY: 0.02,
      sideBulge: 0.026,
    },
    // Base do vidro traseiro + coluna C limpa e espessa
    {
      z: -1.66,
      yBottom: 0.225,
      yBelt: 0.94,
      yRoof: 1.18,
      halfWidthBottom: 0.755,
      halfWidthBelt: 0.795,
      halfWidthRoof: 0.625,
      crownY: 0.026,
      sideBulge: 0.03,
    },
    // Topo da tampa traseira / inicio do teto reto atras
    {
      z: -1.46,
      yBottom: 0.215,
      yBelt: 0.935,
      yRoof: 1.385,
      halfWidthBottom: 0.76,
      halfWidthBelt: 0.798,
      halfWidthRoof: 0.61,
      crownY: 0.032,
      sideBulge: 0.032,
    },
    // Eixo traseiro (REAR_AXLE_Z = -1.215)
    {
      z: REAR_AXLE_Z,
      yBottom: 0.21,
      yBelt: 0.93,
      yRoof: 1.415,
      halfWidthBottom: 0.76,
      halfWidthBelt: 0.798,
      halfWidthRoof: 0.615,
      crownY: 0.034,
      sideBulge: 0.032,
    },
    // Porta traseira
    {
      z: -0.78,
      yBottom: 0.205,
      yBelt: 0.92,
      yRoof: 1.428,
      halfWidthBottom: 0.76,
      halfWidthBelt: 0.796,
      halfWidthRoof: 0.62,
      crownY: 0.035,
      sideBulge: 0.032,
    },
    // Coluna B (ponto mais alto do teto levemente arqueado)
    {
      z: -0.18,
      yBottom: 0.205,
      yBelt: 0.905,
      yRoof: 1.43,
      halfWidthBottom: 0.76,
      halfWidthBelt: 0.796,
      halfWidthRoof: 0.62,
      crownY: 0.035,
      sideBulge: 0.032,
    },
    // Topo do para-brisa / inicio da coluna A
    {
      z: 0.24,
      yBottom: 0.205,
      yBelt: 0.892,
      yRoof: 1.392,
      halfWidthBottom: 0.76,
      halfWidthBelt: 0.796,
      halfWidthRoof: 0.605,
      crownY: 0.032,
      sideBulge: 0.032,
    },
    // Meio do para-brisa (~55 deg)
    {
      z: 0.56,
      yBottom: 0.205,
      yBelt: 0.88,
      yRoof: 1.145,
      halfWidthBottom: 0.76,
      halfWidthBelt: 0.796,
      halfWidthRoof: 0.665,
      crownY: 0.024,
      sideBulge: 0.03,
    },
    // Base do para-brisa / inicio do capo curto inclinado (~13 deg)
    {
      z: 0.86,
      yBottom: 0.21,
      yBelt: 0.87,
      yRoof: 0.89,
      halfWidthBottom: 0.76,
      halfWidthBelt: 0.795,
      halfWidthRoof: 0.735,
      crownY: 0.022,
      sideBulge: 0.03,
    },
    // Eixo dianteiro (FRONT_AXLE_Z = +1.25)
    {
      z: FRONT_AXLE_Z,
      yBottom: 0.21,
      yBelt: 0.818,
      yRoof: 0.832,
      halfWidthBottom: 0.755,
      halfWidthBelt: 0.79,
      halfWidthRoof: 0.715,
      crownY: 0.024,
      sideBulge: 0.03,
    },
    // Frente do capo antes dos farois
    {
      z: 1.62,
      yBottom: 0.215,
      yBelt: 0.745,
      yRoof: 0.756,
      halfWidthBottom: 0.735,
      halfWidthBelt: 0.765,
      halfWidthRoof: 0.685,
      crownY: 0.022,
      sideBulge: 0.024,
    },
    // Curvatura dos farois / para-choque dianteiro
    {
      z: 1.85,
      yBottom: 0.22,
      yBelt: 0.685,
      yRoof: 0.695,
      halfWidthBottom: 0.68,
      halfWidthBelt: 0.705,
      halfWidthRoof: 0.635,
      crownY: 0.018,
      sideBulge: 0.018,
    },
    // Nariz arredondado curto e vertical do Gol G5
    {
      z: 1.97,
      yBottom: 0.235,
      yBelt: 0.64,
      yRoof: 0.648,
      halfWidthBottom: 0.58,
      halfWidthBelt: 0.60,
      halfWidthRoof: 0.55,
      crownY: 0.012,
      sideBulge: 0.012,
    },
  ];

  const wheelCutouts: WheelCutout[] = [
    { z: FRONT_AXLE_Z, radius: WHEEL_RADIUS + 0.055 },
    { z: REAR_AXLE_Z, radius: WHEEL_RADIUS + 0.055 },
  ];

  // =========================================================================
  // 2. CARROCERIA PRINCIPAL LOFTADA SUAVE (80 amostras longitudinais)
  // =========================================================================
  const mainBodyGeo = createLoftedCarBody(stations, wheelCutouts, 80);
  const mainBodyMesh = registerBody(new THREE.Mesh(mainBodyGeo, materials.bodyPaint));
  mainBodyMesh.name = 'gol-g5-lofted-body';
  bodyGroup.add(mainBodyMesh);

  // Assoalho escuro interno e 4 caixas de roda internas
  const underbodyMesh = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.05, 3.45), materials.darkTrim)
  );
  underbodyMesh.position.set(0, 0.215, 0.04);
  bodyGroup.add(underbodyMesh);

  const wellArchGeo = createWheelWellArch(WHEEL_RADIUS + 0.055, 0.27);
  const wheelWellCoords: Array<[number, number]> = [
    [-0.62, FRONT_AXLE_Z],
    [0.62, FRONT_AXLE_Z],
    [-0.62, REAR_AXLE_Z],
    [0.62, REAR_AXLE_Z],
  ];
  for (const [wx, wz] of wheelWellCoords) {
    const well = enableShadows(new THREE.Mesh(wellArchGeo, materials.darkTrim), false, true);
    well.position.set(wx, WHEEL_RADIUS, wz);
    bodyGroup.add(well);
  }

  // =========================================================================
  // 3. ZONAS DE ENVELOPAMENTO CONFORMADAS A LATARIA (10 WrapZones)
  // =========================================================================

  // 3.1 HOOD (Capo rente a curva superior)
  const hoodGeo = createSurfacePatch(stations, 0.87, 1.88, -0.94, 0.94, 'top', 0.006);
  const hoodMesh = registerZone('hood', new THREE.Mesh(hoodGeo, materials.bodyPaint));
  hoodMesh.name = 'zone-hood';
  bodyGroup.add(hoodMesh);

  // 3.2 ROOF (Teto rente a curva superior)
  const roofGeo = createSurfacePatch(stations, -1.43, 0.23, -0.94, 0.94, 'top', 0.006);
  const roofMesh = registerZone('roof', new THREE.Mesh(roofGeo, materials.bodyPaint));
  roofMesh.name = 'zone-roof';
  bodyGroup.add(roofMesh);

  // 3.3 FRONT BUMPER (Para-choque dianteiro rente a curva frontal + quinas laterais baixas)
  const frontBumperGeo = createFrontBandPatch(stations, 0.22, 0.565, -0.97, 0.97, 0.006);
  const frontBumperMesh = registerZone('frontBumper', new THREE.Mesh(frontBumperGeo, materials.bodyPaint));
  frontBumperMesh.name = 'zone-frontBumper';
  bodyGroup.add(frontBumperMesh);

  const frontBumperSideR = registerZone(
    'frontBumper',
    new THREE.Mesh(
      createSurfacePatch(stations, 1.62, 1.94, 0.02, 0.64, 'lowerSide', 0.006),
      materials.bodyPaint
    )
  );
  const frontBumperSideL = registerZone(
    'frontBumper',
    new THREE.Mesh(
      createSurfacePatch(stations, 1.62, 1.94, -0.64, -0.02, 'lowerSide', 0.006),
      materials.bodyPaint
    )
  );
  bodyGroup.add(frontBumperSideR, frontBumperSideL);

  // 3.4 FRONT MOUTH (O famoso "Bocao" central trapezoidal do Gol G5)
  // Conecta a grade superior a abertura inferior atras da placa dianteira
  const frontMouthGeo = createFrontBandPatch(stations, 0.245, 0.645, -0.47, 0.47, 0.009);
  applyTrapezoidTaper(frontMouthGeo, 0.245, 0.645, 0.84, 1.0);
  const frontMouthMesh = registerZone('frontMouth', new THREE.Mesh(frontMouthGeo, materials.bodyPaint));
  frontMouthMesh.name = 'zone-frontMouth';
  bodyGroup.add(frontMouthMesh);

  // 3.5 FRONT LIP (Lip inferior dianteiro fino e elegante rente a base dianteira)
  const frontLipGeo = createFrontBandPatch(stations, 0.195, 0.252, -0.95, 0.95, 0.011, 1.92, 1.97);
  const frontLipMesh = registerZone('frontLip', new THREE.Mesh(frontLipGeo, materials.bodyPaint));
  frontLipMesh.name = 'zone-frontLip';
  bodyGroup.add(frontLipMesh);

  // 3.6 REAR LOWER (Saia/faixa inferior do para-choque traseiro abaixo da placa)
  const rearLowerGeo = createRearBandPatch(stations, 0.235, 0.405, -0.89, 0.89, 0.009);
  const rearLowerMesh = registerZone('rearLower', new THREE.Mesh(rearLowerGeo, materials.bodyPaint));
  rearLowerMesh.name = 'zone-rearLower';
  bodyGroup.add(rearLowerMesh);

  // 3.7 SIDE SKIRTS (Saias laterais rentes entre os arcos de roda)
  const skirtRGeo = createSurfacePatch(stations, -0.84, 0.88, 0.0, 0.16, 'lowerSide', 0.008);
  const skirtLGeo = createSurfacePatch(stations, -0.84, 0.88, -0.16, 0.0, 'lowerSide', 0.008);
  const skirtR = registerZone('sideSkirts', new THREE.Mesh(skirtRGeo, materials.bodyPaint));
  const skirtL = registerZone('sideSkirts', new THREE.Mesh(skirtLGeo, materials.bodyPaint));
  skirtR.name = 'zone-sideSkirts-R';
  skirtL.name = 'zone-sideSkirts-L';
  bodyGroup.add(skirtR, skirtL);

  // 3.8 B-PILLAR (Colunas B rentes a lateral dos vidros, ligeiramente acima do vidro)
  const bPillarRGeo = createSurfacePatch(stations, -0.24, -0.11, 0.04, 0.91, 'upperSide', 0.009);
  const bPillarLGeo = createSurfacePatch(stations, -0.24, -0.11, -0.91, -0.04, 'upperSide', 0.009);
  const bPillarR = registerZone('bPillar', new THREE.Mesh(bPillarRGeo, materials.darkTrim));
  const bPillarL = registerZone('bPillar', new THREE.Mesh(bPillarLGeo, materials.darkTrim));
  bPillarR.name = 'zone-bPillar-R';
  bPillarL.name = 'zone-bPillar-L';
  bodyGroup.add(bPillarR, bPillarL);

  // 3.9 MIRRORS (Retrovisores aerodinamicos suaves montados nas portas)
  const mirrorCapGeo = new THREE.SphereGeometry(0.064, 20, 14);
  mirrorCapGeo.scale(1.28, 0.76, 1.06);

  for (const side of [-1, 1] as const) {
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.785, 0.92, 0.56);

    // Base triangular rente a porta
    const baseMount = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.055, 12), materials.darkTrim)
    );
    baseMount.rotation.z = side * Math.PI * 0.5;
    baseMount.position.set(-side * 0.012, -0.012, 0.015);
    mirrorGroup.add(baseMount);

    // Haste aerodinamica
    const stalk = enableShadows(
      new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.065, 6, 10), materials.darkTrim)
    );
    stalk.rotation.z = side * (Math.PI * 0.5 - 0.25);
    stalk.position.set(side * 0.045, -0.004, 0.0);
    mirrorGroup.add(stalk);

    // Capa aerodinamica envelopavel
    const cap = registerZone('mirrors', new THREE.Mesh(mirrorCapGeo, materials.bodyPaint));
    cap.position.set(side * 0.115, 0.018, -0.012);
    cap.rotation.y = -side * 0.22;
    cap.name = side > 0 ? 'zone-mirrors-R' : 'zone-mirrors-L';
    mirrorGroup.add(cap);

    // Espelho refletivo voltado para tras
    const mirrorGlass = enableShadows(
      new THREE.Mesh(new THREE.CircleGeometry(0.048, 18), materials.chrome),
      false,
      false
    );
    mirrorGlass.scale.set(1.22, 0.78, 1);
    mirrorGlass.position.set(side * 0.115, 0.018, -0.074);
    mirrorGlass.rotation.y = Math.PI - side * 0.22;
    mirrorGroup.add(mirrorGlass);

    bodyGroup.add(mirrorGroup);
  }

  // 3.10 SPOILER (Pequeno aerofolio superior discreto na tampa traseira do Gol G5)
  const spoilerShape = new THREE.Shape();
  spoilerShape.moveTo(0.0, 0.0);
  spoilerShape.lineTo(0.16, 0.016);
  spoilerShape.quadraticCurveTo(0.20, 0.022, 0.19, 0.042);
  spoilerShape.quadraticCurveTo(0.11, 0.046, 0.0, 0.032);
  spoilerShape.closePath();

  const spoilerGeo = new THREE.ExtrudeGeometry(spoilerShape, {
    depth: 1.12,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 4,
    curveSegments: 16,
  });
  spoilerGeo.translate(0, 0, -0.56);
  spoilerGeo.rotateY(Math.PI / 2);
  spoilerGeo.computeVertexNormals();

  // Leve curvatura transversal no aerofolio acompanhando o caimento do teto
  const spPos = spoilerGeo.getAttribute('position');
  for (let i = 0; i < spPos.count; i++) {
    const x = spPos.getX(i);
    const drop = Math.pow(x / 0.58, 2) * 0.026;
    spPos.setY(i, spPos.getY(i) - drop);
  }
  spPos.needsUpdate = true;
  spoilerGeo.computeVertexNormals();

  const spoilerMesh = registerZone('spoiler', new THREE.Mesh(spoilerGeo, materials.bodyPaint));
  spoilerMesh.position.set(0, 1.402, -1.425);
  spoilerMesh.name = 'zone-spoiler';
  bodyGroup.add(spoilerMesh);

  // =========================================================================
  // 4. VIDROS CURVOS (Para-brisa, Vidro Traseiro e Vidros Laterais Conformados)
  // =========================================================================
  const windshieldGeo = createCurvedWindshield(0.86, 0.895, 0.72, 0.24, 1.395, 0.59, 0.072);
  const windshieldMesh = enableShadows(new THREE.Mesh(windshieldGeo, materials.glass), false, true);
  windshieldMesh.name = 'gol-windshield';
  glassMeshes.push(windshieldMesh);
  bodyGroup.add(windshieldMesh);

  // Churrasqueira (cowl) e limpadores dianteiros
  const cowlGeo = createSurfacePatch(stations, 0.82, 0.90, -0.92, 0.92, 'top', 0.009);
  const cowlMesh = enableShadows(new THREE.Mesh(cowlGeo, materials.darkTrim));
  bodyGroup.add(cowlMesh);

  for (const wx of [-0.22, 0.24]) {
    const wiper = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.011, 0.015), materials.darkTrim)
    );
    wiper.position.set(wx, 0.935, 0.84);
    wiper.rotation.set(-0.75, 0, -0.12);
    bodyGroup.add(wiper);
  }

  // Vidro traseiro curvo (tampa hatch quase vertical)
  const rearGlassGeo = createCurvedWindshield(-1.70, 0.975, 0.625, -1.46, 1.375, 0.58, 0.055);
  const rearGlassMesh = enableShadows(new THREE.Mesh(rearGlassGeo, materials.glass), false, true);
  rearGlassMesh.name = 'gol-rear-glass';
  glassMeshes.push(rearGlassMesh);
  bodyGroup.add(rearGlassMesh);

  // Limpador traseiro
  const rearWiperPivot = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.022, 10), materials.darkTrim)
  );
  rearWiperPivot.rotation.x = Math.PI / 2;
  rearWiperPivot.position.set(0, 0.99, -1.755);
  bodyGroup.add(rearWiperPivot);

  const rearWiperBlade = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.014), materials.darkTrim)
  );
  rearWiperBlade.position.set(0.13, 1.002, -1.76);
  rearWiperBlade.rotation.z = 0.08;
  bodyGroup.add(rearWiperBlade);

  // Vidros laterais conformados (deixando a coluna C espessa e limpa atras)
  const sideGlassRGeo = createSurfacePatch(stations, -1.24, 0.72, 0.06, 0.88, 'upperSide', 0.006);
  const sideGlassLGeo = createSurfacePatch(stations, -1.24, 0.72, -0.88, -0.06, 'upperSide', 0.006);
  const sideGlassR = enableShadows(new THREE.Mesh(sideGlassRGeo, materials.glass), false, true);
  const sideGlassL = enableShadows(new THREE.Mesh(sideGlassLGeo, materials.glass), false, true);
  glassMeshes.push(sideGlassR, sideGlassL);
  bodyGroup.add(sideGlassR, sideGlassL);

  // =========================================================================
  // 5. FAROIS DIANTEIROS COM TEXTURA REAL ('gol-g5') + MILHAS
  // =========================================================================
  const headlightTex = createHeadlightTexture('gol-g5', false);
  const headlightDetailMat = new THREE.MeshStandardMaterial({
    map: headlightTex,
    roughness: 0.22,
    metalness: 0.42,
    envMapIntensity: 1.2,
  });

  for (const side of [-1, 1] as const) {
    const xMin = side === 1 ? 0.45 : -0.94;
    const xMax = side === 1 ? 0.94 : -0.45;

    // 1) Carcaca interna (responde ao headlightSmoke)
    const housingGeo = createFrontBandPatch(stations, 0.56, 0.68, xMin, xMax, 0.008);
    const housingMesh = enableShadows(new THREE.Mesh(housingGeo, materials.headlightHousing));
    headlightHousingMeshes.push(housingMesh);
    bodyGroup.add(housingMesh);

    // 2) Textura otica detalhada (dupla parabola + seta ambar externa + sobrancelha)
    const detailGeo = createFrontBandPatch(stations, 0.562, 0.678, xMin, xMax, 0.011);
    if (side === -1) {
      mirrorGeometryU(detailGeo);
    }
    const detailMesh = enableShadows(new THREE.Mesh(detailGeo, headlightDetailMat), false, true);
    bodyGroup.add(detailMesh);

    // 3) Feixe luminoso / pingos de luz (responde ao showLightsOn)
    const beamXMin = side === 1 ? 0.51 : -0.78;
    const beamXMax = side === 1 ? 0.78 : -0.51;
    const beamGeo = createFrontBandPatch(stations, 0.59, 0.642, beamXMin, beamXMax, 0.013);
    const beamMesh = enableShadows(new THREE.Mesh(beamGeo, materials.headlightBeam), false, false);
    headlightBeamMeshes.push(beamMesh);
    bodyGroup.add(beamMesh);

    // 4) Lente externa transparente de policarbonato (responde ao headlightSmoke)
    const lensGeo = createFrontBandPatch(stations, 0.558, 0.682, xMin, xMax, 0.015);
    const lensMesh = enableShadows(new THREE.Mesh(lensGeo, materials.headlightLens), false, false);
    headlightLensMeshes.push(lensMesh);
    bodyGroup.add(lensMesh);

    // Nicho + farol de neblina (milha) no canto inferior do para-choque
    const fogXMin = side === 1 ? 0.54 : -0.84;
    const fogXMax = side === 1 ? 0.84 : -0.54;
    const fogNicheGeo = createFrontBandPatch(stations, 0.28, 0.385, fogXMin, fogXMax, 0.011);
    const fogNiche = enableShadows(new THREE.Mesh(fogNicheGeo, materials.darkTrim));
    bodyGroup.add(fogNiche);

    const fogBeamXMin = side === 1 ? 0.63 : -0.75;
    const fogBeamXMax = side === 1 ? 0.75 : -0.63;
    const fogBeamGeo = createFrontBandPatch(stations, 0.305, 0.362, fogBeamXMin, fogBeamXMax, 0.014);
    const fogBeam = enableShadows(new THREE.Mesh(fogBeamGeo, materials.headlightBeam), false, false);
    headlightBeamMeshes.push(fogBeam);
    bodyGroup.add(fogBeam);
  }

  // =========================================================================
  // 6. GRADES HORIZONTAIS ('horizontal-slats') + EMBLEMA VW FRONTAL
  // =========================================================================
  const grilleTex = createGrilleTexture('horizontal-slats');
  const grilleMat = new THREE.MeshStandardMaterial({
    map: grilleTex,
    roughness: 0.52,
    metalness: 0.25,
    envMapIntensity: 0.7,
  });

  // Grade superior horizontal estreita entre os farois
  const upperGrilleGeo = createFrontBandPatch(stations, 0.575, 0.658, -0.45, 0.45, 0.012);
  const upperGrilleMesh = enableShadows(new THREE.Mesh(upperGrilleGeo, grilleMat));
  bodyGroup.add(upperGrilleMesh);

  // Friso cromado sutil na base da grade superior
  const grilleChromeGeo = createFrontBandPatch(stations, 0.568, 0.577, -0.44, 0.44, 0.014);
  const grilleChromeMesh = enableShadows(new THREE.Mesh(grilleChromeGeo, materials.chrome));
  bodyGroup.add(grilleChromeMesh);

  // Abertura inferior trapezoidal dentro do bocao
  const lowerGrilleGeo = createFrontBandPatch(stations, 0.262, 0.368, -0.37, 0.37, 0.012);
  applyTrapezoidTaper(lowerGrilleGeo, 0.262, 0.368, 0.9, 1.0);
  const lowerGrilleMesh = enableShadows(new THREE.Mesh(lowerGrilleGeo, grilleMat));
  bodyGroup.add(lowerGrilleMesh);

  // Emblema VW nitido frontal (centralizado na grade superior)
  const vwEmblemTex = createEmblemTexture('vw');
  const vwEmblemMat = new THREE.MeshStandardMaterial({
    map: vwEmblemTex,
    transparent: true,
    alphaTest: 0.1,
    roughness: 0.18,
    metalness: 0.75,
    envMapIntensity: 1.5,
  });

  const frontEmblemDisc = enableShadows(
    new THREE.Mesh(new THREE.CircleGeometry(0.062, 32), vwEmblemMat),
    false,
    false
  );
  frontEmblemDisc.position.set(0, 0.618, 2.026);
  frontEmblemDisc.rotation.x = -0.1;
  bodyGroup.add(frontEmblemDisc);

  // =========================================================================
  // 7. LANTERNAS TRASEIRAS NOS CANTOS DA CARROCERIA ('gol-g5') + EMBLEMA VW
  // =========================================================================
  const taillightTex = createTaillightTexture('gol-g5', false);
  const taillightDetailMat = new THREE.MeshPhysicalMaterial({
    map: taillightTex,
    roughness: 0.14,
    metalness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.4,
  });

  for (const side of [-1, 1] as const) {
    // Montadas nos cantos externos da carroceria (NAO na tampa do porta-malas!)
    const xMin = side === 1 ? 0.56 : -0.94;
    const xMax = side === 1 ? 0.94 : -0.56;

    // Painel principal com textura Gol G5 (terco superior cristal + dois tercos rubi)
    const tlDetailGeo = createRearBandPatch(stations, 0.66, 0.90, xMin, xMax, 0.011);
    if (side === -1) {
      mirrorGeometryU(tlDetailGeo);
    }
    const tlDetailMesh = enableShadows(new THREE.Mesh(tlDetailGeo, taillightDetailMat));
    bodyGroup.add(tlDetailMesh);

    // Sobreposicao luminosa / fume nos dois tercos inferiores rubi (em taillightMeshes)
    const tlGlowGeo = createRearBandPatch(stations, 0.662, 0.818, xMin, xMax, 0.014);
    const tlGlowMesh = enableShadows(new THREE.Mesh(tlGlowGeo, materials.taillightLens), false, false);
    taillightMeshes.push(tlGlowMesh);
    bodyGroup.add(tlGlowMesh);
  }

  // Emblema VW nitido na tampa traseira lisa (sem placa na tampa!)
  const rearEmblemDisc = enableShadows(
    new THREE.Mesh(new THREE.CircleGeometry(0.056, 32), vwEmblemMat),
    false,
    false
  );
  rearEmblemDisc.position.set(0, 0.79, -1.912);
  rearEmblemDisc.rotation.y = Math.PI;
  rearEmblemDisc.rotation.x = 0.06;
  bodyGroup.add(rearEmblemDisc);

  // Refletores vermelhos finos nos cantos inferiores do para-choque traseiro
  for (const side of [-1, 1] as const) {
    const xMin = side === 1 ? 0.58 : -0.82;
    const xMax = side === 1 ? 0.82 : -0.58;
    const refGeo = createRearBandPatch(stations, 0.34, 0.372, xMin, xMax, 0.012);
    const refMesh = enableShadows(new THREE.Mesh(refGeo, materials.taillightLens), false, false);
    taillightMeshes.push(refMesh);
    bodyGroup.add(refMesh);
  }

  // =========================================================================
  // 8. PLACAS MERCOSUL (Dianteira no centro do bocao + Traseira NO PARA-CHOQUE)
  // =========================================================================
  const plateWidth = 0.40;
  const plateHeight = 0.13;

  // Placa dianteira (no centro do para-choque / bocao)
  const frontPlateBacking = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(plateWidth + 0.018, plateHeight + 0.016, 0.014), materials.darkTrim)
  );
  frontPlateBacking.position.set(0, 0.44, 2.025);
  bodyGroup.add(frontPlateBacking);

  const frontPlate = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(plateWidth, plateHeight), materials.plateMat),
    false,
    false
  );
  frontPlate.position.set(0, 0.44, 2.033);
  frontPlate.name = 'plate-front';
  plateMeshes.push(frontPlate);
  bodyGroup.add(frontPlate);

  // Placa traseira NO PARA-CHOQUE TRASEIRO (tampa do porta-malas lisa acima!)
  const rearPlateBacking = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(plateWidth + 0.02, plateHeight + 0.016, 0.014), materials.darkTrim)
  );
  rearPlateBacking.position.set(0, 0.485, -1.912);
  bodyGroup.add(rearPlateBacking);

  const rearPlate = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(plateWidth, plateHeight), materials.plateMat),
    false,
    false
  );
  rearPlate.position.set(0, 0.485, -1.92);
  rearPlate.rotation.y = Math.PI;
  rearPlate.name = 'plate-rear';
  plateMeshes.push(rearPlate);
  bodyGroup.add(rearPlate);

  // =========================================================================
  // 9. DETALHES DE ACABAMENTO (4 Macanetas, Antena de Teto, Escapamento)
  // =========================================================================
  const handleGeo = new THREE.CapsuleGeometry(0.012, 0.105, 4, 8);
  handleGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    for (const hz of [0.02, -0.78]) {
      const handle = registerBody(new THREE.Mesh(handleGeo, materials.bodyPaint));
      handle.position.set(side * 0.822, 0.785, hz);
      handle.scale.set(0.72, 1.0, 1.0);
      bodyGroup.add(handle);
    }
  }

  // Antena traseira classica do Gol G5
  const antennaBase = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.024, 0.016, 12), materials.darkTrim)
  );
  antennaBase.position.set(0, 1.44, -1.16);
  bodyGroup.add(antennaBase);

  const antennaMast = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0055, 0.15, 8), materials.darkTrim)
  );
  antennaMast.position.set(0, 1.498, -1.215);
  antennaMast.rotation.x = -0.68;
  bodyGroup.add(antennaMast);

  // Ponteira de escapamento esquerda discreta sob a saia traseira
  const exhaustTip = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.028, 0.11, 16, 1, true), materials.chrome)
  );
  exhaustTip.rotation.x = Math.PI / 2;
  exhaustTip.position.set(-0.46, 0.215, -1.86);
  bodyGroup.add(exhaustTip);

  // =========================================================================
  // 10. 4 WHEEL NODES DIRETAMENTE EM ROOT (FL, FR, RL, RR — fora de bodyGroup)
  // =========================================================================
  const wheelConfigs: Array<{ name: string; pos: [number, number, number] }> = [
    { name: 'wheel-FL', pos: [-TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'wheel-FR', pos: [TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'wheel-RL', pos: [-TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
    { name: 'wheel-RR', pos: [TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
  ];

  const wheelNodes: THREE.Group[] = wheelConfigs.map(({ name, pos }) => {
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
