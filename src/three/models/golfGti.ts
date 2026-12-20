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

// Blueprint real: Volkswagen Golf MK7 GTI (2016)
// Comprimento: 4.27m (z de -2.08 a +2.19) | Largura: 1.80m | Altura: 1.44m | Entre-eixos: 2.63m
const FRONT_AXLE_Z = 1.33;
const REAR_AXLE_Z = -1.30;
const TRACK_HALF_X = 0.78;
const WHEEL_RADIUS = 0.32;
const WHEEL_WIDTH = 0.225;

const BODY_STATIONS: BodyStation[] = [
  // Traseira inferior / para-choque traseiro (-2.05 + bevel traseiro => -2.082m)
  {
    z: -2.05,
    yBottom: 0.22,
    yBelt: 0.87,
    yRoof: 0.90,
    halfWidthBottom: 0.74,
    halfWidthBelt: 0.78,
    halfWidthRoof: 0.70,
    crownY: 0.02,
    sideBulge: 0.02,
  },
  // Base do vidro traseiro / ombro da tampa hatch
  {
    z: -1.94,
    yBottom: 0.20,
    yBelt: 0.99,
    yRoof: 1.01,
    halfWidthBottom: 0.82,
    halfWidthBelt: 0.855,
    halfWidthRoof: 0.74,
    crownY: 0.022,
    sideBulge: 0.028,
  },
  // Borda traseira do teto / topo do vidro hatch (~23° perfil traseiro tenso)
  {
    z: -1.72,
    yBottom: 0.19,
    yBelt: 1.005,
    yRoof: 1.372,
    halfWidthBottom: 0.845,
    halfWidthBelt: 0.868,
    halfWidthRoof: 0.615,
    crownY: 0.028,
    sideBulge: 0.032,
  },
  // Eixo traseiro / icônica coluna C larga do Golf MK7
  {
    z: -1.30,
    yBottom: 0.18,
    yBelt: 0.99,
    yRoof: 1.402,
    halfWidthBottom: 0.855,
    halfWidthBelt: 0.872,
    halfWidthRoof: 0.632,
    crownY: 0.034,
    sideBulge: 0.035,
  },
  // Centro do teto plano baixo (1.406 + 0.034 = 1.44m)
  {
    z: -0.50,
    yBottom: 0.175,
    yBelt: 0.97,
    yRoof: 1.406,
    halfWidthBottom: 0.855,
    halfWidthBelt: 0.870,
    halfWidthRoof: 0.635,
    crownY: 0.034,
    sideBulge: 0.035,
  },
  // Topo do para-brisa
  {
    z: 0.14,
    yBottom: 0.172,
    yBelt: 0.95,
    yRoof: 1.394,
    halfWidthBottom: 0.855,
    halfWidthBelt: 0.868,
    halfWidthRoof: 0.632,
    crownY: 0.034,
    sideBulge: 0.035,
  },
  // Meio do para-brisa (~59° de inclinação)
  {
    z: 0.50,
    yBottom: 0.172,
    yBelt: 0.935,
    yRoof: 1.19,
    halfWidthBottom: 0.855,
    halfWidthBelt: 0.868,
    halfWidthRoof: 0.695,
    crownY: 0.026,
    sideBulge: 0.035,
  },
  // Base do para-brisa / início do capô longo
  {
    z: 0.86,
    yBottom: 0.174,
    yBelt: 0.915,
    yRoof: 0.945,
    halfWidthBottom: 0.855,
    halfWidthBelt: 0.870,
    halfWidthRoof: 0.775,
    crownY: 0.026,
    sideBulge: 0.035,
  },
  // Eixo dianteiro / capô baixo (~11° de queda)
  {
    z: 1.33,
    yBottom: 0.176,
    yBelt: 0.845,
    yRoof: 0.868,
    halfWidthBottom: 0.855,
    halfWidthBelt: 0.872,
    halfWidthRoof: 0.785,
    crownY: 0.028,
    sideBulge: 0.032,
  },
  // Frente do capô / para-lamas dianteiros
  {
    z: 1.88,
    yBottom: 0.182,
    yBelt: 0.745,
    yRoof: 0.768,
    halfWidthBottom: 0.83,
    halfWidthBelt: 0.85,
    halfWidthRoof: 0.755,
    crownY: 0.028,
    sideBulge: 0.028,
  },
  // Transição nariz / faróis afilados
  {
    z: 2.06,
    yBottom: 0.188,
    yBelt: 0.695,
    yRoof: 0.72,
    halfWidthBottom: 0.79,
    halfWidthBelt: 0.815,
    halfWidthRoof: 0.715,
    crownY: 0.025,
    sideBulge: 0.024,
  },
  // Ponta frontal do para-choque (+2.155 + bevel frontal => +2.193m)
  {
    z: 2.155,
    yBottom: 0.195,
    yBelt: 0.64,
    yRoof: 0.665,
    halfWidthBottom: 0.72,
    halfWidthBelt: 0.745,
    halfWidthRoof: 0.64,
    crownY: 0.022,
    sideBulge: 0.018,
  },
];

const WHEEL_CUTOUTS: WheelCutout[] = [
  { z: FRONT_AXLE_Z, radius: WHEEL_RADIUS + 0.035 },
  { z: REAR_AXLE_Z, radius: WHEEL_RADIUS + 0.035 },
];

function configureMesh(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * Deriva estações com faixa vertical [yLow, yHigh] mantendo exatamente a largura
 * e curvatura da carroceria naquelas alturas, permitindo recortar sub-painéis
 * perfeitamente conformados via `createSurfacePatch` na frente e traseira.
 */
function sliceStationsVertical(
  stations: BodyStation[],
  yLow: number,
  yHigh: number
): BodyStation[] {
  return stations.map((s) => {
    const span = Math.max(0.05, s.yBelt - s.yBottom);
    const tLow = THREE.MathUtils.clamp((yLow - s.yBottom) / span, 0, 1);
    const tHigh = THREE.MathUtils.clamp((yHigh - s.yBottom) / span, 0, 1);
    const hwLow = THREE.MathUtils.lerp(s.halfWidthBottom, s.halfWidthBelt, Math.pow(tLow, 0.8));
    const hwHigh = THREE.MathUtils.lerp(s.halfWidthBottom, s.halfWidthBelt, Math.pow(tHigh, 0.8));

    return {
      ...s,
      yBottom: yLow,
      yBelt: yHigh,
      yRoof: Math.max(s.yRoof, yHigh + 0.02),
      halfWidthBottom: hwLow,
      halfWidthBelt: hwHigh,
    };
  });
}

/**
 * Espelha a coordenada U de uma BufferGeometry para que texturas assimétricas
 * (faróis e lanternas esquerda/direita) fiquem perfeitamente simétricas.
 */
function flipGeometryU(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const uv = geometry.getAttribute('uv');
  if (uv) {
    for (let i = 0; i < uv.count; i++) {
      uv.setX(i, 1 - uv.getX(i));
    }
    uv.needsUpdate = true;
  }
  return geometry;
}

function extrudeTopShape(
  shape: THREE.Shape,
  thickness: number,
  bevelThickness = 0.008,
  bevelSize = 0.008,
  bevelSegments = 3,
  curveSegments = 18
): THREE.ExtrudeGeometry {
  const depth = Math.max(0.004, thickness - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function extrudeSideShape(
  shape: THREE.Shape,
  width: number,
  bevelThickness = 0.006,
  bevelSize = 0.006,
  bevelSegments = 3,
  curveSegments = 14
): THREE.ExtrudeGeometry {
  const depth = Math.max(0.004, width - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  geo.translate(0, 0, -depth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function extrudeFrontShape(
  shape: THREE.Shape,
  depth: number,
  bevelThickness = 0.014,
  bevelSize = 0.014,
  bevelSegments = 3,
  curveSegments = 14
): THREE.ExtrudeGeometry {
  const innerDepth = Math.max(0.004, depth - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerDepth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  geo.translate(0, 0, -innerDepth / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildGolfGti(materials: CarMaterialLibrary): BuiltCarModel {
  const root = new THREE.Group();
  root.name = 'vw-golf-mk7-gti';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'body-group';
  root.add(bodyGroup);

  const zoneMeshes = createEmptyZoneMap();
  const bodyMeshes: THREE.Mesh[] = [];
  const glassMeshes: THREE.Mesh[] = [];
  const headlightLensMeshes: THREE.Mesh[] = [];
  const headlightHousingMeshes: THREE.Mesh[] = [];
  const headlightBeamMeshes: THREE.Mesh[] = [];
  const taillightMeshes: THREE.Mesh[] = [];
  const plateMeshes: THREE.Mesh[] = [];

  const registerZone = (zone: WrapZone, mesh: THREE.Mesh) => {
    zoneMeshes[zone].push(mesh);
  };

  // =========================================================================
  // 1. CARROCERIA PRINCIPAL ESCULPIDA (LOFT CATMULL-ROM SUAVE + ARCOS DE RODA)
  // =========================================================================
  const bodyGeo = createLoftedCarBody(BODY_STATIONS, WHEEL_CUTOUTS, 56);
  const bodyMesh = configureMesh(new THREE.Mesh(bodyGeo, materials.bodyPaint));
  bodyMesh.name = 'golf-gti-body-shell';
  bodyGroup.add(bodyMesh);
  bodyMeshes.push(bodyMesh);

  // Assoalho escuro sob o chassi
  const underbody = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 3.74), materials.darkTrim),
    true,
    true
  );
  underbody.position.set(0, 0.175, 0.02);
  bodyGroup.add(underbody);

  // =========================================================================
  // 2. CAIXAS DE RODA INTERNAS (4 LINERS ESCUROS)
  // =========================================================================
  const wheelWellGeo = createWheelWellArch(WHEEL_RADIUS + 0.055, WHEEL_WIDTH + 0.14);
  for (const side of [-1, 1] as const) {
    for (const axleZ of [FRONT_AXLE_Z, REAR_AXLE_Z]) {
      const liner = configureMesh(
        new THREE.Mesh(wheelWellGeo.clone(), materials.darkTrim),
        false,
        true
      );
      liner.position.set(side * (TRACK_HALF_X - 0.04), WHEEL_RADIUS, axleZ);
      bodyGroup.add(liner);
    }
  }
  wheelWellGeo.dispose();

  // =========================================================================
  // 3. VIDROS CURVOS (PARA-BRISA, VIDRO TRASEIRO HATCH E VIDROS LATERAIS)
  // =========================================================================
  // Para-brisa dianteiro curvo (~59°)
  const windshieldGeo = createCurvedWindshield(0.87, 0.945, 0.745, 0.145, 1.385, 0.61, 0.072);
  const windshield = configureMesh(new THREE.Mesh(windshieldGeo, materials.glass), false, true);
  bodyGroup.add(windshield);
  glassMeshes.push(windshield);

  // Vidro traseiro hatch curvo (~23°-30°)
  const rearGlassGeo = createCurvedWindshield(-1.93, 1.005, 0.695, -1.71, 1.365, 0.585, 0.052);
  const rearGlass = configureMesh(new THREE.Mesh(rearGlassGeo, materials.glass), false, true);
  bodyGroup.add(rearGlass);
  glassMeshes.push(rearGlass);

  // Vidros laterais conformados à estufa (deixando a coluna C larga do Golf limpa!)
  // Porta dianteira (+X e -X)
  const frontGlassRight = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -0.09, 0.72, 0.06, 0.89, 'upperSide', 0.006),
      materials.glass
    ),
    false,
    true
  );
  const frontGlassLeft = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -0.09, 0.72, -0.89, -0.06, 'upperSide', 0.006),
      materials.glass
    ),
    false,
    true
  );
  bodyGroup.add(frontGlassRight, frontGlassLeft);
  glassMeshes.push(frontGlassRight, frontGlassLeft);

  // Porta traseira (+X e -X) terminando em z = -1.18 para destacar a icônica coluna C larga do Golf
  const rearGlassRight = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -1.18, -0.22, 0.06, 0.89, 'upperSide', 0.006),
      materials.glass
    ),
    false,
    true
  );
  const rearGlassLeft = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -1.18, -0.22, -0.89, -0.06, 'upperSide', 0.006),
      materials.glass
    ),
    false,
    true
  );
  bodyGroup.add(rearGlassRight, rearGlassLeft);
  glassMeshes.push(rearGlassRight, rearGlassLeft);

  // Pestana/friso de borracha na base dos vidros laterais
  const beltTrimRight = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -1.20, 0.74, 0.0, 0.06, 'upperSide', 0.007),
      materials.darkTrim
    ),
    false,
    true
  );
  const beltTrimLeft = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -1.20, 0.74, -0.06, 0.0, 'upperSide', 0.007),
      materials.darkTrim
    ),
    false,
    true
  );
  bodyGroup.add(beltTrimRight, beltTrimLeft);

  // =========================================================================
  // 4. ZONA: bPillar (Coluna B conformada entre vidros dianteiro e traseiro)
  // =========================================================================
  const bPillarRight = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -0.23, -0.08, 0.04, 0.92, 'upperSide', 0.009),
      materials.wraps['black-piano']
    )
  );
  const bPillarLeft = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -0.23, -0.08, -0.92, -0.04, 'upperSide', 0.009),
      materials.wraps['black-piano']
    )
  );
  bodyGroup.add(bPillarRight, bPillarLeft);
  registerZone('bPillar', bPillarRight);
  registerZone('bPillar', bPillarLeft);

  // =========================================================================
  // 5. ZONA: roof (Teto conformado + antena barbatana de tubarão)
  // =========================================================================
  const roofPatch = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -1.68, 0.13, -0.94, 0.94, 'top', 0.006),
      materials.bodyPaint
    )
  );
  bodyGroup.add(roofPatch);
  registerZone('roof', roofPatch);

  // Antena barbatana de tubarão esculpida
  const finShape = new THREE.Shape();
  finShape.moveTo(0.075, 0);
  finShape.quadraticCurveTo(-0.01, 0.056, -0.075, 0.068);
  finShape.lineTo(-0.088, 0);
  finShape.closePath();
  const sharkFin = configureMesh(
    new THREE.Mesh(extrudeSideShape(finShape, 0.026, 0.005, 0.005, 2, 12), materials.bodyPaint)
  );
  sharkFin.position.set(0, 1.412, -1.36);
  bodyGroup.add(sharkFin);
  registerZone('roof', sharkFin);

  // =========================================================================
  // 6. ZONA: hood (Capô conformado à lataria + vincos sutis GTI)
  // =========================================================================
  const hoodPatch = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, 0.89, 2.07, -0.92, 0.92, 'top', 0.006),
      materials.bodyPaint
    )
  );
  bodyGroup.add(hoodPatch);
  registerZone('hood', hoodPatch);

  // =========================================================================
  // 7. ZONA: frontBumper (Para-choque dianteiro conformado frente + laterais)
  // =========================================================================
  const frontBumperMain = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, 2.04, 2.155, -0.96, 0.96, 'front', 0.008),
      materials.bodyPaint
    )
  );
  const frontBumperSideRight = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, 1.72, 2.14, 0.0, 0.78, 'lowerSide', 0.007),
      materials.bodyPaint
    )
  );
  const frontBumperSideLeft = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, 1.72, 2.14, -0.78, 0.0, 'lowerSide', 0.007),
      materials.bodyPaint
    )
  );
  bodyGroup.add(frontBumperMain, frontBumperSideRight, frontBumperSideLeft);
  registerZone('frontBumper', frontBumperMain);
  registerZone('frontBumper', frontBumperSideRight);
  registerZone('frontBumper', frontBumperSideLeft);

  // =========================================================================
  // 8. ZONA: frontMouth (Grade colmeia GTI + área central esportiva + aletas)
  // =========================================================================
  // Boca inferior central envelopável
  const lowerMouthStations = sliceStationsVertical(BODY_STATIONS, 0.21, 0.43);
  const lowerMouthFrame = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(lowerMouthStations, 2.06, 2.155, -0.56, 0.56, 'front', 0.014),
      materials.wraps['black-piano']
    )
  );
  bodyGroup.add(lowerMouthFrame);
  registerZone('frontMouth', lowerMouthFrame);

  // Entradas laterais de neblina GTI com 3 aletas horizontais de cada lado
  const sideIntakeStations = sliceStationsVertical(BODY_STATIONS, 0.23, 0.48);
  const rightIntake = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(sideIntakeStations, 2.06, 2.155, 0.61, 0.92, 'front', 0.014),
      materials.wraps['black-piano']
    )
  );
  const leftIntake = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(sideIntakeStations, 2.06, 2.155, -0.92, -0.61, 'front', 0.014),
      materials.wraps['black-piano']
    )
  );
  bodyGroup.add(rightIntake, leftIntake);
  registerZone('frontMouth', rightIntake);
  registerZone('frontMouth', leftIntake);

  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 3; i++) {
      const strake = configureMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.013, 0.024), materials.wraps['black-piano']),
        false,
        true
      );
      strake.position.set(side * 0.61, 0.29 + i * 0.056, 2.155);
      strake.rotation.y = side * 0.22;
      bodyGroup.add(strake);
      registerZone('frontMouth', strake);
    }
  }

  // Moldura superior fina da grade GTI (envelopável com frontMouth)
  const upperGrilleFrameStations = sliceStationsVertical(BODY_STATIONS, 0.545, 0.665);
  const upperGrilleFrame = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(upperGrilleFrameStations, 2.06, 2.155, -0.51, 0.51, 'front', 0.014),
      materials.wraps['black-piano']
    )
  );
  bodyGroup.add(upperGrilleFrame);
  registerZone('frontMouth', upperGrilleFrame);

  // Textura real da grade colmeia GTI com filete vermelho ('gti-honeycomb')
  const gtiGrilleTex = createGrilleTexture('gti-honeycomb');
  const gtiGrilleMat = new THREE.MeshStandardMaterial({
    map: gtiGrilleTex,
    roughness: 0.42,
    metalness: 0.35,
  });
  const upperGrilleMesh = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(
        sliceStationsVertical(BODY_STATIONS, 0.555, 0.655),
        2.06,
        2.155,
        -0.495,
        0.495,
        'front',
        0.018
      ),
      gtiGrilleMat
    ),
    false,
    true
  );
  bodyGroup.add(upperGrilleMesh);

  // Tela colmeia real na boca inferior central ('honeycomb')
  const lowerHoneycombTex = createGrilleTexture('honeycomb');
  const lowerHoneycombMat = new THREE.MeshStandardMaterial({
    map: lowerHoneycombTex,
    roughness: 0.5,
    metalness: 0.28,
  });
  const lowerHoneycombMesh = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(
        sliceStationsVertical(BODY_STATIONS, 0.225, 0.41),
        2.06,
        2.155,
        -0.52,
        0.52,
        'front',
        0.018
      ),
      lowerHoneycombMat
    ),
    false,
    true
  );
  bodyGroup.add(lowerHoneycombMesh);

  // =========================================================================
  // 9. ZONA: frontLip (Splitter dianteiro esportivo GTI com winglets)
  // =========================================================================
  const lipShape = new THREE.Shape();
  lipShape.moveTo(-0.86, 1.88);
  lipShape.lineTo(0.86, 1.88);
  lipShape.quadraticCurveTo(0.88, 2.08, 0.74, 2.18);
  lipShape.quadraticCurveTo(0, 2.24, -0.74, 2.18);
  lipShape.quadraticCurveTo(-0.88, 2.08, -0.86, 1.88);
  lipShape.closePath();

  const frontLipMesh = configureMesh(
    new THREE.Mesh(extrudeTopShape(lipShape, 0.036, 0.008, 0.008, 3, 20), materials.wraps['black-piano'])
  );
  frontLipMesh.position.set(0, 0.178, 0);
  bodyGroup.add(frontLipMesh);
  registerZone('frontLip', frontLipMesh);

  for (const side of [-1, 1] as const) {
    const winglet = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.058, 0.15), materials.wraps['black-piano'])
    );
    winglet.position.set(side * 0.855, 0.20, 2.01);
    bodyGroup.add(winglet);
    registerZone('frontLip', winglet);
  }

  // =========================================================================
  // 10. ZONA: sideSkirts (Saias laterais GTI conformadas + lâmina esportiva)
  // =========================================================================
  const skirtPatchRight = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -0.92, 0.94, 0.0, 0.15, 'lowerSide', 0.010),
      materials.wraps['black-piano']
    )
  );
  const skirtPatchLeft = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(BODY_STATIONS, -0.92, 0.94, -0.15, 0.0, 'lowerSide', 0.010),
      materials.wraps['black-piano']
    )
  );
  bodyGroup.add(skirtPatchRight, skirtPatchLeft);
  registerZone('sideSkirts', skirtPatchRight);
  registerZone('sideSkirts', skirtPatchLeft);

  for (const side of [-1, 1] as const) {
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.91, 0.158);
    bladeShape.lineTo(0.93, 0.158);
    bladeShape.lineTo(0.90, 0.195);
    bladeShape.lineTo(-0.88, 0.195);
    bladeShape.closePath();

    const bladeMesh = configureMesh(
      new THREE.Mesh(
        extrudeSideShape(bladeShape, 0.065, 0.008, 0.008, 2, 10),
        materials.wraps['black-piano']
      )
    );
    bladeMesh.position.set(side * 0.865, 0, 0);
    bodyGroup.add(bladeMesh);
    registerZone('sideSkirts', bladeMesh);
  }

  // =========================================================================
  // 11. ZONA: mirrors (Retrovisores aerodinâmicos esculpidos)
  // =========================================================================
  for (const side of [-1, 1] as const) {
    const stalk = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.06), materials.darkTrim)
    );
    stalk.position.set(side * 0.85, 0.96, 0.56);
    stalk.rotation.z = side * 0.25;
    bodyGroup.add(stalk);

    const capShape = new THREE.Shape();
    capShape.moveTo(-0.075, -0.038);
    capShape.quadraticCurveTo(-0.085, 0.052, 0.02, 0.058);
    capShape.quadraticCurveTo(0.105, 0.052, 0.095, -0.025);
    capShape.quadraticCurveTo(0.01, -0.052, -0.075, -0.038);
    capShape.closePath();

    const capMesh = configureMesh(
      new THREE.Mesh(extrudeFrontShape(capShape, 0.118, 0.02, 0.018, 3, 14), materials.bodyPaint)
    );
    capMesh.position.set(side * 0.945, 0.995, 0.545);
    capMesh.rotation.y = side * -0.18;
    bodyGroup.add(capMesh);
    registerZone('mirrors', capMesh);

    const mirrorGlass = configureMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.072), materials.glass),
      false,
      false
    );
    mirrorGlass.position.set(side * 0.948, 0.995, 0.484);
    mirrorGlass.rotation.y = Math.PI + side * -0.18;
    bodyGroup.add(mirrorGlass);
  }

  // =========================================================================
  // 12. ZONA: rearLower (Difusor traseiro conformado + escapamento duplo GTI)
  // =========================================================================
  const rearLowerStations = sliceStationsVertical(BODY_STATIONS, 0.21, 0.415);
  const diffuserPatch = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(rearLowerStations, -2.05, -1.96, -0.92, 0.92, 'rear', 0.014),
      materials.wraps['black-piano']
    )
  );
  bodyGroup.add(diffuserPatch);
  registerZone('rearLower', diffuserPatch);

  // 4 aletas aerodinâmicas verticais do difusor traseiro
  for (const fx of [-0.30, -0.10, 0.10, 0.30]) {
    const fin = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.075), materials.wraps['black-piano'])
    );
    fin.position.set(fx, 0.27, -2.085);
    bodyGroup.add(fin);
    registerZone('rearLower', fin);
  }

  // Escapamento duplo cromado GTI — 1 ponteira de cada lado!
  for (const side of [-1, 1] as const) {
    const exhaustGroup = new THREE.Group();
    exhaustGroup.position.set(side * 0.56, 0.265, -2.09);

    const outerTip = configureMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.13, 24, 1, true), materials.chrome)
    );
    outerTip.rotation.x = Math.PI / 2;
    exhaustGroup.add(outerTip);

    const tipRim = configureMesh(
      new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.006, 10, 24), materials.chrome)
    );
    tipRim.position.z = -0.062;
    exhaustGroup.add(tipRim);

    const innerPipe = configureMesh(
      new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.041, 0.11, 20), materials.darkTrim),
      false,
      true
    );
    innerPipe.rotation.x = Math.PI / 2;
    innerPipe.position.z = 0.01;
    exhaustGroup.add(innerPipe);

    bodyGroup.add(exhaustGroup);
  }

  // =========================================================================
  // 13. ZONA: spoiler (Aerofólio integrado GTI + endplates laterais)
  // =========================================================================
  const spoilerShape = new THREE.Shape();
  spoilerShape.moveTo(-0.62, -1.62);
  spoilerShape.lineTo(0.62, -1.62);
  spoilerShape.quadraticCurveTo(0.63, -1.75, 0.58, -1.87);
  spoilerShape.quadraticCurveTo(0, -1.91, -0.58, -1.87);
  spoilerShape.quadraticCurveTo(-0.63, -1.75, -0.62, -1.62);
  spoilerShape.closePath();

  const spoilerMesh = configureMesh(
    new THREE.Mesh(extrudeTopShape(spoilerShape, 0.042, 0.01, 0.01, 3, 18), materials.bodyPaint)
  );
  spoilerMesh.position.set(0, 1.388, 0);
  spoilerMesh.rotation.x = 0.04;
  bodyGroup.add(spoilerMesh);
  registerZone('spoiler', spoilerMesh);

  // Abas laterais verticais (endplates) características do Golf MK7 GTI
  for (const side of [-1, 1] as const) {
    const endplateShape = new THREE.Shape();
    endplateShape.moveTo(-1.70, 1.375);
    endplateShape.lineTo(-1.86, 1.385);
    endplateShape.lineTo(-1.97, 1.07);
    endplateShape.lineTo(-1.90, 1.05);
    endplateShape.closePath();

    const endplate = configureMesh(
      new THREE.Mesh(
        extrudeSideShape(endplateShape, 0.028, 0.005, 0.005, 2, 10),
        materials.bodyPaint
      )
    );
    endplate.position.set(side * 0.605, 0, 0);
    bodyGroup.add(endplate);
    registerZone('spoiler', endplate);
  }

  // Terceira luz de freio LED sob o aerofólio
  const thirdBrake = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.016, 0.022), materials.taillightLens),
    false,
    false
  );
  thirdBrake.position.set(0, 1.372, -1.865);
  bodyGroup.add(thirdBrake);
  taillightMeshes.push(thirdBrake);

  // =========================================================================
  // 14. FARÓIS AFILADOS GTI COM TEXTURA REAL + LENTE FUMÊ + DRL LED
  // =========================================================================
  const headlightTex = createHeadlightTexture('golf-gti', false);
  const headlightFaceMat = new THREE.MeshStandardMaterial({
    map: headlightTex,
    emissiveMap: headlightTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.35,
    roughness: 0.2,
    metalness: 0.25,
  });

  const headlightStations = sliceStationsVertical(BODY_STATIONS, 0.555, 0.675);
  const hlRightGeo = createSurfacePatch(headlightStations, 2.06, 2.155, 0.50, 0.94, 'front', 0.018);
  const hlLeftGeo = flipGeometryU(
    createSurfacePatch(headlightStations, 2.06, 2.155, -0.94, -0.50, 'front', 0.018)
  );

  const hlRightFace = configureMesh(new THREE.Mesh(hlRightGeo, headlightFaceMat), false, true);
  const hlLeftFace = configureMesh(new THREE.Mesh(hlLeftGeo, headlightFaceMat), false, true);
  bodyGroup.add(hlRightFace, hlLeftFace);

  // Lente externa translúcida (responde ao headlightSmoke / máscara negra)
  const hlRightLens = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(headlightStations, 2.06, 2.155, 0.50, 0.94, 'front', 0.023),
      materials.headlightLens
    ),
    false,
    false
  );
  const hlLeftLens = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(headlightStations, 2.06, 2.155, -0.94, -0.50, 'front', 0.023),
      materials.headlightLens
    ),
    false,
    false
  );
  bodyGroup.add(hlRightLens, hlLeftLens);
  headlightLensMeshes.push(hlRightLens, hlLeftLens);

  // Carcaça / moldura superior fina do farol (responde à máscara negra)
  const hlHousingStations = sliceStationsVertical(BODY_STATIONS, 0.665, 0.685);
  const hlHousingRight = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(hlHousingStations, 2.06, 2.155, 0.50, 0.94, 'front', 0.021),
      materials.headlightHousing
    ),
    false,
    true
  );
  const hlHousingLeft = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(hlHousingStations, 2.06, 2.155, -0.94, -0.50, 'front', 0.021),
      materials.headlightHousing
    ),
    false,
    true
  );
  bodyGroup.add(hlHousingRight, hlHousingLeft);
  headlightHousingMeshes.push(hlHousingRight, hlHousingLeft);

  // Filete DRL LED emissivo (responde a showLightsOn)
  const hlDrlStations = sliceStationsVertical(BODY_STATIONS, 0.562, 0.576);
  const hlDrlRight = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(hlDrlStations, 2.06, 2.155, 0.54, 0.88, 'front', 0.021),
      materials.headlightBeam
    ),
    false,
    false
  );
  const hlDrlLeft = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(hlDrlStations, 2.06, 2.155, -0.88, -0.54, 'front', 0.021),
      materials.headlightBeam
    ),
    false,
    false
  );
  bodyGroup.add(hlDrlRight, hlDrlLeft);
  headlightBeamMeshes.push(hlDrlRight, hlDrlLeft);

  // =========================================================================
  // 15. LANTERNAS TRASEIRAS HORIZONTAIS BIPARTIDAS LED (TEXTURA REAL)
  // =========================================================================
  const taillightTex = createTaillightTexture('golf-gti', false);
  const taillightFaceMat = new THREE.MeshStandardMaterial({
    map: taillightTex,
    emissiveMap: taillightTex,
    emissive: new THREE.Color('#ff2230'),
    emissiveIntensity: 0.55,
    roughness: 0.16,
    metalness: 0.14,
  });

  const taillightStations = sliceStationsVertical(BODY_STATIONS, 0.74, 0.875);
  const tlRightGeo = createSurfacePatch(taillightStations, -2.05, -1.96, 0.34, 0.93, 'rear', 0.018);
  const tlLeftGeo = flipGeometryU(
    createSurfacePatch(taillightStations, -2.05, -1.96, -0.93, -0.34, 'rear', 0.018)
  );

  const tlRightMesh = configureMesh(new THREE.Mesh(tlRightGeo, taillightFaceMat), false, true);
  const tlLeftMesh = configureMesh(new THREE.Mesh(tlLeftGeo, taillightFaceMat), false, true);
  bodyGroup.add(tlRightMesh, tlLeftMesh);

  // Frisos LED e refletores traseiros vinculados a taillightMeshes (fumê e showLightsOn)
  const tlAccentStations = sliceStationsVertical(BODY_STATIONS, 0.742, 0.76);
  const tlAccentRight = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(tlAccentStations, -2.05, -1.96, 0.36, 0.91, 'rear', 0.021),
      materials.taillightLens
    ),
    false,
    false
  );
  const tlAccentLeft = configureMesh(
    new THREE.Mesh(
      createSurfacePatch(tlAccentStations, -2.05, -1.96, -0.91, -0.36, 'rear', 0.021),
      materials.taillightLens
    ),
    false,
    false
  );
  bodyGroup.add(tlAccentRight, tlAccentLeft);
  taillightMeshes.push(tlAccentRight, tlAccentLeft);

  for (const side of [-1, 1] as const) {
    const reflector = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.018), materials.taillightLens),
      false,
      false
    );
    reflector.position.set(side * 0.62, 0.455, -2.065);
    reflector.rotation.y = side * -0.14;
    bodyGroup.add(reflector);
    taillightMeshes.push(reflector);
  }

  // =========================================================================
  // 16. EMBLEMAS VW (FRENTE E TRÁS COM TEXTURA REAL)
  // =========================================================================
  const vwEmblemTex = createEmblemTexture('vw');
  const vwEmblemMat = new THREE.MeshStandardMaterial({
    map: vwEmblemTex,
    transparent: true,
    alphaTest: 0.1,
    roughness: 0.2,
    metalness: 0.72,
  });

  // Emblema VW dianteiro
  const frontEmblemGroup = new THREE.Group();
  frontEmblemGroup.position.set(0, 0.61, 2.186);
  const frontEmblemBack = configureMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.012, 32), materials.darkTrim)
  );
  frontEmblemBack.rotation.x = Math.PI / 2;
  frontEmblemGroup.add(frontEmblemBack);

  const frontEmblemFace = configureMesh(
    new THREE.Mesh(new THREE.CircleGeometry(0.062, 32), vwEmblemMat),
    false,
    true
  );
  frontEmblemFace.position.z = 0.008;
  frontEmblemGroup.add(frontEmblemFace);
  bodyGroup.add(frontEmblemGroup);

  // Emblema VW traseiro
  const rearEmblemGroup = new THREE.Group();
  rearEmblemGroup.position.set(0, 0.84, -2.078);
  rearEmblemGroup.rotation.y = Math.PI;
  rearEmblemGroup.rotation.x = 0.08;
  const rearEmblemBack = configureMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 32), materials.darkTrim)
  );
  rearEmblemBack.rotation.x = Math.PI / 2;
  rearEmblemGroup.add(rearEmblemBack);

  const rearEmblemFace = configureMesh(
    new THREE.Mesh(new THREE.CircleGeometry(0.054, 32), vwEmblemMat),
    false,
    true
  );
  rearEmblemFace.position.z = 0.008;
  rearEmblemGroup.add(rearEmblemFace);
  bodyGroup.add(rearEmblemGroup);

  // =========================================================================
  // 17. PLACAS MERCOSUL (FRENTE E TRÁS NO PARA-CHOQUE)
  // =========================================================================
  const frontPlateBacking = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.415, 0.136, 0.014), materials.darkTrim)
  );
  frontPlateBacking.position.set(0, 0.465, 2.186);
  bodyGroup.add(frontPlateBacking);

  const frontPlate = configureMesh(
    new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.126), materials.plateMat),
    false,
    true
  );
  frontPlate.position.set(0, 0.465, 2.195);
  bodyGroup.add(frontPlate);
  plateMeshes.push(frontPlate);

  const rearPlateBacking = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.415, 0.136, 0.014), materials.darkTrim)
  );
  rearPlateBacking.position.set(0, 0.50, -2.084);
  bodyGroup.add(rearPlateBacking);

  const rearPlate = configureMesh(
    new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.126), materials.plateMat),
    false,
    true
  );
  rearPlate.position.set(0, 0.50, -2.093);
  rearPlate.rotation.y = Math.PI;
  bodyGroup.add(rearPlate);
  plateMeshes.push(rearPlate);

  // =========================================================================
  // 18. MAÇANETAS E LIMPADOR TRASEIRO
  // =========================================================================
  for (const side of [-1, 1] as const) {
    for (const hz of [0.06, -0.78]) {
      const handle = configureMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.028, 0.15), materials.bodyPaint)
      );
      handle.position.set(side * 0.895, 0.835, hz);
      bodyGroup.add(handle);
      bodyMeshes.push(handle);
    }
  }

  const rearWiper = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.013, 0.015), materials.darkTrim),
    false,
    true
  );
  rearWiper.position.set(0.10, 1.03, -1.965);
  rearWiper.rotation.z = 0.08;
  bodyGroup.add(rearWiper);

  // =========================================================================
  // 19. 4 WHEEL NODES DIRETAMENTE EM ROOT (FORA DE bodyGroup)
  // =========================================================================
  const wheelCoords: Array<{ name: string; pos: [number, number, number] }> = [
    { name: 'wheel-fl', pos: [TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'wheel-fr', pos: [-TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'wheel-rl', pos: [TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
    { name: 'wheel-rr', pos: [-TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
  ];

  const wheelNodes: THREE.Group[] = wheelCoords.map(({ name, pos }) => {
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
