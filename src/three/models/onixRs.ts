import * as THREE from 'three';
import type { BuiltCarModel, WrapZone } from '../../types/car';
import { createEmptyZoneMap, type CarMaterialLibrary } from '../materials';

interface ExtrudeProfileOptions {
  depth: number;
  bevelEnabled?: boolean;
  bevelThickness?: number;
  bevelSize?: number;
  bevelSegments?: number;
  curveSegments?: number;
}

/**
 * Extruda um perfil 2D desenhado no plano (Z, Y) ao longo do eixo X,
 * centralizado em X = 0.
 * Convenção do Shape: x2d -> +Z (frente), y2d -> +Y (altura).
 */
function createSideExtrudedGeometry(
  shape: THREE.Shape,
  options: ExtrudeProfileOptions,
): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: options.depth,
    bevelEnabled: options.bevelEnabled ?? true,
    bevelThickness: options.bevelThickness ?? 0.04,
    bevelSize: options.bevelSize ?? 0.035,
    bevelSegments: options.bevelSegments ?? 4,
    curveSegments: options.curveSegments ?? 24,
  });

  geometry.translate(0, 0, -options.depth / 2);
  geometry.rotateY(-Math.PI / 2);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Extruda um perfil 2D desenhado no plano frontal (X, Y) ao longo do eixo Z,
 * centralizado em Z = 0.
 */
function createFrontExtrudedGeometry(
  shape: THREE.Shape,
  options: ExtrudeProfileOptions,
): THREE.ExtrudeGeometry {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: options.depth,
    bevelEnabled: options.bevelEnabled ?? true,
    bevelThickness: options.bevelThickness ?? 0.02,
    bevelSize: options.bevelSize ?? 0.015,
    bevelSegments: options.bevelSegments ?? 3,
    curveSegments: options.curveSegments ?? 20,
  });

  geometry.translate(0, 0, -options.depth / 2);
  geometry.computeVertexNormals();
  return geometry;
}

function createMesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  name: string,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Constrói o modelo 3D detalhado do Chevrolet Onix RS Turbo (2023).
 * Dimensões aproximadas: 4.16m (C) x 1.73m (L) x 1.46m (A).
 * Frente em +Z, traseira em -Z, chão em Y = 0.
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
  // 1. CARROCERIA PRINCIPAL (LOWER BODY) COM RECORTES DE CAIXA DE RODA
  // =========================================================================
  const lowerBodyShape = new THREE.Shape();
  // Começa atrás da caixa de roda traseira (traseira em -Z)
  lowerBodyShape.moveTo(-1.98, 0.36);
  // Curva inferior do para-choque traseiro até o arco traseiro
  lowerBodyShape.quadraticCurveTo(-1.86, 0.25, -1.66, 0.24);
  // Arco da caixa de roda traseira (centro em z = -1.27, y = 0.31, raio ~0.38)
  lowerBodyShape.absarc(-1.27, 0.31, 0.385, Math.PI * 1.06, -0.06, true);
  // Soleira entre as rodas
  lowerBodyShape.lineTo(0.89, 0.23);
  // Arco da caixa de roda dianteira (centro em z = +1.28, y = 0.31, raio ~0.385)
  lowerBodyShape.absarc(1.28, 0.31, 0.385, Math.PI * 1.06, -0.06, true);
  // Balanço dianteiro até a base do para-choque
  lowerBodyShape.quadraticCurveTo(1.86, 0.24, 1.98, 0.32);
  // Frente subindo até a linha do capô
  lowerBodyShape.bezierCurveTo(2.03, 0.45, 2.02, 0.64, 1.92, 0.74);
  // Base do capô até a coluna A
  lowerBodyShape.bezierCurveTo(1.66, 0.80, 1.28, 0.85, 0.96, 0.88);
  // Linha de cintura ascendente característica do Onix RS
  lowerBodyShape.bezierCurveTo(0.32, 0.88, -0.58, 0.91, -1.36, 0.96);
  // Ombro traseiro encontrando a tampa do porta-malas
  lowerBodyShape.bezierCurveTo(-1.68, 0.98, -1.88, 0.94, -1.97, 0.84);
  // Tampa traseira descendo até o para-choque
  lowerBodyShape.bezierCurveTo(-2.03, 0.70, -2.03, 0.50, -1.98, 0.36);

  const lowerBodyGeo = createSideExtrudedGeometry(lowerBodyShape, {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.065,
    bevelSize: 0.05,
    bevelSegments: 5,
    curveSegments: 28,
  });
  registerBody(createMesh(lowerBodyGeo, materials.bodyPaint, 'onix-lower-body'));

  // =========================================================================
  // 2. OMBROS LATERAIS ESCULPIDOS & ALARGAMENTO DOS PARA-LAMAS (1.73m)
  // =========================================================================
  const sideSculptShape = new THREE.Shape();
  sideSculptShape.moveTo(-1.86, 0.42);
  sideSculptShape.lineTo(-1.68, 0.38);
  sideSculptShape.absarc(-1.27, 0.31, 0.40, Math.PI * 1.02, -0.02, true);
  sideSculptShape.lineTo(0.88, 0.29);
  sideSculptShape.absarc(1.28, 0.31, 0.40, Math.PI * 1.02, -0.02, true);
  sideSculptShape.lineTo(1.86, 0.38);
  sideSculptShape.bezierCurveTo(1.90, 0.55, 1.84, 0.71, 1.66, 0.76);
  // Linha de vinco esportiva ascendente nas portas
  sideSculptShape.bezierCurveTo(1.05, 0.82, 0.15, 0.84, -0.82, 0.88);
  sideSculptShape.bezierCurveTo(-1.42, 0.91, -1.78, 0.88, -1.90, 0.76);
  sideSculptShape.quadraticCurveTo(-1.92, 0.58, -1.86, 0.42);

  const sideSculptGeo = createSideExtrudedGeometry(sideSculptShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.024,
    bevelSegments: 4,
    curveSegments: 24,
  });

  for (const side of [-1, 1] as const) {
    const flank = createMesh(
      sideSculptGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-flank-left' : 'onix-flank-right',
    );
    flank.position.x = side * 0.805;
    registerBody(flank);
  }

  // Arcos internos das caixas de roda (wheel well liners escuros)
  const wheelArchGeo = new THREE.CylinderGeometry(0.375, 0.375, 0.32, 24, 1, true, 0, Math.PI);
  wheelArchGeo.rotateZ(Math.PI / 2);
  wheelArchGeo.rotateX(Math.PI / 2);
  const wheelCoords: [number, number][] = [
    [-0.72, 1.28],
    [0.72, 1.28],
    [-0.72, -1.27],
    [0.72, -1.27],
  ];
  for (let i = 0; i < wheelCoords.length; i++) {
    const [wx, wz] = wheelCoords[i];
    const liner = createMesh(wheelArchGeo, materials.darkTrim, `onix-wheel-liner-${i}`);
    liner.position.set(wx, 0.32, wz);
    bodyGroup.add(liner);
  }

  // Assoalho / chassi inferior fechado
  const underbodyGeo = new THREE.BoxGeometry(1.48, 0.07, 3.68);
  const underbody = createMesh(underbodyGeo, materials.darkTrim, 'onix-underbody');
  underbody.position.set(0, 0.225, 0.01);
  bodyGroup.add(underbody);

  // =========================================================================
  // 3. CABINE / ESTUFA (GREENHOUSE) COM TUMBLEHOME REALISTA
  // =========================================================================
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(1.00, 0.85);
  // Para-brisa bem inclinado
  cabinShape.bezierCurveTo(0.76, 1.08, 0.48, 1.33, 0.22, 1.41);
  // Teto suave arqueado até a traseira
  cabinShape.bezierCurveTo(-0.22, 1.455, -0.84, 1.44, -1.36, 1.375);
  // Coluna C e tampa traseira inclinada
  cabinShape.bezierCurveTo(-1.54, 1.26, -1.72, 1.08, -1.86, 0.92);
  cabinShape.lineTo(-1.82, 0.85);
  cabinShape.lineTo(1.00, 0.85);

  const cabinGeo = createSideExtrudedGeometry(cabinShape, {
    depth: 1.22,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.045,
    bevelSegments: 5,
    curveSegments: 28,
  });
  registerBody(createMesh(cabinGeo, materials.bodyPaint, 'onix-cabin-shell'));

  // Interior escuro simplificado (painel e encostos) para profundidade sob vidro claro
  const dashGeo = new THREE.BoxGeometry(1.22, 0.22, 0.44);
  const dash = createMesh(dashGeo, materials.darkTrim, 'onix-interior-dash');
  dash.position.set(0, 0.92, 0.54);
  bodyGroup.add(dash);

  for (const side of [-1, 1] as const) {
    const seatBackGeo = new THREE.BoxGeometry(0.42, 0.42, 0.14);
    const seatBack = createMesh(
      seatBackGeo,
      materials.darkTrim,
      side < 0 ? 'onix-seat-left' : 'onix-seat-right',
    );
    seatBack.position.set(side * 0.30, 1.06, -0.22);
    seatBack.rotation.x = -0.22;
    bodyGroup.add(seatBack);
  }

  // =========================================================================
  // 4. ZONA: ROOF (TETO CURVO + ANTENA SHARK FIN)
  // =========================================================================
  const roofShape = new THREE.Shape();
  roofShape.moveTo(0.24, 1.415);
  roofShape.bezierCurveTo(-0.22, 1.462, -0.82, 1.448, -1.35, 1.385);
  roofShape.lineTo(-1.33, 1.352);
  roofShape.bezierCurveTo(-0.80, 1.412, -0.22, 1.425, 0.22, 1.385);
  roofShape.closePath();

  const roofGeo = createSideExtrudedGeometry(roofShape, {
    depth: 1.16,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.015,
    bevelSegments: 4,
    curveSegments: 24,
  });
  registerZone('roof', createMesh(roofGeo, materials.bodyPaint, 'onix-roof-panel'));

  // Antena Shark Fin esportiva no teto
  const sharkFinShape = new THREE.Shape();
  sharkFinShape.moveTo(-0.92, 1.42);
  sharkFinShape.bezierCurveTo(-1.00, 1.46, -1.08, 1.495, -1.14, 1.495);
  sharkFinShape.lineTo(-1.12, 1.415);
  sharkFinShape.closePath();

  const sharkFinGeo = createSideExtrudedGeometry(sharkFinShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 14,
  });
  registerZone('roof', createMesh(sharkFinGeo, materials.bodyPaint, 'onix-shark-fin'));

  // =========================================================================
  // 5. ZONA: HOOD (CAPÔ ESCULPIDO COM DOIS VINCOS PRONUNCIADOS)
  // =========================================================================
  const hoodBaseShape = new THREE.Shape();
  hoodBaseShape.moveTo(0.95, 0.875);
  hoodBaseShape.bezierCurveTo(1.32, 0.865, 1.68, 0.815, 1.94, 0.745);
  hoodBaseShape.lineTo(1.92, 0.715);
  hoodBaseShape.bezierCurveTo(1.66, 0.785, 1.30, 0.835, 0.94, 0.848);
  hoodBaseShape.closePath();

  const hoodBaseGeo = createSideExtrudedGeometry(hoodBaseShape, {
    depth: 1.34,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.018,
    bevelSegments: 4,
    curveSegments: 24,
  });
  registerZone('hood', createMesh(hoodBaseGeo, materials.bodyPaint, 'onix-hood-main'));

  // Dois vincos longitudinais característicos do capô do Onix RS
  const hoodCreaseShape = new THREE.Shape();
  hoodCreaseShape.moveTo(1.00, 0.885);
  hoodCreaseShape.bezierCurveTo(1.34, 0.882, 1.66, 0.836, 1.89, 0.768);
  hoodCreaseShape.lineTo(1.88, 0.748);
  hoodCreaseShape.bezierCurveTo(1.65, 0.812, 1.33, 0.858, 0.99, 0.864);
  hoodCreaseShape.closePath();

  const hoodCreaseGeo = createSideExtrudedGeometry(hoodCreaseShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 20,
  });

  for (const side of [-1, 1] as const) {
    const crease = createMesh(
      hoodCreaseGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-hood-crease-left' : 'onix-hood-crease-right',
    );
    crease.position.x = side * 0.34;
    registerZone('hood', crease);
  }

  // =========================================================================
  // 6. ZONA: FRONT BUMPER (PARA-CHOQUE DIANTEIRO COM VINCOS DOS DRLs)
  // =========================================================================
  const frontBumperShape = new THREE.Shape();
  frontBumperShape.moveTo(-0.82, 0.29);
  frontBumperShape.quadraticCurveTo(-0.85, 0.48, -0.78, 0.66);
  frontBumperShape.quadraticCurveTo(-0.56, 0.74, 0, 0.75);
  frontBumperShape.quadraticCurveTo(0.56, 0.74, 0.78, 0.66);
  frontBumperShape.quadraticCurveTo(0.85, 0.48, 0.82, 0.29);
  frontBumperShape.lineTo(0.60, 0.26);
  frontBumperShape.lineTo(-0.60, 0.26);
  frontBumperShape.closePath();

  const frontBumperGeo = createFrontExtrudedGeometry(frontBumperShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.03,
    bevelSegments: 4,
    curveSegments: 24,
  });
  const frontBumperMesh = createMesh(frontBumperGeo, materials.bodyPaint, 'onix-front-bumper');
  frontBumperMesh.position.set(0, 0, 1.91);
  registerZone('frontBumper', frontBumperMesh);

  // Vincos verticais esculpidos nas laterais do para-choque (alojamento dos DRLs)
  const bumperCheekShape = new THREE.Shape();
  bumperCheekShape.moveTo(0, 0);
  bumperCheekShape.lineTo(0.16, 0.03);
  bumperCheekShape.quadraticCurveTo(0.19, 0.15, 0.14, 0.27);
  bumperCheekShape.lineTo(-0.02, 0.24);
  bumperCheekShape.quadraticCurveTo(0.02, 0.12, 0, 0);

  const bumperCheekGeo = createFrontExtrudedGeometry(bumperCheekShape, {
    depth: 0.05,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 16,
  });

  for (const side of [-1, 1] as const) {
    const cheek = createMesh(
      bumperCheekGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-bumper-cheek-left' : 'onix-bumper-cheek-right',
    );
    cheek.position.set(side * 0.65, 0.34, 1.99);
    cheek.scale.x = side;
    cheek.rotation.y = side * -0.26;
    registerZone('frontBumper', cheek);
  }

  // =========================================================================
  // 7. ZONA: FRONT MOUTH (GRANDE GRADE DUPLA COLMEIA RS + GRAVATA CHEVROLET)
  // =========================================================================
  // Moldura externa da grande grade dupla Chevrolet RS (envelopável em frontMouth)
  const grilleOuterShape = new THREE.Shape();
  grilleOuterShape.moveTo(-0.56, 0.67);
  grilleOuterShape.lineTo(0.56, 0.67);
  grilleOuterShape.quadraticCurveTo(0.61, 0.62, 0.55, 0.56);
  grilleOuterShape.lineTo(0.60, 0.32);
  grilleOuterShape.quadraticCurveTo(0.56, 0.26, 0.45, 0.26);
  grilleOuterShape.lineTo(-0.45, 0.26);
  grilleOuterShape.quadraticCurveTo(-0.56, 0.26, -0.60, 0.32);
  grilleOuterShape.lineTo(-0.55, 0.56);
  grilleOuterShape.quadraticCurveTo(-0.61, 0.62, -0.56, 0.67);

  const grilleOuterGeo = createFrontExtrudedGeometry(grilleOuterShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 3,
    curveSegments: 20,
  });
  const grilleOuter = createMesh(grilleOuterGeo, materials.bodyPaint, 'onix-front-mouth-surround');
  grilleOuter.position.set(0, 0, 2.025);
  registerZone('frontMouth', grilleOuter);

  // Fundo colmeia interno escuro (grade superior e inferior)
  const upperMeshBackGeo = new THREE.BoxGeometry(0.98, 0.085, 0.03);
  const upperMeshBack = createMesh(upperMeshBackGeo, materials.darkTrim, 'onix-grille-upper-back');
  upperMeshBack.position.set(0, 0.625, 2.048);
  bodyGroup.add(upperMeshBack);

  const lowerMeshBackShape = new THREE.Shape();
  lowerMeshBackShape.moveTo(-0.49, 0.54);
  lowerMeshBackShape.lineTo(0.49, 0.54);
  lowerMeshBackShape.lineTo(0.54, 0.33);
  lowerMeshBackShape.quadraticCurveTo(0.50, 0.285, 0.42, 0.285);
  lowerMeshBackShape.lineTo(-0.42, 0.285);
  lowerMeshBackShape.quadraticCurveTo(-0.50, 0.285, -0.54, 0.33);
  lowerMeshBackShape.closePath();

  const lowerMeshBackGeo = createFrontExtrudedGeometry(lowerMeshBackShape, {
    depth: 0.028,
    bevelEnabled: false,
    curveSegments: 16,
  });
  const lowerMeshBack = createMesh(lowerMeshBackGeo, materials.darkTrim, 'onix-grille-lower-back');
  lowerMeshBack.position.set(0, 0, 2.048);
  bodyGroup.add(lowerMeshBack);

  // Aletas estilo colmeia horizontal na grade inferior (envelopáveis em frontMouth)
  const slatWidths = [0.96, 1.00, 1.02, 0.94];
  const slatYs = [0.49, 0.43, 0.37, 0.315];
  for (let i = 0; i < slatWidths.length; i++) {
    const slatGeo = new THREE.BoxGeometry(slatWidths[i], 0.018, 0.022);
    const slat = createMesh(slatGeo, materials.bodyPaint, `onix-grille-slat-${i}`);
    slat.position.set(0, slatYs[i], 2.062);
    registerZone('frontMouth', slat);
  }

  // Colunas verticais sutis simulando trama colmeia RS
  for (let i = -3; i <= 3; i++) {
    const ribGeo = new THREE.BoxGeometry(0.016, 0.23, 0.018);
    const rib = createMesh(ribGeo, materials.darkTrim, `onix-grille-rib-${i}`);
    rib.position.set(i * 0.13, 0.41, 2.06);
    bodyGroup.add(rib);
  }

  // Barra divisória horizontal central (estilo Chevrolet Dual-Port)
  const dividerBarGeo = new THREE.BoxGeometry(1.12, 0.048, 0.042);
  const dividerBar = createMesh(dividerBarGeo, materials.bodyPaint, 'onix-grille-divider-bar');
  dividerBar.position.set(0, 0.568, 2.054);
  registerZone('frontMouth', dividerBar);

  // Gravata estilizada Chevrolet (Bowtie) central na grade
  const bowtieShape = new THREE.Shape();
  bowtieShape.moveTo(-0.095, 0.022);
  bowtieShape.lineTo(-0.042, 0.022);
  bowtieShape.lineTo(-0.032, 0.036);
  bowtieShape.lineTo(0.032, 0.036);
  bowtieShape.lineTo(0.042, 0.022);
  bowtieShape.lineTo(0.095, 0.022);
  bowtieShape.lineTo(0.082, -0.022);
  bowtieShape.lineTo(0.042, -0.022);
  bowtieShape.lineTo(0.032, -0.036);
  bowtieShape.lineTo(-0.032, -0.036);
  bowtieShape.lineTo(-0.042, -0.022);
  bowtieShape.lineTo(-0.082, -0.022);
  bowtieShape.closePath();

  const bowtieTrimGeo = createFrontExtrudedGeometry(bowtieShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  const bowtieTrim = createMesh(bowtieTrimGeo, materials.chrome, 'onix-front-bowtie-trim');
  bowtieTrim.position.set(0, 0.59, 2.075);
  bodyGroup.add(bowtieTrim);

  const bowtieCore = createMesh(bowtieTrimGeo, materials.bodyPaint, 'onix-front-bowtie-core');
  bowtieCore.position.set(0, 0.59, 2.081);
  bowtieCore.scale.set(0.84, 0.80, 0.8);
  registerZone('frontMouth', bowtieCore);

  // =========================================================================
  // 8. ZONA: FRONT LIP (SPOILER / LIP DIANTEIRO ESPORTIVO RS)
  // =========================================================================
  const frontLipShape = new THREE.Shape();
  frontLipShape.moveTo(-0.83, 0.255);
  frontLipShape.lineTo(-0.76, 0.205);
  frontLipShape.quadraticCurveTo(-0.40, 0.192, 0, 0.192);
  frontLipShape.quadraticCurveTo(0.40, 0.192, 0.76, 0.205);
  frontLipShape.lineTo(0.83, 0.255);
  frontLipShape.lineTo(0.75, 0.268);
  frontLipShape.lineTo(-0.75, 0.268);
  frontLipShape.closePath();

  const frontLipGeo = createFrontExtrudedGeometry(frontLipShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.024,
    bevelSize: 0.016,
    bevelSegments: 3,
    curveSegments: 20,
  });
  const frontLip = createMesh(frontLipGeo, materials.bodyPaint, 'onix-front-lip');
  frontLip.position.set(0, 0, 1.98);
  registerZone('frontLip', frontLip);

  // Winglets aerodinâmicos laterais do lip RS
  const lipWingGeo = new THREE.BoxGeometry(0.045, 0.075, 0.22);
  for (const side of [-1, 1] as const) {
    const wing = createMesh(
      lipWingGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-front-lip-wing-left' : 'onix-front-lip-wing-right',
    );
    wing.position.set(side * 0.835, 0.235, 1.92);
    wing.rotation.z = side * -0.14;
    registerZone('frontLip', wing);
  }

  // =========================================================================
  // 9. ZONA: SIDE SKIRTS (SAIAS LATERAIS ESPORTIVAS RS)
  // =========================================================================
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-0.86, 0.205);
  skirtShape.lineTo(0.87, 0.205);
  skirtShape.lineTo(0.89, 0.285);
  skirtShape.quadraticCurveTo(0.0, 0.295, -0.88, 0.295);
  skirtShape.closePath();

  const skirtGeo = createSideExtrudedGeometry(skirtShape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.015,
    bevelSegments: 3,
    curveSegments: 16,
  });

  for (const side of [-1, 1] as const) {
    const skirt = createMesh(
      skirtGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-side-skirt-left' : 'onix-side-skirt-right',
    );
    skirt.position.x = side * 0.825;
    registerZone('sideSkirts', skirt);
  }

  // =========================================================================
  // 10. ZONA: MIRRORS (RETROVISORES ESPORTIVOS AERODINÂMICOS)
  // =========================================================================
  const mirrorCapShape = new THREE.Shape();
  mirrorCapShape.moveTo(0, 0);
  mirrorCapShape.bezierCurveTo(0.06, 0.02, 0.14, 0.03, 0.19, 0.015);
  mirrorCapShape.quadraticCurveTo(0.22, -0.02, 0.19, -0.075);
  mirrorCapShape.bezierCurveTo(0.13, -0.095, 0.05, -0.085, 0, -0.06);
  mirrorCapShape.closePath();

  const mirrorCapGeo = createFrontExtrudedGeometry(mirrorCapShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.018,
    bevelSegments: 4,
    curveSegments: 18,
  });

  const mirrorStemGeo = new THREE.BoxGeometry(0.09, 0.035, 0.065);
  const mirrorGlassGeo = new THREE.PlaneGeometry(0.14, 0.075);

  for (const side of [-1, 1] as const) {
    const stem = createMesh(
      mirrorStemGeo,
      materials.darkTrim,
      side < 0 ? 'onix-mirror-stem-left' : 'onix-mirror-stem-right',
    );
    stem.position.set(side * 0.79, 0.92, 0.62);
    stem.rotation.z = side * 0.25;
    bodyGroup.add(stem);

    const cap = createMesh(
      mirrorCapGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-mirror-cap-left' : 'onix-mirror-cap-right',
    );
    cap.position.set(side * 0.81, 0.995, 0.60);
    cap.scale.x = side;
    cap.rotation.y = side * -0.18;
    registerZone('mirrors', cap);

    const mirrorFace = createMesh(
      mirrorGlassGeo,
      materials.chrome,
      side < 0 ? 'onix-mirror-glass-left' : 'onix-mirror-glass-right',
    );
    mirrorFace.position.set(side * 0.91, 0.955, 0.525);
    mirrorFace.rotation.y = Math.PI + side * -0.18;
    bodyGroup.add(mirrorFace);
  }

  // =========================================================================
  // 11. ZONA: B-PILLAR (COLUNA B ENTRE AS PORTAS)
  // =========================================================================
  const bPillarGeo = new THREE.BoxGeometry(0.032, 0.45, 0.13);
  for (const side of [-1, 1] as const) {
    const pillar = createMesh(
      bPillarGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-b-pillar-left' : 'onix-b-pillar-right',
    );
    pillar.position.set(side * 0.688, 1.155, -0.12);
    pillar.rotation.z = side * 0.17;
    registerZone('bPillar', pillar);
  }

  // =========================================================================
  // 12. ZONA: REAR LOWER (DIFUSOR / PARTE INFERIOR DO PARA-CHOQUE TRASEIRO)
  // =========================================================================
  const rearLowerShape = new THREE.Shape();
  rearLowerShape.moveTo(-0.79, 0.43);
  rearLowerShape.lineTo(0.79, 0.43);
  rearLowerShape.quadraticCurveTo(0.82, 0.32, 0.74, 0.22);
  rearLowerShape.lineTo(-0.74, 0.22);
  rearLowerShape.quadraticCurveTo(-0.82, 0.32, -0.79, 0.43);

  const rearLowerGeo = createFrontExtrudedGeometry(rearLowerShape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 20,
  });
  const rearLower = createMesh(rearLowerGeo, materials.bodyPaint, 'onix-rear-lower-diffuser');
  rearLower.position.set(0, 0, -1.965);
  registerZone('rearLower', rearLower);

  // Aletas verticais esportivas do difusor traseiro RS
  const finGeo = new THREE.BoxGeometry(0.026, 0.155, 0.11);
  for (const fx of [-0.36, -0.14, 0.14, 0.36]) {
    const fin = createMesh(finGeo, materials.bodyPaint, `onix-rear-diffuser-fin-${fx}`);
    fin.position.set(fx, 0.29, -2.025);
    registerZone('rearLower', fin);
  }

  // Ponteira esportiva cromada saindo do difusor (lado direito)
  const exhaustGeo = new THREE.CylinderGeometry(0.038, 0.042, 0.16, 20);
  exhaustGeo.rotateX(Math.PI / 2);
  const exhaustTip = createMesh(exhaustGeo, materials.chrome, 'onix-exhaust-tip');
  exhaustTip.position.set(0.50, 0.275, -2.01);
  bodyGroup.add(exhaustTip);

  const exhaustInnerGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.04, 16);
  exhaustInnerGeo.rotateX(Math.PI / 2);
  const exhaustInner = createMesh(exhaustInnerGeo, materials.darkTrim, 'onix-exhaust-inner');
  exhaustInner.position.set(0.50, 0.275, -2.075);
  bodyGroup.add(exhaustInner);

  // =========================================================================
  // 13. ZONA: SPOILER (AEROFÓLIO TRASEIRO ESPORTIVO RS)
  // =========================================================================
  const spoilerProfile = new THREE.Shape();
  spoilerProfile.moveTo(-1.31, 1.385);
  spoilerProfile.bezierCurveTo(-1.46, 1.405, -1.60, 1.415, -1.70, 1.395);
  spoilerProfile.lineTo(-1.68, 1.352);
  spoilerProfile.bezierCurveTo(-1.56, 1.362, -1.42, 1.355, -1.32, 1.345);
  spoilerProfile.closePath();

  const spoilerGeo = createSideExtrudedGeometry(spoilerProfile, {
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.014,
    bevelSegments: 4,
    curveSegments: 20,
  });
  registerZone('spoiler', createMesh(spoilerGeo, materials.bodyPaint, 'onix-rear-spoiler'));

  // Abas laterais do aerofólio envolvendo o topo do vidro traseiro
  const spoilerEndplateGeo = new THREE.BoxGeometry(0.04, 0.18, 0.16);
  for (const side of [-1, 1] as const) {
    const endplate = createMesh(
      spoilerEndplateGeo,
      materials.bodyPaint,
      side < 0 ? 'onix-spoiler-endplate-left' : 'onix-spoiler-endplate-right',
    );
    endplate.position.set(side * 0.625, 1.29, -1.56);
    endplate.rotation.x = 0.55;
    registerZone('spoiler', endplate);
  }

  // =========================================================================
  // 14. VIDROS (PARA-BRISA, LATERAIS E VIGIA TRASEIRA)
  // =========================================================================
  // Para-brisa inclinado
  const windshieldShape = new THREE.Shape();
  windshieldShape.moveTo(0.95, 0.89);
  windshieldShape.bezierCurveTo(0.74, 1.10, 0.48, 1.32, 0.25, 1.395);
  windshieldShape.lineTo(0.22, 1.38);
  windshieldShape.bezierCurveTo(0.45, 1.30, 0.70, 1.08, 0.91, 0.88);
  windshieldShape.closePath();

  const windshieldGeo = createSideExtrudedGeometry(windshieldShape, {
    depth: 1.18,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 20,
  });
  const windshield = createMesh(windshieldGeo, materials.glass, 'onix-windshield');
  windshield.position.z = 0.015;
  glassMeshes.push(windshield);
  bodyGroup.add(windshield);

  // Janelas laterais (formato contínuo esportivo com linha de cintura ascendente)
  const sideWindowShape = new THREE.Shape();
  sideWindowShape.moveTo(0.75, 0.92);
  sideWindowShape.bezierCurveTo(0.52, 1.13, 0.32, 1.33, 0.16, 1.375);
  sideWindowShape.bezierCurveTo(-0.30, 1.40, -0.82, 1.38, -1.24, 1.32);
  sideWindowShape.quadraticCurveTo(-1.38, 1.18, -1.36, 1.00);
  sideWindowShape.bezierCurveTo(-0.74, 0.95, 0.06, 0.92, 0.75, 0.92);

  const sideWindowGeo = createSideExtrudedGeometry(sideWindowShape, {
    depth: 0.025,
    bevelEnabled: false,
    curveSegments: 24,
  });

  for (const side of [-1, 1] as const) {
    const sideGlass = createMesh(
      sideWindowGeo,
      materials.glass,
      side < 0 ? 'onix-side-glass-left' : 'onix-side-glass-right',
    );
    sideGlass.position.x = side * 0.676;
    sideGlass.rotation.z = side * 0.01;
    glassMeshes.push(sideGlass);
    bodyGroup.add(sideGlass);
  }

  // Vigia traseira (vidro da tampa)
  const rearGlassShape = new THREE.Shape();
  rearGlassShape.moveTo(-1.42, 1.355);
  rearGlassShape.bezierCurveTo(-1.58, 1.24, -1.72, 1.10, -1.83, 0.975);
  rearGlassShape.lineTo(-1.80, 0.96);
  rearGlassShape.bezierCurveTo(-1.69, 1.08, -1.55, 1.22, -1.40, 1.34);
  rearGlassShape.closePath();

  const rearGlassGeo = createSideExtrudedGeometry(rearGlassShape, {
    depth: 1.12,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 18,
  });
  const rearGlass = createMesh(rearGlassGeo, materials.glass, 'onix-rear-glass');
  rearGlass.position.z = -0.015;
  glassMeshes.push(rearGlass);
  bodyGroup.add(rearGlass);

  // =========================================================================
  // 15. FARÓIS PROJETORES AFILADOS + DRLs VERTICAIS EM L (ONIX RS)
  // =========================================================================
  const headlightShape = new THREE.Shape();
  headlightShape.moveTo(0, 0);
  headlightShape.quadraticCurveTo(0.14, 0.015, 0.29, 0.065);
  headlightShape.quadraticCurveTo(0.32, 0.105, 0.25, 0.135);
  headlightShape.bezierCurveTo(0.14, 0.125, 0.04, 0.095, -0.04, 0.055);
  headlightShape.quadraticCurveTo(-0.04, 0.015, 0, 0);

  const headlightHousingGeo = createFrontExtrudedGeometry(headlightShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });

  const headlightLensGeo = createFrontExtrudedGeometry(headlightShape, {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 16,
  });

  const projectorRingGeo = new THREE.CylinderGeometry(0.032, 0.034, 0.04, 20);
  projectorRingGeo.rotateX(Math.PI / 2);

  // DRL vertical em L no para-choque dianteiro
  const drlLShape = new THREE.Shape();
  drlLShape.moveTo(0, 0);
  drlLShape.lineTo(0.085, 0);
  drlLShape.lineTo(0.085, 0.024);
  drlLShape.lineTo(0.024, 0.024);
  drlLShape.lineTo(0.024, 0.145);
  drlLShape.lineTo(0, 0.145);
  drlLShape.closePath();

  const drlLBeamGeo = createFrontExtrudedGeometry(drlLShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 2,
  });

  const drlHousingGeo = new THREE.BoxGeometry(0.125, 0.185, 0.036);
  const drlLensGeo = new THREE.BoxGeometry(0.11, 0.17, 0.014);

  for (const side of [-1, 1] as const) {
    const label = side < 0 ? 'left' : 'right';

    // Carcaça do farol principal
    const housing = createMesh(
      headlightHousingGeo,
      materials.headlightHousing,
      `onix-headlight-housing-${label}`,
    );
    housing.position.set(side * 0.48, 0.64, 1.945);
    housing.scale.x = side;
    housing.rotation.y = side * -0.28;
    headlightHousingMeshes.push(housing);
    bodyGroup.add(housing);

    // Canhão projetor interno + assinatura LED do farol
    const projector = createMesh(
      projectorRingGeo,
      materials.headlightBeam,
      `onix-headlight-projector-${label}`,
    );
    projector.position.set(side * 0.61, 0.70, 1.95);
    projector.rotation.y = side * -0.22;
    headlightBeamMeshes.push(projector);
    bodyGroup.add(projector);

    const browLedGeo = new THREE.BoxGeometry(0.24, 0.016, 0.016);
    const browLed = createMesh(
      browLedGeo,
      materials.headlightBeam,
      `onix-headlight-led-strip-${label}`,
    );
    browLed.position.set(side * 0.59, 0.665, 1.985);
    browLed.rotation.y = side * -0.28;
    browLed.rotation.z = side * 0.16;
    headlightBeamMeshes.push(browLed);
    bodyGroup.add(browLed);

    // Lente externa translúcida do farol
    const lens = createMesh(
      headlightLensGeo,
      materials.headlightLens,
      `onix-headlight-lens-${label}`,
    );
    lens.position.set(side * 0.48, 0.64, 1.995);
    lens.scale.x = side;
    lens.rotation.y = side * -0.28;
    headlightLensMeshes.push(lens);
    bodyGroup.add(lens);

    // DRL Vertical em L no para-choque
    const drlHousing = createMesh(
      drlHousingGeo,
      materials.headlightHousing,
      `onix-drl-housing-${label}`,
    );
    drlHousing.position.set(side * 0.71, 0.465, 1.995);
    drlHousing.rotation.y = side * -0.28;
    headlightHousingMeshes.push(drlHousing);
    bodyGroup.add(drlHousing);

    const drlBeam = createMesh(
      drlLBeamGeo,
      materials.headlightBeam,
      `onix-drl-beam-${label}`,
    );
    drlBeam.position.set(side * 0.75, 0.395, 2.008);
    drlBeam.scale.x = -side;
    drlBeam.rotation.y = side * -0.28;
    headlightBeamMeshes.push(drlBeam);
    bodyGroup.add(drlBeam);

    const drlLens = createMesh(
      drlLensGeo,
      materials.headlightLens,
      `onix-drl-lens-${label}`,
    );
    drlLens.position.set(side * 0.71, 0.465, 2.018);
    drlLens.rotation.y = side * -0.28;
    headlightLensMeshes.push(drlLens);
    bodyGroup.add(drlLens);
  }

  // =========================================================================
  // 16. LANTERNAS TRASEIRAS HORIZONTAIS MODERNAS + BRAKE LIGHT
  // =========================================================================
  const taillightShape = new THREE.Shape();
  taillightShape.moveTo(0, 0);
  taillightShape.lineTo(0.36, -0.015);
  taillightShape.quadraticCurveTo(0.41, 0.04, 0.37, 0.115);
  taillightShape.lineTo(0.03, 0.105);
  taillightShape.quadraticCurveTo(-0.02, 0.05, 0, 0);

  const taillightGeo = createFrontExtrudedGeometry(taillightShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.01,
    bevelSegments: 3,
    curveSegments: 16,
  });

  const rearReflectorGeo = new THREE.BoxGeometry(0.16, 0.026, 0.02);

  for (const side of [-1, 1] as const) {
    const label = side < 0 ? 'left' : 'right';

    const tail = createMesh(
      taillightGeo,
      materials.taillightLens,
      `onix-taillight-${label}`,
    );
    tail.position.set(side * 0.34, 0.78, -2.01);
    tail.scale.x = side;
    tail.rotation.y = side * 0.16;
    taillightMeshes.push(tail);
    bodyGroup.add(tail);

    // Refletor traseiro inferior no para-choque
    const reflector = createMesh(
      rearReflectorGeo,
      materials.taillightLens,
      `onix-rear-reflector-${label}`,
    );
    reflector.position.set(side * 0.62, 0.455, -2.025);
    reflector.rotation.y = side * 0.18;
    taillightMeshes.push(reflector);
    bodyGroup.add(reflector);
  }

  // Terceira luz de freio (brake light) central no aerofólio
  const brakeLightGeo = new THREE.BoxGeometry(0.28, 0.024, 0.028);
  const brakeLight = createMesh(brakeLightGeo, materials.taillightLens, 'onix-brake-light');
  brakeLight.position.set(0, 1.375, -1.70);
  taillightMeshes.push(brakeLight);
  bodyGroup.add(brakeLight);

  // Gravata Chevrolet traseira central
  const rearBowtie = createMesh(bowtieTrimGeo, materials.darkTrim, 'onix-rear-bowtie');
  rearBowtie.position.set(0, 0.84, -2.038);
  rearBowtie.rotation.y = Math.PI;
  rearBowtie.scale.set(0.85, 0.85, 0.7);
  bodyGroup.add(rearBowtie);

  // =========================================================================
  // 17. MAÇANETAS DAS 4 PORTAS
  // =========================================================================
  const handleGeo = new THREE.BoxGeometry(0.032, 0.032, 0.145);
  const handleZs = [0.06, -0.74];
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < handleZs.length; i++) {
      const handle = createMesh(
        handleGeo,
        materials.bodyPaint,
        `onix-door-handle-${side < 0 ? 'l' : 'r'}-${i}`,
      );
      handle.position.set(side * 0.855, 0.825 + i * 0.015, handleZs[i]);
      registerBody(handle);
    }
  }

  // =========================================================================
  // 18. PLACAS MERCOSUL (FRENTE E TRÁS)
  // =========================================================================
  const plateFrameGeo = new THREE.BoxGeometry(0.42, 0.145, 0.018);
  const plateFaceGeo = new THREE.PlaneGeometry(0.40, 0.13);

  // Dianteira
  const frontPlateFrame = createMesh(plateFrameGeo, materials.darkTrim, 'onix-front-plate-frame');
  frontPlateFrame.position.set(0, 0.39, 2.066);
  bodyGroup.add(frontPlateFrame);

  const frontPlate = createMesh(plateFaceGeo, materials.plateMat, 'onix-front-plate');
  frontPlate.position.set(0, 0.39, 2.078);
  plateMeshes.push(frontPlate);
  bodyGroup.add(frontPlate);

  // Traseira
  const rearPlateFrame = createMesh(plateFrameGeo, materials.darkTrim, 'onix-rear-plate-frame');
  rearPlateFrame.position.set(0, 0.585, -2.032);
  bodyGroup.add(rearPlateFrame);

  const rearPlate = createMesh(plateFaceGeo, materials.plateMat, 'onix-rear-plate');
  rearPlate.position.set(0, 0.585, -2.043);
  rearPlate.rotation.y = Math.PI;
  plateMeshes.push(rearPlate);
  bodyGroup.add(rearPlate);

  // =========================================================================
  // 19. 4 WHEEL NODES DIRETAMENTE EM ROOT (FORA DE bodyGroup)
  // =========================================================================
  const wheelDefinitions: { name: string; pos: [number, number, number] }[] = [
    { name: 'wheel-fl', pos: [-0.79, 0.31, 1.28] },
    { name: 'wheel-fr', pos: [0.79, 0.31, 1.28] },
    { name: 'wheel-rl', pos: [-0.79, 0.31, -1.27] },
    { name: 'wheel-rr', pos: [0.79, 0.31, -1.27] },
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
    wheelRadius: 0.31,
    wheelWidth: 0.22,
  };
}
