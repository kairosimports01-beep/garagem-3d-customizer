import * as THREE from 'three';
import type { WheelStyle } from '../../types/car';
import type { CarMaterialLibrary } from '../materials';

const lugChromeMat = new THREE.MeshStandardMaterial({
  color: 0xe8edf3,
  metalness: 0.96,
  roughness: 0.14,
});

const polishedLipMat = new THREE.MeshStandardMaterial({
  color: 0xf1f4f8,
  metalness: 0.95,
  roughness: 0.09,
});

const hubCapDarkMat = new THREE.MeshStandardMaterial({
  color: 0x16181d,
  metalness: 0.35,
  roughness: 0.4,
});

const discHatMat = new THREE.MeshStandardMaterial({
  color: 0x2b2f37,
  metalness: 0.62,
  roughness: 0.52,
});

const caliperHardwareMat = new THREE.MeshStandardMaterial({
  color: 0xbac2ce,
  metalness: 0.85,
  roughness: 0.26,
});

function enableShadows(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });
}

/**
 * Cria o pneu com perfil de banda de rodagem realista, ombros arredondados,
 * sulcos circunferenciais e protetor de borda usando LatheGeometry.
 * Eixo de rotação: eixo X.
 */
function createTireMesh(
  radius: number,
  rimRadius: number,
  width: number,
  material: THREE.Material
): THREE.Mesh {
  const halfW = width * 0.5;
  const sidewallH = radius - rimRadius;
  const grooveDepth = radius * 0.015;
  const crownR = radius;
  const shoulderR = radius - sidewallH * 0.14;
  const bulgeR = rimRadius + sidewallH * 0.48;
  const beadR = rimRadius * 0.985;

  // Perfil 2D (x = raio, y = coordenada axial de -halfW até +halfW)
  const pts: THREE.Vector2[] = [
    // Talão interno (-X)
    new THREE.Vector2(beadR, -halfW * 0.86),
    new THREE.Vector2(rimRadius * 1.02, -halfW * 0.91),
    // Parede lateral interna abaulada
    new THREE.Vector2(rimRadius + sidewallH * 0.22, -halfW * 0.97),
    new THREE.Vector2(bulgeR, -halfW),
    new THREE.Vector2(rimRadius + sidewallH * 0.74, -halfW * 0.975),
    // Ombro interno arredondado
    new THREE.Vector2(shoulderR, -halfW * 0.90),
    new THREE.Vector2(crownR * 0.993, -halfW * 0.78),
    new THREE.Vector2(crownR * 0.998, -halfW * 0.60),
    // Sulco circunferencial 1
    new THREE.Vector2(crownR * 0.998, -halfW * 0.42),
    new THREE.Vector2(crownR - grooveDepth, -halfW * 0.39),
    new THREE.Vector2(crownR - grooveDepth, -halfW * 0.33),
    new THREE.Vector2(crownR, -halfW * 0.30),
    // Sulco central
    new THREE.Vector2(crownR, -halfW * 0.05),
    new THREE.Vector2(crownR - grooveDepth, -halfW * 0.03),
    new THREE.Vector2(crownR - grooveDepth, halfW * 0.03),
    new THREE.Vector2(crownR, halfW * 0.05),
    // Sulco circunferencial 3
    new THREE.Vector2(crownR, halfW * 0.30),
    new THREE.Vector2(crownR - grooveDepth, halfW * 0.33),
    new THREE.Vector2(crownR - grooveDepth, halfW * 0.39),
    new THREE.Vector2(crownR * 0.998, halfW * 0.42),
    // Ombro externo arredondado
    new THREE.Vector2(crownR * 0.998, halfW * 0.60),
    new THREE.Vector2(crownR * 0.993, halfW * 0.78),
    new THREE.Vector2(shoulderR, halfW * 0.90),
    // Parede lateral externa com protetor de borda (rim protector)
    new THREE.Vector2(rimRadius + sidewallH * 0.74, halfW * 0.975),
    new THREE.Vector2(bulgeR, halfW),
    new THREE.Vector2(rimRadius + sidewallH * 0.22, halfW * 0.98),
    new THREE.Vector2(rimRadius * 1.03, halfW * 0.93),
    new THREE.Vector2(beadR, halfW * 0.86),
  ];

  const geo = new THREE.LatheGeometry(pts, 48);
  // Alinha o eixo de revolução (Y) ao eixo X; +Y do perfil passa para +X
  geo.rotateZ(-Math.PI / 2);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'tire';
  return mesh;
}

/**
 * Cria o aro completo (barrel interno + borda frontal/lip escalonada).
 * Face externa voltada para +X.
 */
function createRimBarrelGroup(
  rimRadius: number,
  width: number,
  wheelMat: THREE.Material,
  highlightLip: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'rimBarrel';
  const halfW = width * 0.5;

  const innerR = rimRadius * 0.885;
  const barrelPts: THREE.Vector2[] = [
    // Flange traseira (-X)
    new THREE.Vector2(rimRadius * 0.94, -halfW * 0.87),
    new THREE.Vector2(rimRadius * 1.015, -halfW * 0.87),
    new THREE.Vector2(rimRadius * 1.015, -halfW * 0.81),
    new THREE.Vector2(rimRadius * 0.955, -halfW * 0.78),
    // Canal interno (drop center)
    new THREE.Vector2(innerR, -halfW * 0.66),
    new THREE.Vector2(innerR, halfW * 0.52),
    // Degrau frontal (stepped lip)
    new THREE.Vector2(rimRadius * 0.945, halfW * 0.64),
    new THREE.Vector2(rimRadius * 0.97, halfW * 0.78),
    new THREE.Vector2(rimRadius * 1.022, halfW * 0.84),
    new THREE.Vector2(rimRadius * 1.022, halfW * 0.885),
    new THREE.Vector2(rimRadius * 0.96, halfW * 0.895),
    new THREE.Vector2(rimRadius * 0.915, halfW * 0.83),
    new THREE.Vector2(innerR * 0.975, halfW * 0.68),
    new THREE.Vector2(innerR * 0.965, -halfW * 0.72),
    new THREE.Vector2(rimRadius * 0.94, -halfW * 0.87),
  ];

  const barrelGeo = new THREE.LatheGeometry(barrelPts, 48);
  barrelGeo.rotateZ(-Math.PI / 2);
  barrelGeo.computeVertexNormals();
  const barrelMesh = new THREE.Mesh(barrelGeo, wheelMat);
  group.add(barrelMesh);

  // Anel frontal polido na borda do aro
  const lipRadius = rimRadius * 0.99;
  const lipTube = rimRadius * 0.032;
  const lipGeo = new THREE.TorusGeometry(lipRadius, lipTube, 14, 48);
  lipGeo.rotateY(Math.PI / 2);
  const lipMesh = new THREE.Mesh(lipGeo, highlightLip ? polishedLipMat : wheelMat);
  lipMesh.position.x = halfW * 0.865;
  group.add(lipMesh);

  return group;
}

/**
 * Cria o disco de freio ventilado + cubo central (hat) e ranhuras sutis.
 * Posicionado recuado atrás dos raios.
 */
function createBrakeDiscGroup(
  rimRadius: number,
  width: number,
  brakeDiscMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'brakeDisc';

  const discRadius = rimRadius * 0.76;
  const discThickness = Math.max(width * 0.095, 0.018);
  const discX = -width * 0.06;

  // Prato principal do disco ventilado (dois discos finos separados por canal de ventilação)
  const plateThick = discThickness * 0.38;
  const plateGeo = new THREE.CylinderGeometry(discRadius, discRadius, plateThick, 40);
  plateGeo.rotateZ(-Math.PI / 2);

  const frontPlate = new THREE.Mesh(plateGeo, brakeDiscMat);
  frontPlate.position.x = discX + discThickness * 0.31;
  group.add(frontPlate);

  const rearPlate = new THREE.Mesh(plateGeo, brakeDiscMat);
  rearPlate.position.x = discX - discThickness * 0.31;
  group.add(rearPlate);

  // Núcleo ventilado entre os dois pratos
  const coreGeo = new THREE.CylinderGeometry(
    discRadius * 0.96,
    discRadius * 0.96,
    discThickness * 0.32,
    32
  );
  coreGeo.rotateZ(-Math.PI / 2);
  const coreMesh = new THREE.Mesh(coreGeo, discHatMat);
  coreMesh.position.x = discX;
  group.add(coreMesh);

  // Cubo central do disco (brake hat)
  const hatRadius = discRadius * 0.45;
  const hatGeo = new THREE.CylinderGeometry(hatRadius * 0.92, hatRadius, width * 0.14, 28);
  hatGeo.rotateZ(-Math.PI / 2);
  const hatMesh = new THREE.Mesh(hatGeo, discHatMat);
  hatMesh.position.x = discX + width * 0.04;
  group.add(hatMesh);

  // Ranhuras esportivas radiais (slots) na face externa do disco
  const slotCount = 8;
  const slotGeo = new THREE.BoxGeometry(
    0.0025,
    discRadius * 0.36,
    discRadius * 0.022
  );
  for (let i = 0; i < slotCount; i++) {
    const angle = (i / slotCount) * Math.PI * 2;
    const slot = new THREE.Mesh(slotGeo, discHatMat);
    const rMid = discRadius * 0.72;
    slot.position.set(
      discX + discThickness * 0.505,
      Math.cos(angle) * rMid,
      Math.sin(angle) * rMid
    );
    slot.rotation.x = -angle + 0.25;
    group.add(slot);
  }

  return group;
}

/**
 * Cria uma pinça de freio esportiva esculpida com ExtrudeGeometry e bevels suaves.
 * Posicionada na parte superior/frontal do disco, independente do lado (esquerdo ou direito).
 */
function createBrakeCaliperGroup(
  rimRadius: number,
  width: number,
  isRightSide: boolean,
  caliperMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'brakeCaliper';

  const sideSign = isRightSide ? 1 : -1;
  const discRadius = rimRadius * 0.76;
  const discX = sideSign * (-width * 0.06);

  const innerArcR = discRadius * 0.67;
  const outerArcR = discRadius * 1.05;
  const halfAngle = 0.44; // ~50 graus de arco

  // Perfil em arco da pinça no plano XY (depois rotacionado para o plano YZ)
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outerArcR, -halfAngle, halfAngle, false);
  shape.absarc(0, 0, innerArcR, halfAngle, -halfAngle, true);
  shape.closePath();

  const caliperDepth = width * 0.24;
  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: caliperDepth,
    bevelEnabled: true,
    bevelThickness: caliperDepth * 0.14,
    bevelSize: discRadius * 0.032,
    bevelSegments: 3,
    curveSegments: 18,
  });

  // Centraliza a extrusão em Z e rotaciona para que a espessura fique no eixo X
  extrudeGeo.translate(0, 0, -caliperDepth * 0.5);
  extrudeGeo.rotateY(Math.PI / 2);

  const bodyMesh = new THREE.Mesh(extrudeGeo, caliperMat);
  bodyMesh.position.x = discX + sideSign * (width * 0.025);

  // Posiciona na parte superior/frontal do disco (+Y e +Z)
  // Com rotateY(PI/2), o ângulo 0 do arco original (+X) aponta para -Z; ajustamos rotation.x
  // para colocar o arco no quadrante superior-frontal (aprox. +38 graus acima do eixo +Z).
  const targetAngle = Math.PI - 0.62;
  bodyMesh.rotation.x = targetAngle;
  group.add(bodyMesh);

  // Detalhe metálico (ponte/clip superior das pastilhas)
  const bridgeGeo = new THREE.BoxGeometry(
    caliperDepth * 0.72,
    discRadius * 0.14,
    discRadius * 0.22
  );
  const bridgeMesh = new THREE.Mesh(bridgeGeo, caliperHardwareMat);
  const bridgeR = (innerArcR + outerArcR) * 0.51;
  const elevAngle = 0.62; // ~35 graus acima do eixo +Z
  bridgeMesh.position.set(
    discX + sideSign * (width * 0.025 + caliperDepth * 0.18),
    Math.sin(elevAngle) * bridgeR,
    Math.cos(elevAngle) * bridgeR
  );
  bridgeMesh.rotation.x = -elevAngle;
  group.add(bridgeMesh);

  return group;
}

/**
 * Adiciona 5 parafusos cromados ao redor do cubo central.
 */
function addLugNuts(
  parent: THREE.Group,
  hubX: number,
  boltCircleRadius: number,
  nutRadius: number,
  nutDepth: number,
  count = 5,
  angleOffset = 0
): void {
  const nutGeo = new THREE.CylinderGeometry(nutRadius * 0.85, nutRadius, nutDepth, 6);
  nutGeo.rotateZ(-Math.PI / 2);

  for (let i = 0; i < count; i++) {
    const a = angleOffset + (i / count) * Math.PI * 2;
    const nut = new THREE.Mesh(nutGeo, lugChromeMat);
    nut.position.set(
      hubX,
      Math.cos(a) * boltCircleRadius,
      Math.sin(a) * boltCircleRadius
    );
    parent.add(nut);
  }
}

/**
 * Adiciona calota central detalhada com anel metálico.
 */
function addCenterCap(
  parent: THREE.Group,
  faceX: number,
  capRadius: number,
  wheelMat: THREE.Material
): void {
  const baseGeo = new THREE.CylinderGeometry(capRadius * 0.94, capRadius, capRadius * 0.24, 28);
  baseGeo.rotateZ(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, wheelMat);
  baseMesh.position.x = faceX;
  parent.add(baseMesh);

  const emblemGeo = new THREE.CylinderGeometry(capRadius * 0.68, capRadius * 0.72, capRadius * 0.09, 28);
  emblemGeo.rotateZ(-Math.PI / 2);
  const emblemMesh = new THREE.Mesh(emblemGeo, hubCapDarkMat);
  emblemMesh.position.x = faceX + capRadius * 0.12;
  parent.add(emblemMesh);

  const ringGeo = new THREE.TorusGeometry(capRadius * 0.72, capRadius * 0.05, 10, 28);
  ringGeo.rotateY(Math.PI / 2);
  const ringMesh = new THREE.Mesh(ringGeo, lugChromeMat);
  ringMesh.position.x = faceX + capRadius * 0.14;
  parent.add(ringMesh);
}

/**
 * Estilo 1: 'vw-5spoke' — 5 raios largos e limpos estilo VW OEM + calota central + 5 parafusos cromados.
 */
function createVW5SpokeFace(
  rimRadius: number,
  width: number,
  wheelMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const halfW = width * 0.5;
  const outerR = rimRadius * 0.925;
  const hubR = rimRadius * 0.30;
  const faceX = halfW * 0.62;

  // Cubo central estrutural
  const hubGeo = new THREE.CylinderGeometry(hubR * 0.95, hubR * 1.06, width * 0.22, 32);
  hubGeo.rotateZ(-Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, wheelMat);
  hubMesh.position.x = faceX - width * 0.12;
  group.add(hubMesh);

  // Geometria esculpida de 1 raio largo com curvas suaves e bevel
  const spokeLen = outerR - hubR * 0.72;
  const baseHalfW = rimRadius * 0.115;
  const tipHalfW = rimRadius * 0.145;
  const shape = new THREE.Shape();
  shape.moveTo(-baseHalfW, 0);
  shape.quadraticCurveTo(-baseHalfW * 0.88, spokeLen * 0.5, -tipHalfW, spokeLen);
  shape.quadraticCurveTo(0, spokeLen * 1.03, tipHalfW, spokeLen);
  shape.quadraticCurveTo(baseHalfW * 0.88, spokeLen * 0.5, baseHalfW, 0);
  shape.closePath();

  const spokeDepth = width * 0.11;
  const spokeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: spokeDepth,
    bevelEnabled: true,
    bevelThickness: spokeDepth * 0.25,
    bevelSize: rimRadius * 0.015,
    bevelSegments: 3,
    curveSegments: 10,
  });
  spokeGeo.translate(0, hubR * 0.72, -spokeDepth * 0.5);
  // Alinha espessura (Z) ao eixo X e comprimento do raio (Y) radialmente
  spokeGeo.rotateY(Math.PI / 2);
  // Leve conicidade côncava em direção ao cubo
  spokeGeo.rotateZ(-0.08);

  for (let i = 0; i < 5; i++) {
    const spokeHolder = new THREE.Group();
    const mesh = new THREE.Mesh(spokeGeo, wheelMat);
    mesh.position.x = faceX;
    spokeHolder.add(mesh);
    spokeHolder.rotation.x = (i / 5) * Math.PI * 2;
    group.add(spokeHolder);
  }

  addCenterCap(group, faceX + width * 0.01, rimRadius * 0.16, wheelMat);
  addLugNuts(
    group,
    faceX + width * 0.005,
    rimRadius * 0.23,
    rimRadius * 0.032,
    width * 0.08,
    5,
    Math.PI / 5
  );

  return group;
}

/**
 * Estilo 2: 'bbs-mesh' — 10 raios duplos em Y (estilo BBS esportivo multi-raios) + anel externo polido + cubo central.
 */
function createBBSMeshFace(
  rimRadius: number,
  width: number,
  wheelMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const halfW = width * 0.5;
  const outerR = rimRadius * 0.90;
  const hubR = rimRadius * 0.27;
  const faceX = halfW * 0.44; // Recuado para destacar o lip polido profundo

  // Cubo central esportivo
  const hubGeo = new THREE.CylinderGeometry(hubR * 0.9, hubR * 1.05, width * 0.22, 32);
  hubGeo.rotateZ(-Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, wheelMat);
  hubMesh.position.x = faceX - width * 0.09;
  group.add(hubMesh);

  // Cada raio em Y: uma haste curta que se divide em 2 braços finos até o aro
  const yCount = 10;
  const armLen = outerR - hubR * 0.78;
  const splitY = armLen * 0.34;
  const spread = (Math.PI / yCount) * 0.88; // Abertura em Y
  const armW = rimRadius * 0.036;

  // Braço esquerdo e direito de cada Y usando extrusão limpa
  const createArmGeo = (side: 1 | -1): THREE.ExtrudeGeometry => {
    const tipX = side * Math.sin(spread) * outerR * 0.84;
    const midX = side * armW * 0.65;
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.lineTo(midX + side * armW * 0.5, splitY);
    s.lineTo(tipX + side * armW * 0.55, armLen);
    s.lineTo(tipX - side * armW * 0.55, armLen);
    s.lineTo(midX - side * armW * 0.5, splitY);
    s.lineTo(-side * armW * 0.5, 0);
    s.closePath();

    const depth = width * 0.09;
    const geo = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.2,
      bevelSize: rimRadius * 0.006,
      bevelSegments: 2,
    });
    geo.translate(0, hubR * 0.78, -depth * 0.5);
    geo.rotateY(Math.PI / 2);
    geo.rotateZ(-0.11);
    return geo;
  };

  const leftArmGeo = createArmGeo(-1);
  const rightArmGeo = createArmGeo(1);

  for (let i = 0; i < yCount; i++) {
    const holder = new THREE.Group();
    const lMesh = new THREE.Mesh(leftArmGeo, wheelMat);
    const rMesh = new THREE.Mesh(rightArmGeo, wheelMat);
    lMesh.position.x = faceX;
    rMesh.position.x = faceX;
    holder.add(lMesh, rMesh);
    holder.rotation.x = (i / yCount) * Math.PI * 2;
    group.add(holder);
  }

  // Anel interno de montagem bipartido com micro-parafusos cromados (assinatura BBS)
  const boltRingR = rimRadius * 0.875;
  const boltRingGeo = new THREE.TorusGeometry(boltRingR, rimRadius * 0.022, 10, 48);
  boltRingGeo.rotateY(Math.PI / 2);
  const boltRingMesh = new THREE.Mesh(boltRingGeo, polishedLipMat);
  boltRingMesh.position.x = faceX + width * 0.10;
  group.add(boltRingMesh);

  const rivetCount = 24;
  const rivetGeo = new THREE.CylinderGeometry(
    rimRadius * 0.013,
    rimRadius * 0.013,
    width * 0.04,
    8
  );
  rivetGeo.rotateZ(-Math.PI / 2);
  for (let i = 0; i < rivetCount; i++) {
    const a = (i / rivetCount) * Math.PI * 2;
    const rivet = new THREE.Mesh(rivetGeo, lugChromeMat);
    rivet.position.set(
      faceX + width * 0.12,
      Math.cos(a) * boltRingR,
      Math.sin(a) * boltRingR
    );
    group.add(rivet);
  }

  addCenterCap(group, faceX + width * 0.04, rimRadius * 0.165, wheelMat);
  addLugNuts(
    group,
    faceX + width * 0.01,
    rimRadius * 0.215,
    rimRadius * 0.026,
    width * 0.07,
    5
  );

  return group;
}

/**
 * Estilo 3: 'orbital' — clássico estilo VW Orbital (disco plano fechado com 5 recortes/alhetas radiais características + calota central).
 */
function createOrbitalFace(
  rimRadius: number,
  width: number,
  wheelMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const halfW = width * 0.5;
  const discR = rimRadius * 0.93;
  const faceX = halfW * 0.67;

  // Disco principal com 5 recortes radiais característicos (VW Orbital)
  const discShape = new THREE.Shape();
  discShape.absarc(0, 0, discR, 0, Math.PI * 2, false);

  const holeCount = 5;
  const holeInnerR = rimRadius * 0.52;
  const holeOuterR = rimRadius * 0.835;
  const innerSpan = 0.19;
  const outerSpan = 0.25;

  for (let i = 0; i < holeCount; i++) {
    const baseA = (i / holeCount) * Math.PI * 2;
    const a1 = baseA - innerSpan;
    const a2 = baseA + innerSpan;
    const b1 = baseA - outerSpan;
    const b2 = baseA + outerSpan;

    const hole = new THREE.Path();
    hole.moveTo(Math.cos(a1) * holeInnerR, Math.sin(a1) * holeInnerR);
    hole.quadraticCurveTo(
      Math.cos(baseA) * (holeInnerR * 0.97),
      Math.sin(baseA) * (holeInnerR * 0.97),
      Math.cos(a2) * holeInnerR,
      Math.sin(a2) * holeInnerR
    );
    hole.lineTo(Math.cos(b2) * holeOuterR, Math.sin(b2) * holeOuterR);
    hole.quadraticCurveTo(
      Math.cos(baseA) * (holeOuterR * 1.03),
      Math.sin(baseA) * (holeOuterR * 1.03),
      Math.cos(b1) * holeOuterR,
      Math.sin(b1) * holeOuterR
    );
    hole.closePath();
    discShape.holes.push(hole);
  }

  const plateDepth = width * 0.085;
  const discGeo = new THREE.ExtrudeGeometry(discShape, {
    depth: plateDepth,
    bevelEnabled: true,
    bevelThickness: plateDepth * 0.28,
    bevelSize: rimRadius * 0.014,
    bevelSegments: 3,
    curveSegments: 36,
  });
  discGeo.translate(0, 0, -plateDepth * 0.5);
  discGeo.rotateY(Math.PI / 2);

  const discMesh = new THREE.Mesh(discGeo, wheelMat);
  discMesh.position.x = faceX;
  group.add(discMesh);

  // 5 alhetas/nervuras radiais elevadas entre os recortes (assinatura visual da Orbital)
  const finLen = rimRadius * 0.34;
  const finW = rimRadius * 0.06;
  const finShape = new THREE.Shape();
  finShape.moveTo(-finW * 0.65, 0);
  finShape.lineTo(-finW, finLen);
  finShape.lineTo(finW, finLen);
  finShape.lineTo(finW * 0.65, 0);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: width * 0.03,
    bevelEnabled: true,
    bevelThickness: width * 0.01,
    bevelSize: rimRadius * 0.008,
    bevelSegments: 2,
  });
  finGeo.translate(0, rimRadius * 0.50, 0);
  finGeo.rotateY(Math.PI / 2);

  for (let i = 0; i < 5; i++) {
    const holder = new THREE.Group();
    const fin = new THREE.Mesh(finGeo, wheelMat);
    fin.position.x = faceX + plateDepth * 0.45;
    holder.add(fin);
    holder.rotation.x = ((i + 0.5) / 5) * Math.PI * 2;
    group.add(holder);
  }

  // Calota central grande característica da Orbital cobrindo o centro
  const bigCapR = rimRadius * 0.39;
  const bigCapGeo = new THREE.CylinderGeometry(bigCapR * 0.94, bigCapR, width * 0.055, 36);
  bigCapGeo.rotateZ(-Math.PI / 2);
  const bigCapMesh = new THREE.Mesh(bigCapGeo, wheelMat);
  bigCapMesh.position.x = faceX + plateDepth * 0.62;
  group.add(bigCapMesh);

  // Sulco de encaixe da calota central
  const seamGeo = new THREE.TorusGeometry(bigCapR * 0.98, rimRadius * 0.01, 8, 36);
  seamGeo.rotateY(Math.PI / 2);
  const seamMesh = new THREE.Mesh(seamGeo, hubCapDarkMat);
  seamMesh.position.x = faceX + plateDepth * 0.58;
  group.add(seamMesh);

  addCenterCap(group, faceX + plateDepth * 0.78, rimRadius * 0.145, wheelMat);

  return group;
}

/**
 * Estilo 4: 'concave-sport' — 5 raios duplos finos e côncavos agressivos deixando bem visível o disco e a pinça colorida.
 */
function createConcaveSportFace(
  rimRadius: number,
  width: number,
  wheelMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();
  const halfW = width * 0.5;
  const outerR = rimRadius * 0.93;
  const hubR = rimRadius * 0.25;
  // Cubo bem recuado para criar concavidade profunda agressiva
  const hubX = halfW * 0.24;

  // Cubo compacto profundo
  const hubGeo = new THREE.CylinderGeometry(hubR * 0.92, hubR * 1.05, width * 0.18, 30);
  hubGeo.rotateZ(-Math.PI / 2);
  const hubMesh = new THREE.Mesh(hubGeo, wheelMat);
  hubMesh.position.x = hubX - width * 0.06;
  group.add(hubMesh);

  // Par de raios finos (split 5-spoke) com forte inclinação côncava para fora (+X)
  const spokeLen = outerR - hubR * 0.74;
  const createTwinSpokeGeo = (side: 1 | -1): THREE.ExtrudeGeometry => {
    const baseOffset = side * rimRadius * 0.062;
    const tipOffset = side * rimRadius * 0.115;
    const halfThickBase = rimRadius * 0.032;
    const halfThickTip = rimRadius * 0.025;

    const s = new THREE.Shape();
    s.moveTo(baseOffset - halfThickBase, 0);
    s.lineTo(tipOffset - halfThickTip, spokeLen);
    s.lineTo(tipOffset + halfThickTip, spokeLen);
    s.lineTo(baseOffset + halfThickBase, 0);
    s.closePath();

    const depth = width * 0.095;
    const geo = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.22,
      bevelSize: rimRadius * 0.008,
      bevelSegments: 2,
    });
    geo.translate(0, hubR * 0.74, -depth * 0.5);
    geo.rotateY(Math.PI / 2);
    // Forte inclinação côncava (ponta externa projeta-se para +X até a borda do aro)
    geo.rotateZ(-0.26);
    return geo;
  };

  const leftGeo = createTwinSpokeGeo(-1);
  const rightGeo = createTwinSpokeGeo(1);

  for (let i = 0; i < 5; i++) {
    const holder = new THREE.Group();
    const leftMesh = new THREE.Mesh(leftGeo, wheelMat);
    const rightMesh = new THREE.Mesh(rightGeo, wheelMat);
    leftMesh.position.x = hubX;
    rightMesh.position.x = hubX;
    holder.add(leftMesh, rightMesh);
    holder.rotation.x = (i / 5) * Math.PI * 2;
    group.add(holder);
  }

  addCenterCap(group, hubX + width * 0.02, rimRadius * 0.135, wheelMat);
  addLugNuts(
    group,
    hubX + width * 0.015,
    rimRadius * 0.20,
    rimRadius * 0.027,
    width * 0.075,
    5,
    Math.PI / 5
  );

  return group;
}

/**
 * Monta o conjunto completo de uma roda automotiva 3D detalhada.
 * - Eixo de rotação ao longo do eixo X.
 * - Lado externo da roda voltado para +X quando isRightSide = true e para -X quando isRightSide = false.
 */
export function createWheelAssembly(
  style: WheelStyle,
  radius: number,
  width: number,
  isRightSide: boolean,
  materials: CarMaterialLibrary
): THREE.Group {
  const root = new THREE.Group();
  root.name = `wheel_${style}_${isRightSide ? 'R' : 'L'}`;

  const rimRadius = radius * 0.68;

  // Grupo rotacional construído com face externa em +X;
  // para o lado esquerdo rotacionamos Math.PI em Y (mantendo normais válidas sem escala negativa)
  const wheelBody = new THREE.Group();
  wheelBody.name = 'wheelBody';

  // 1. Pneu realista
  const tireMesh = createTireMesh(radius, rimRadius, width, materials.tireRubber);
  wheelBody.add(tireMesh);

  // 2. Aro (barrel + lip)
  const rimBarrel = createRimBarrelGroup(
    rimRadius,
    width,
    materials.wheelMat,
    style === 'bbs-mesh'
  );
  wheelBody.add(rimBarrel);

  // 3. Disco de freio ventilado
  const brakeDisc = createBrakeDiscGroup(rimRadius, width, materials.brakeDisc);
  wheelBody.add(brakeDisc);

  // 4. Raios conforme o estilo selecionado
  let spokeFace: THREE.Group;
  switch (style) {
    case 'vw-5spoke':
      spokeFace = createVW5SpokeFace(rimRadius, width, materials.wheelMat);
      break;
    case 'bbs-mesh':
      spokeFace = createBBSMeshFace(rimRadius, width, materials.wheelMat);
      break;
    case 'orbital':
      spokeFace = createOrbitalFace(rimRadius, width, materials.wheelMat);
      break;
    case 'concave-sport':
      spokeFace = createConcaveSportFace(rimRadius, width, materials.wheelMat);
      break;
  }
  wheelBody.add(spokeFace);

  if (!isRightSide) {
    wheelBody.rotation.y = Math.PI;
  }
  root.add(wheelBody);

  // 5. Pinça de freio esportiva (sempre na posição superior/frontal do disco em ambos os lados)
  const caliper = createBrakeCaliperGroup(
    rimRadius,
    width,
    isRightSide,
    materials.caliperMat
  );
  root.add(caliper);

  // Garante sombras em todos os meshes
  enableShadows(root);

  return root;
}
