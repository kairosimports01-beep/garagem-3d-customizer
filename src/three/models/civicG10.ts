import * as THREE from 'three';
import type { BuiltCarModel, WrapZone } from '../../types/car';
import { type CarMaterialLibrary, createEmptyZoneMap } from '../materials';
import {
  type BodyStation,
  createCurvedWindshield,
  createLoftedCarBody,
  createSurfacePatch,
  createWheelWellArch,
} from '../carSculptor';
import {
  createEmblemTexture,
  createGrilleTexture,
  createHeadlightTexture,
  createTaillightTexture,
} from '../detailTextures';

// Blueprint Real — Honda Civic G10 (2020 Sedã Fastback)
// Comprimento: 4.64m (z: -2.38 a +2.26), Largura: 1.80m, Altura: 1.43m, Entre-eixos: 2.70m
const FRONT_AXLE_Z = 1.36;
const REAR_AXLE_Z = -1.34;
const TRACK_HALF_X = 0.78;
const WHEEL_RADIUS = 0.325;
const WHEEL_WIDTH = 0.225;

function enableShadows(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function createExtrudedFrontShape(
  shape: THREE.Shape,
  depth: number,
  bevel?: { thickness: number; size: number; segments: number }
): THREE.ExtrudeGeometry {
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: Boolean(bevel),
    bevelThickness: bevel?.thickness ?? 0,
    bevelSize: bevel?.size ?? 0,
    bevelSegments: bevel?.segments ?? 1,
    curveSegments: 20,
  });
  geom.translate(0, 0, -depth * 0.5);
  geom.computeVertexNormals();
  return geom;
}

function createExtrudedSideShape(
  shape: THREE.Shape,
  width: number,
  bevel?: { thickness: number; size: number; segments: number }
): THREE.ExtrudeGeometry {
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: Boolean(bevel),
    bevelThickness: bevel?.thickness ?? 0,
    bevelSize: bevel?.size ?? 0,
    bevelSegments: bevel?.segments ?? 1,
    curveSegments: 20,
  });
  geom.translate(0, 0, -width * 0.5);
  geom.rotateY(-Math.PI * 0.5);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Estações longitudinais do Honda Civic G10 (Fastback Sedan):
 * - Frente longa, baixa e agressiva (capô ~10°)
 * - Para-brisa bem inclinado (~63°)
 * - Teto em arco cupê contínuo (altura máx ~1.43m)
 * - Vidro traseiro muito deitado (~66°) caindo até deck traseiro curtíssimo
 */
const CIVIC_G10_STATIONS: BodyStation[] = [
  // Extremidade traseira do para-choque (-2.38m)
  {
    z: -2.38,
    yBottom: 0.26,
    yBelt: 0.90,
    yRoof: 0.91,
    halfWidthBottom: 0.69,
    halfWidthBelt: 0.74,
    halfWidthRoof: 0.65,
    crownY: 0.015,
    sideBulge: 0.02,
  },
  // Borda do deck traseiro curtíssimo (porta-malas fastback)
  {
    z: -2.20,
    yBottom: 0.23,
    yBelt: 0.96,
    yRoof: 0.975,
    halfWidthBottom: 0.78,
    halfWidthBelt: 0.83,
    halfWidthRoof: 0.73,
    crownY: 0.02,
    sideBulge: 0.03,
  },
  // Base do vidro traseiro fastback
  {
    z: -1.78,
    yBottom: 0.22,
    yBelt: 0.965,
    yRoof: 0.995,
    halfWidthBottom: 0.82,
    halfWidthBelt: 0.855,
    halfWidthRoof: 0.72,
    crownY: 0.022,
    sideBulge: 0.038,
  },
  // Eixo traseiro (-1.34m) — coluna C descendo em arco cupê
  {
    z: REAR_AXLE_Z,
    yBottom: 0.21,
    yBelt: 0.945,
    yRoof: 1.155,
    halfWidthBottom: 0.835,
    halfWidthBelt: 0.862,
    halfWidthRoof: 0.645,
    crownY: 0.03,
    sideBulge: 0.04,
  },
  // Topo da caída fastback / início do vidro traseiro
  {
    z: -0.78,
    yBottom: 0.20,
    yBelt: 0.92,
    yRoof: 1.34,
    halfWidthBottom: 0.835,
    halfWidthBelt: 0.86,
    halfWidthRoof: 0.61,
    crownY: 0.038,
    sideBulge: 0.04,
  },
  // Ápice do teto cupê (yRoof + crownY = 1.432m)
  {
    z: -0.28,
    yBottom: 0.20,
    yBelt: 0.895,
    yRoof: 1.39,
    halfWidthBottom: 0.835,
    halfWidthBelt: 0.86,
    halfWidthRoof: 0.62,
    crownY: 0.042,
    sideBulge: 0.04,
  },
  // Início do teto / topo do para-brisa
  {
    z: 0.12,
    yBottom: 0.20,
    yBelt: 0.88,
    yRoof: 1.372,
    halfWidthBottom: 0.835,
    halfWidthBelt: 0.86,
    halfWidthRoof: 0.625,
    crownY: 0.04,
    sideBulge: 0.04,
  },
  // Meio do para-brisa muito inclinado (~63°)
  {
    z: 0.56,
    yBottom: 0.20,
    yBelt: 0.868,
    yRoof: 1.145,
    halfWidthBottom: 0.835,
    halfWidthBelt: 0.86,
    halfWidthRoof: 0.70,
    crownY: 0.032,
    sideBulge: 0.04,
  },
  // Base do para-brisa (cowl)
  {
    z: 0.96,
    yBottom: 0.20,
    yBelt: 0.86,
    yRoof: 0.878,
    halfWidthBottom: 0.835,
    halfWidthBelt: 0.86,
    halfWidthRoof: 0.775,
    crownY: 0.03,
    sideBulge: 0.04,
  },
  // Eixo dianteiro (+1.36m) — capô longo e baixo (~10°)
  {
    z: FRONT_AXLE_Z,
    yBottom: 0.20,
    yBelt: 0.805,
    yRoof: 0.822,
    halfWidthBottom: 0.83,
    halfWidthBelt: 0.86,
    halfWidthRoof: 0.775,
    crownY: 0.032,
    sideBulge: 0.04,
  },
  // Terço frontal do capô
  {
    z: 1.82,
    yBottom: 0.20,
    yBelt: 0.735,
    yRoof: 0.752,
    halfWidthBottom: 0.815,
    halfWidthBelt: 0.85,
    halfWidthRoof: 0.76,
    crownY: 0.03,
    sideBulge: 0.035,
  },
  // Borda dianteira do capô / linha dos faróis
  {
    z: 2.14,
    yBottom: 0.20,
    yBelt: 0.665,
    yRoof: 0.68,
    halfWidthBottom: 0.77,
    halfWidthBelt: 0.82,
    halfWidthRoof: 0.73,
    crownY: 0.025,
    sideBulge: 0.028,
  },
  // Extremidade frontal do nariz (+2.26m)
  {
    z: 2.26,
    yBottom: 0.21,
    yBelt: 0.605,
    yRoof: 0.615,
    halfWidthBottom: 0.65,
    halfWidthBelt: 0.71,
    halfWidthRoof: 0.63,
    crownY: 0.018,
    sideBulge: 0.02,
  },
];

export function buildCivicG10(materials: CarMaterialLibrary): BuiltCarModel {
  const root = new THREE.Group();
  root.name = 'CivicG10Root';

  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'CivicG10BodyGroup';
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
    bodyGroup.add(mesh);
    return mesh;
  };

  const registerBody = (mesh: THREE.Mesh): THREE.Mesh => {
    enableShadows(mesh);
    bodyMeshes.push(mesh);
    bodyGroup.add(mesh);
    return mesh;
  };

  const registerGlass = (mesh: THREE.Mesh): THREE.Mesh => {
    enableShadows(mesh);
    glassMeshes.push(mesh);
    bodyGroup.add(mesh);
    return mesh;
  };

  // Texturas procedurais dedicadas de alta resolução
  const headlightTex = createHeadlightTexture('civic-g10', false);
  const taillightTex = createTaillightTexture('civic-g10', false);
  const honeycombTex = createGrilleTexture('honeycomb');
  const hondaEmblemTex = createEmblemTexture('honda');

  const grilleMat = new THREE.MeshStandardMaterial({
    map: honeycombTex,
    roughness: 0.58,
    metalness: 0.22,
    envMapIntensity: 0.7,
  });

  const emblemMat = new THREE.MeshStandardMaterial({
    map: hondaEmblemTex,
    transparent: true,
    alphaTest: 0.12,
    metalness: 0.88,
    roughness: 0.16,
    envMapIntensity: 1.5,
  });

  const headlightFaceMat = new THREE.MeshPhysicalMaterial({
    map: headlightTex,
    emissiveMap: headlightTex,
    emissive: new THREE.Color('#dbeafe'),
    emissiveIntensity: 0.42,
    metalness: 0.12,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.6,
  });

  const taillightFaceMat = new THREE.MeshPhysicalMaterial({
    map: taillightTex,
    emissiveMap: taillightTex,
    emissive: new THREE.Color('#ff1a2c'),
    emissiveIntensity: 1.05,
    metalness: 0.1,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.4,
  });

  // =========================================================================
  // 1. CARROCERIA PRINCIPAL LOFTADA (Fastback suave com arcos de roda)
  // =========================================================================
  const mainBodyGeom = createLoftedCarBody(
    CIVIC_G10_STATIONS,
    [
      { z: FRONT_AXLE_Z, radius: WHEEL_RADIUS * 1.08 },
      { z: REAR_AXLE_Z, radius: WHEEL_RADIUS * 1.08 },
    ],
    56
  );
  registerBody(new THREE.Mesh(mainBodyGeom, materials.bodyPaint));

  // Assoalho escuro inferior (evita transparência vista de baixo)
  const underbody = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.05, 4.18), materials.darkTrim)
  );
  underbody.position.set(0, 0.195, -0.05);
  bodyGroup.add(underbody);

  // =========================================================================
  // 2. CAIXAS DE RODA INTERNAS (4 Wheel Well Arches)
  // =========================================================================
  const archGeom = createWheelWellArch(WHEEL_RADIUS * 1.11, 0.34);
  for (const side of [-1, 1] as const) {
    for (const axleZ of [FRONT_AXLE_Z, REAR_AXLE_Z]) {
      const wheelWell = enableShadows(new THREE.Mesh(archGeom, materials.darkTrim));
      wheelWell.position.set(side * 0.72, WHEEL_RADIUS, axleZ);
      bodyGroup.add(wheelWell);
    }
  }

  // Maçanetas aerodinâmicas rentes às portas dianteiras e traseiras
  for (const side of [-1, 1] as const) {
    for (const handleZ of [0.24, -0.58]) {
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.028, 0.155),
        materials.bodyPaint
      );
      handle.position.set(side * 0.895, handleZ > 0 ? 0.79 : 0.825, handleZ);
      registerBody(handle);
    }
  }

  // =========================================================================
  // 3. VIDROS CURVOS (Para-brisa, Vidro Traseiro Fastback e Laterais)
  // =========================================================================
  // Para-brisa dianteiro muito inclinado (~63°)
  const frontWindshieldGeom = createCurvedWindshield(
    0.97,
    0.875,
    0.75,
    0.11,
    1.368,
    0.615,
    0.095
  );
  registerGlass(new THREE.Mesh(frontWindshieldGeom, materials.glass));

  // Vidro traseiro fastback muito deitado (~66°)
  const rearWindshieldGeom = createCurvedWindshield(
    -1.80,
    0.985,
    0.715,
    -0.77,
    1.345,
    0.60,
    0.085
  );
  registerGlass(new THREE.Mesh(rearWindshieldGeom, materials.glass));

  // Vidros laterais contínuos conformados à curvatura da estufa (DLO cupê)
  const rightSideGlassGeom = createSurfacePatch(
    CIVIC_G10_STATIONS,
    -1.46,
    0.84,
    0.07,
    0.90,
    'upperSide',
    0.008
  );
  registerGlass(new THREE.Mesh(rightSideGlassGeom, materials.glass));

  const leftSideGlassGeom = createSurfacePatch(
    CIVIC_G10_STATIONS,
    -1.46,
    0.84,
    -0.90,
    -0.07,
    'upperSide',
    0.008
  );
  registerGlass(new THREE.Mesh(leftSideGlassGeom, materials.glass));

  // Friso superior cromado clássico do Civic G10 acompanhando o arco cupê
  const chromeArchPoints = [
    new THREE.Vector3(0.775, 0.89, 0.86),
    new THREE.Vector3(0.66, 1.32, 0.12),
    new THREE.Vector3(0.64, 1.375, -0.32),
    new THREE.Vector3(0.635, 1.32, -0.82),
    new THREE.Vector3(0.70, 1.13, -1.32),
    new THREE.Vector3(0.775, 0.99, -1.58),
  ];
  for (const side of [-1, 1] as const) {
    const pts = chromeArchPoints.map((p) => new THREE.Vector3(p.x * side, p.y, p.z));
    const trimCurve = new THREE.CatmullRomCurve3(pts);
    const trimGeom = new THREE.TubeGeometry(trimCurve, 32, 0.01, 8, false);
    bodyGroup.add(enableShadows(new THREE.Mesh(trimGeom, materials.chrome)));
  }

  // Palhetas limpadoras discretas na base do para-brisa
  for (const wiperX of [-0.25, 0.23]) {
    const wiper = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.013, 0.018), materials.darkTrim)
    );
    wiper.position.set(wiperX, 0.885, 0.98);
    wiper.rotation.y = 0.1;
    bodyGroup.add(wiper);
  }

  // =========================================================================
  // 4. WRAP ZONE: HOOD (Capô longo e baixo conformado à lataria)
  // =========================================================================
  const hoodPatchGeom = createSurfacePatch(
    CIVIC_G10_STATIONS,
    1.00,
    2.14,
    -0.88,
    0.88,
    'top',
    0.006
  );
  registerZone('hood', new THREE.Mesh(hoodPatchGeom, materials.bodyPaint));

  // Vincos sutis de força laterais no capô
  const hoodCreaseRight = createSurfacePatch(
    CIVIC_G10_STATIONS,
    1.10,
    2.06,
    0.42,
    0.58,
    'top',
    0.012
  );
  registerZone('hood', new THREE.Mesh(hoodCreaseRight, materials.bodyPaint));

  const hoodCreaseLeft = createSurfacePatch(
    CIVIC_G10_STATIONS,
    1.10,
    2.06,
    -0.58,
    -0.42,
    'top',
    0.012
  );
  registerZone('hood', new THREE.Mesh(hoodCreaseLeft, materials.bodyPaint));

  // =========================================================================
  // 5. WRAP ZONE: ROOF (Teto arco cupê conformado + antena barbatana)
  // =========================================================================
  const roofPatchGeom = createSurfacePatch(
    CIVIC_G10_STATIONS,
    -0.78,
    0.13,
    -0.96,
    0.96,
    'top',
    0.007
  );
  registerZone('roof', new THREE.Mesh(roofPatchGeom, materials.bodyPaint));

  // Antena barbatana de tubarão esculpida
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.075, 0);
  finShape.lineTo(0.075, 0);
  finShape.quadraticCurveTo(0.02, 0.052, -0.058, 0.064);
  finShape.quadraticCurveTo(-0.082, 0.036, -0.075, 0);
  const finGeom = createExtrudedSideShape(finShape, 0.022, {
    thickness: 0.005,
    size: 0.004,
    segments: 2,
  });
  const sharkFin = new THREE.Mesh(finGeom, materials.bodyPaint);
  sharkFin.position.set(0, 1.385, -0.60);
  registerZone('roof', sharkFin);

  // =========================================================================
  // 6. WRAP ZONE: B-PILLAR (Coluna B e divisória da janela traseira)
  // =========================================================================
  const bPillarRight = createSurfacePatch(
    CIVIC_G10_STATIONS,
    -0.22,
    -0.05,
    0.04,
    0.94,
    'upperSide',
    0.012
  );
  registerZone('bPillar', new THREE.Mesh(bPillarRight, materials.bodyPaint));

  const bPillarLeft = createSurfacePatch(
    CIVIC_G10_STATIONS,
    -0.22,
    -0.05,
    -0.94,
    -0.04,
    'upperSide',
    0.012
  );
  registerZone('bPillar', new THREE.Mesh(bPillarLeft, materials.bodyPaint));

  // Divisória sutil da vigia traseira
  const cDividerRight = createSurfacePatch(
    CIVIC_G10_STATIONS,
    -1.06,
    -0.99,
    0.05,
    0.88,
    'upperSide',
    0.012
  );
  registerZone('bPillar', new THREE.Mesh(cDividerRight, materials.bodyPaint));

  const cDividerLeft = createSurfacePatch(
    CIVIC_G10_STATIONS,
    -1.06,
    -0.99,
    -0.88,
    -0.05,
    'upperSide',
    0.012
  );
  registerZone('bPillar', new THREE.Mesh(cDividerLeft, materials.bodyPaint));

  // =========================================================================
  // 7. WRAP ZONE: FRONT BUMPER (Para-choque dianteiro + entradas laterais)
  // =========================================================================
  const frontBumperPatch = createSurfacePatch(
    CIVIC_G10_STATIONS,
    2.14,
    2.26,
    -0.96,
    0.96,
    'front',
    0.007
  );
  registerZone('frontBumper', new THREE.Mesh(frontBumperPatch, materials.bodyPaint));

  // Continuidade lateral do para-choque dianteiro
  const frontBumperSideR = createSurfacePatch(
    CIVIC_G10_STATIONS,
    1.86,
    2.23,
    0.02,
    0.86,
    'lowerSide',
    0.007
  );
  registerZone('frontBumper', new THREE.Mesh(frontBumperSideR, materials.bodyPaint));

  const frontBumperSideL = createSurfacePatch(
    CIVIC_G10_STATIONS,
    1.86,
    2.23,
    -0.86,
    -0.02,
    'lowerSide',
    0.007
  );
  registerZone('frontBumper', new THREE.Mesh(frontBumperSideL, materials.bodyPaint));

  // Molduras agressivas das entradas de ar laterais + grade colmeia + milha LED
  for (const side of [-1, 1] as const) {
    const intakeShape = new THREE.Shape();
    intakeShape.moveTo(-0.16, -0.095);
    intakeShape.lineTo(0.16, -0.095);
    intakeShape.quadraticCurveTo(0.18, 0.0, 0.14, 0.095);
    intakeShape.lineTo(-0.14, 0.085);
    intakeShape.quadraticCurveTo(-0.17, 0.0, -0.16, -0.095);

    const intakeGeom = createExtrudedFrontShape(intakeShape, 0.05, {
      thickness: 0.01,
      size: 0.008,
      segments: 2,
    });
    const intakeSurround = new THREE.Mesh(intakeGeom, materials.bodyPaint);
    intakeSurround.position.set(side * 0.56, 0.36, 2.24);
    intakeSurround.rotation.y = side * -0.24;
    registerZone('frontBumper', intakeSurround);

    // Grade colmeia interna na entrada lateral
    const sideGrille = enableShadows(
      new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.15), grilleMat)
    );
    sideGrille.position.set(side * 0.565, 0.36, 2.276);
    sideGrille.rotation.y = side * -0.24;
    bodyGroup.add(sideGrille);

    // Aleta horizontal esportiva cruzando a entrada lateral
    const strake = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.018, 0.028), materials.darkTrim)
    );
    strake.position.set(side * 0.566, 0.36, 2.282);
    strake.rotation.y = side * -0.24;
    bodyGroup.add(strake);

    // Farol de neblina LED integrado
    const fogHousing = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.025, 16), materials.headlightHousing)
    );
    fogHousing.rotation.x = Math.PI * 0.5;
    fogHousing.rotation.z = side * 0.24;
    fogHousing.position.set(side * 0.52, 0.355, 2.285);
    headlightHousingMeshes.push(fogHousing);
    bodyGroup.add(fogHousing);

    const fogBeam = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.015, 16), materials.headlightBeam)
    );
    fogBeam.rotation.x = Math.PI * 0.5;
    fogBeam.rotation.z = side * 0.24;
    fogBeam.position.set(side * 0.522, 0.355, 2.295);
    headlightBeamMeshes.push(fogBeam);
    bodyGroup.add(fogBeam);
  }

  // =========================================================================
  // 8. WRAP ZONE: FRONT MOUTH (Barra "Solid Wing Face" + Grade Inferior Colmeia)
  // =========================================================================
  // Barra horizontal icônica "Solid Wing Face" atravessando o nariz
  const solidWingShape = new THREE.Shape();
  solidWingShape.moveTo(-0.74, 0.625);
  solidWingShape.quadraticCurveTo(-0.48, 0.642, -0.36, 0.635);
  solidWingShape.lineTo(0.36, 0.635);
  solidWingShape.quadraticCurveTo(0.48, 0.642, 0.74, 0.625);
  solidWingShape.lineTo(0.74, 0.592);
  solidWingShape.quadraticCurveTo(0.48, 0.596, 0.35, 0.545);
  solidWingShape.lineTo(-0.35, 0.545);
  solidWingShape.quadraticCurveTo(-0.48, 0.596, -0.74, 0.592);
  solidWingShape.closePath();

  const solidWingGeom = createExtrudedFrontShape(solidWingShape, 0.055, {
    thickness: 0.014,
    size: 0.009,
    segments: 3,
  });
  const solidWingBar = new THREE.Mesh(solidWingGeom, materials.bodyPaint);
  solidWingBar.position.set(0, 0, 2.275);
  registerZone('frontMouth', solidWingBar);

  // Grade colmeia superior logo abaixo do Solid Wing
  const upperGrille = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.095), grilleMat)
  );
  upperGrille.position.set(0, 0.525, 2.295);
  bodyGroup.add(upperGrille);

  // Moldura da grade inferior central (frontMouth)
  const lowerMouthShape = new THREE.Shape();
  lowerMouthShape.moveTo(-0.41, 0.235);
  lowerMouthShape.lineTo(0.41, 0.235);
  lowerMouthShape.lineTo(0.37, 0.435);
  lowerMouthShape.lineTo(-0.37, 0.435);
  lowerMouthShape.closePath();

  const lowerMouthGeom = createExtrudedFrontShape(lowerMouthShape, 0.04, {
    thickness: 0.01,
    size: 0.008,
    segments: 2,
  });
  const lowerMouthFrame = new THREE.Mesh(lowerMouthGeom, materials.bodyPaint);
  lowerMouthFrame.position.set(0, 0, 2.278);
  registerZone('frontMouth', lowerMouthFrame);

  // Miolo colmeia da grade inferior central
  const lowerGrille = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.165), grilleMat)
  );
  lowerGrille.position.set(0, 0.335, 2.309);
  bodyGroup.add(lowerGrille);

  // Emblema Honda dianteiro com textura real (createEmblemTexture('honda'))
  const frontEmblemBack = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.096, 0.014), materials.darkTrim)
  );
  frontEmblemBack.position.set(0, 0.59, 2.312);
  bodyGroup.add(frontEmblemBack);

  const frontEmblem = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.094), emblemMat)
  );
  frontEmblem.position.set(0, 0.59, 2.321);
  bodyGroup.add(frontEmblem);

  // =========================================================================
  // 9. WRAP ZONE: FRONT LIP (Splitter aerodinâmico dianteiro + winglets)
  // =========================================================================
  const lipShape = new THREE.Shape();
  lipShape.moveTo(-0.79, -0.15);
  lipShape.lineTo(0.79, -0.15);
  lipShape.quadraticCurveTo(0.77, 0.07, 0.56, 0.145);
  lipShape.lineTo(-0.56, 0.145);
  lipShape.quadraticCurveTo(-0.77, 0.07, -0.79, -0.15);

  const lipGeom = new THREE.ExtrudeGeometry(lipShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 18,
  });
  lipGeom.rotateX(Math.PI * 0.5);
  lipGeom.computeVertexNormals();

  const frontLip = new THREE.Mesh(lipGeom, materials.bodyPaint);
  frontLip.position.set(0, 0.20, 2.19);
  registerZone('frontLip', frontLip);

  for (const side of [-1, 1] as const) {
    const wingletShape = new THREE.Shape();
    wingletShape.moveTo(-0.08, 0);
    wingletShape.lineTo(0.08, 0);
    wingletShape.lineTo(0.06, 0.075);
    wingletShape.quadraticCurveTo(-0.02, 0.065, -0.08, 0.02);
    wingletShape.closePath();

    const wingletGeom = createExtrudedSideShape(wingletShape, 0.022, {
      thickness: 0.005,
      size: 0.004,
      segments: 2,
    });
    const winglet = new THREE.Mesh(wingletGeom, materials.bodyPaint);
    winglet.position.set(side * 0.785, 0.185, 2.12);
    winglet.rotation.y = side * -0.09;
    registerZone('frontLip', winglet);
  }

  // =========================================================================
  // 10. FARÓIS FULL-LED ESGUIOS (createHeadlightTexture('civic-g10', false))
  // =========================================================================
  for (const side of [-1, 1] as const) {
    const hlGroup = new THREE.Group();
    hlGroup.position.set(side * 0.54, 0.60, 2.205);
    hlGroup.rotation.y = side * 0.28;
    hlGroup.rotation.x = -0.08;
    bodyGroup.add(hlGroup);

    // Carcaça estrutural (responde ao headlightSmoke)
    const housing = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.098, 0.10), materials.headlightHousing)
    );
    headlightHousingMeshes.push(housing);
    hlGroup.add(housing);

    // Face ótica com textura Full-LED Civic G10 (4 cubos LED + DRL em asa)
    const faceGeom = new THREE.PlaneGeometry(0.40, 0.092);
    if (side === -1) {
      // Espelha horizontalmente o farol esquerdo para simetria perfeita
      const uv = faceGeom.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setX(i, 1 - uv.getX(i));
      }
      uv.needsUpdate = true;
    }
    const faceMesh = enableShadows(new THREE.Mesh(faceGeom, headlightFaceMat));
    faceMesh.position.set(0, 0, 0.052);
    hlGroup.add(faceMesh);

    // Barra DRL LED emissiva fina (responde ao showLightsOn)
    const drlStrip = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.011, 0.01), materials.headlightBeam)
    );
    drlStrip.position.set(0, -0.032, 0.055);
    headlightBeamMeshes.push(drlStrip);
    hlGroup.add(drlStrip);

    // Lente externa de policarbonato transparente (responde ao headlightSmoke)
    const lens = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.104, 0.022), materials.headlightLens)
    );
    lens.position.set(0, 0, 0.058);
    headlightLensMeshes.push(lens);
    hlGroup.add(lens);
  }

  // =========================================================================
  // 11. WRAP ZONE: MIRRORS (Retrovisores esportivos aerodinâmicos)
  // =========================================================================
  for (const side of [-1, 1] as const) {
    const stalk = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.034, 0.072), materials.darkTrim)
    );
    stalk.position.set(side * 0.85, 0.87, 0.68);
    stalk.rotation.z = side * 0.24;
    bodyGroup.add(stalk);

    const capShape = new THREE.Shape();
    capShape.moveTo(-0.072, -0.044);
    capShape.lineTo(0.058, -0.044);
    capShape.quadraticCurveTo(0.094, 0.0, 0.058, 0.05);
    capShape.lineTo(-0.056, 0.044);
    capShape.quadraticCurveTo(-0.09, 0.0, -0.072, -0.044);

    const capGeom = createExtrudedFrontShape(capShape, 0.105, {
      thickness: 0.018,
      size: 0.014,
      segments: 3,
    });
    const mirrorCap = new THREE.Mesh(capGeom, materials.bodyPaint);
    mirrorCap.position.set(side * 0.935, 0.915, 0.65);
    mirrorCap.rotation.y = side * -0.18;
    registerZone('mirrors', mirrorCap);

    const mirrorFace = enableShadows(
      new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.072), materials.glass)
    );
    mirrorFace.position.set(side * 0.935, 0.915, 0.588);
    mirrorFace.rotation.y = Math.PI + side * -0.18;
    bodyGroup.add(mirrorFace);

    const turnSignal = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.01, 0.012), materials.headlightBeam)
    );
    turnSignal.position.set(side * 0.945, 0.91, 0.71);
    turnSignal.rotation.y = side * -0.18;
    headlightBeamMeshes.push(turnSignal);
    bodyGroup.add(turnSignal);
  }

  // =========================================================================
  // 12. WRAP ZONE: SIDE SKIRTS (Saias laterais conformadas + lâmina)
  // =========================================================================
  const skirtPatchRight = createSurfacePatch(
    CIVIC_G10_STATIONS,
    -0.92,
    0.94,
    0.0,
    0.20,
    'lowerSide',
    0.011
  );
  registerZone('sideSkirts', new THREE.Mesh(skirtPatchRight, materials.bodyPaint));

  const skirtPatchLeft = createSurfacePatch(
    CIVIC_G10_STATIONS,
    -0.92,
    0.94,
    -0.20,
    0.0,
    'lowerSide',
    0.011
  );
  registerZone('sideSkirts', new THREE.Mesh(skirtPatchLeft, materials.bodyPaint));

  // Lâmina inferior esportiva da saia lateral
  const skirtBladeShape = new THREE.Shape();
  skirtBladeShape.moveTo(-0.92, 0.175);
  skirtBladeShape.lineTo(0.94, 0.175);
  skirtBladeShape.lineTo(0.91, 0.215);
  skirtBladeShape.lineTo(-0.89, 0.22);
  skirtBladeShape.closePath();

  const skirtBladeGeom = createExtrudedSideShape(skirtBladeShape, 0.055, {
    thickness: 0.01,
    size: 0.008,
    segments: 2,
  });
  for (const side of [-1, 1] as const) {
    const blade = new THREE.Mesh(skirtBladeGeom, materials.bodyPaint);
    blade.position.x = side * 0.845;
    registerZone('sideSkirts', blade);
  }

  // =========================================================================
  // 13. WRAP ZONE: REAR LOWER (Difusor esportivo largo + aletas + ponteiras)
  // =========================================================================
  const diffuserShape = new THREE.Shape();
  diffuserShape.moveTo(-0.74, 0.23);
  diffuserShape.lineTo(0.74, 0.23);
  diffuserShape.quadraticCurveTo(0.77, 0.33, 0.73, 0.44);
  diffuserShape.lineTo(0.49, 0.42);
  diffuserShape.lineTo(0.42, 0.455);
  diffuserShape.lineTo(-0.42, 0.455);
  diffuserShape.lineTo(-0.49, 0.42);
  diffuserShape.lineTo(-0.73, 0.44);
  diffuserShape.quadraticCurveTo(-0.77, 0.33, -0.74, 0.23);

  const diffuserGeom = createExtrudedFrontShape(diffuserShape, 0.10, {
    thickness: 0.02,
    size: 0.015,
    segments: 3,
  });
  const rearLowerMain = new THREE.Mesh(diffuserGeom, materials.bodyPaint);
  rearLowerMain.position.set(0, 0, -2.355);
  registerZone('rearLower', rearLowerMain);

  // 4 aletas aerodinâmicas verticais do difusor
  for (const finX of [-0.34, -0.13, 0.13, 0.34]) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.165, 0.11),
      materials.bodyPaint
    );
    fin.position.set(finX, 0.30, -2.395);
    registerZone('rearLower', fin);
  }

  // Saídas decorativas laterais do para-choque traseiro + ponteiras duplas cromadas
  for (const side of [-1, 1] as const) {
    const rearVent = enableShadows(
      new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.125), grilleMat)
    );
    rearVent.position.set(side * 0.59, 0.52, -2.385);
    rearVent.rotation.y = Math.PI + side * 0.20;
    bodyGroup.add(rearVent);

    const exhaustOuter = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.05, 0.14, 20), materials.chrome)
    );
    exhaustOuter.rotation.x = Math.PI * 0.5;
    exhaustOuter.position.set(side * 0.51, 0.285, -2.39);
    bodyGroup.add(exhaustOuter);

    const exhaustInner = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 16), materials.darkTrim)
    );
    exhaustInner.rotation.x = Math.PI * 0.5;
    exhaustInner.position.set(side * 0.51, 0.285, -2.452);
    bodyGroup.add(exhaustInner);
  }

  // =========================================================================
  // 14. WRAP ZONE: SPOILER (Asa/Lip esportiva Civic G10 Si / Touring)
  // =========================================================================
  const wingBladeShape = new THREE.Shape();
  wingBladeShape.moveTo(-0.69, -0.055);
  wingBladeShape.lineTo(0.69, -0.055);
  wingBladeShape.quadraticCurveTo(0.71, 0.025, 0.63, 0.07);
  wingBladeShape.lineTo(-0.63, 0.07);
  wingBladeShape.quadraticCurveTo(-0.71, 0.025, -0.69, -0.055);

  const wingBladeGeom = new THREE.ExtrudeGeometry(wingBladeShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 16,
  });
  wingBladeGeom.rotateX(Math.PI * 0.5);
  wingBladeGeom.computeVertexNormals();

  const spoilerBlade = new THREE.Mesh(wingBladeGeom, materials.bodyPaint);
  spoilerBlade.position.set(0, 1.05, -2.25);
  spoilerBlade.rotation.x = 0.08;
  registerZone('spoiler', spoilerBlade);

  for (const side of [-1, 1] as const) {
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.095, 0.115),
      materials.bodyPaint
    );
    pedestal.position.set(side * 0.59, 0.99, -2.23);
    pedestal.rotation.x = -0.14;
    registerZone('spoiler', pedestal);

    const endplateShape = new THREE.Shape();
    endplateShape.moveTo(-0.075, -0.035);
    endplateShape.lineTo(0.075, -0.035);
    endplateShape.lineTo(0.06, 0.045);
    endplateShape.lineTo(-0.065, 0.04);
    endplateShape.closePath();

    const endplateGeom = createExtrudedSideShape(endplateShape, 0.02, {
      thickness: 0.004,
      size: 0.004,
      segments: 2,
    });
    const endplate = new THREE.Mesh(endplateGeom, materials.bodyPaint);
    endplate.position.set(side * 0.69, 1.045, -2.25);
    registerZone('spoiler', endplate);
  }

  // =========================================================================
  // 15. LANTERNAS TRASEIRAS EM BUMERANGUE / "C" (createTaillightTexture)
  // =========================================================================
  const buildBoomerangTailShape = (side: -1 | 1): THREE.Shape => {
    const s = new THREE.Shape();
    const sx = (v: number) => v * side;
    s.moveTo(sx(0.20), 0.115);
    s.lineTo(sx(0.68), 0.135);
    s.quadraticCurveTo(sx(0.75), 0.125, sx(0.75), 0.03);
    s.lineTo(sx(0.73), -0.095);
    s.quadraticCurveTo(sx(0.71), -0.14, sx(0.62), -0.14);
    s.lineTo(sx(0.30), -0.13);
    s.lineTo(sx(0.30), -0.068);
    s.lineTo(sx(0.60), -0.075);
    s.quadraticCurveTo(sx(0.66), -0.075, sx(0.66), -0.005);
    s.lineTo(sx(0.66), 0.045);
    s.quadraticCurveTo(sx(0.66), 0.07, sx(0.59), 0.07);
    s.lineTo(sx(0.20), 0.06);
    s.closePath();
    return s;
  };

  for (const side of [-1, 1] as const) {
    // Painel traseiro texturizado com assinatura "C" / bumerangue de alta definição
    const tailPanelGeom = new THREE.PlaneGeometry(0.46, 0.24);
    if (side === 1) {
      // Orienta o arco do "C" sempre voltado para a extremidade externa do carro
      const uv = tailPanelGeom.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setX(i, 1 - uv.getX(i));
      }
      uv.needsUpdate = true;
    }
    const tailPanel = enableShadows(new THREE.Mesh(tailPanelGeom, taillightFaceMat));
    tailPanel.position.set(side * 0.48, 0.76, -2.385);
    tailPanel.rotation.y = Math.PI + side * 0.18;
    bodyGroup.add(tailPanel);

    // Moldura bumerangue 3D emissiva sobreposta (responde a taillightSmoke e showLightsOn)
    const tailShape = buildBoomerangTailShape(side);
    const tailGeom = createExtrudedFrontShape(tailShape, 0.032, {
      thickness: 0.008,
      size: 0.006,
      segments: 3,
    });
    const tailLens = enableShadows(new THREE.Mesh(tailGeom, materials.taillightLens));
    tailLens.position.set(0, 0.76, -2.386);
    taillightMeshes.push(tailLens);
    bodyGroup.add(tailLens);

    // Garra lateral da lanterna envolvendo o para-lama traseiro
    const sideClawGeom = createSurfacePatch(
      CIVIC_G10_STATIONS,
      -2.34,
      -2.06,
      side === 1 ? 0.56 : -0.84,
      side === 1 ? 0.84 : -0.56,
      'lowerSide',
      0.011
    );
    const sideClaw = enableShadows(new THREE.Mesh(sideClawGeom, materials.taillightLens));
    taillightMeshes.push(sideClaw);
    bodyGroup.add(sideClaw);
  }

  // Brake-light superior no topo do vidro traseiro fastback
  const thirdBrake = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.022), materials.taillightLens)
  );
  thirdBrake.position.set(0, 1.325, -0.86);
  taillightMeshes.push(thirdBrake);
  bodyGroup.add(thirdBrake);

  // Emblema Honda traseiro (createEmblemTexture('honda'))
  const rearEmblemBack = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.092, 0.012), materials.darkTrim)
  );
  rearEmblemBack.position.set(0, 0.81, -2.404);
  bodyGroup.add(rearEmblemBack);

  const rearEmblem = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(0.108, 0.09), emblemMat)
  );
  rearEmblem.position.set(0, 0.81, -2.412);
  rearEmblem.rotation.y = Math.PI;
  bodyGroup.add(rearEmblem);

  // =========================================================================
  // 16. PLACAS MERCOSUL (Dianteira e Traseira)
  // =========================================================================
  const frontPlateFrame = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.138, 0.014), materials.darkTrim)
  );
  frontPlateFrame.position.set(0, 0.335, 2.306);
  bodyGroup.add(frontPlateFrame);

  const frontPlate = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.124), materials.plateMat)
  );
  frontPlate.position.set(0, 0.335, 2.315);
  plateMeshes.push(frontPlate);
  bodyGroup.add(frontPlate);

  const rearPlateFrame = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.138, 0.014), materials.darkTrim)
  );
  rearPlateFrame.position.set(0, 0.585, -2.404);
  bodyGroup.add(rearPlateFrame);

  const rearPlate = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(0.39, 0.124), materials.plateMat)
  );
  rearPlate.position.set(0, 0.585, -2.413);
  rearPlate.rotation.y = Math.PI;
  plateMeshes.push(rearPlate);
  bodyGroup.add(rearPlate);

  // =========================================================================
  // 17. WHEEL ANCHOR NODES (4 nós diretamente em root, fora de bodyGroup)
  // =========================================================================
  const wheelCoords: Array<{ name: string; pos: [number, number, number] }> = [
    { name: 'WheelFL', pos: [TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'WheelFR', pos: [-TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'WheelRL', pos: [TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
    { name: 'WheelRR', pos: [-TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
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
