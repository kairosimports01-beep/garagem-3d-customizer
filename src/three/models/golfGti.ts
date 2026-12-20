import * as THREE from 'three';
import type { BuiltCarModel, WrapZone } from '../../types/car';
import { createEmptyZoneMap, type CarMaterialLibrary } from '../materials';

const WHEEL_RADIUS = 0.33;
const WHEEL_WIDTH = 0.24;

function configureMesh(mesh: THREE.Mesh, cast = true, receive = true): THREE.Mesh {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

/**
 * Extrudes a 2D shape defined in (z, y) car coordinates along X, centered at X = 0.
 * Shape X maps to car +Z (front), Shape Y maps to car +Y (up).
 */
function extrudeSideProfile(
  shape: THREE.Shape,
  width: number,
  bevelThickness = 0.04,
  bevelSize = 0.035,
  bevelSegments = 4,
  curveSegments = 20
): THREE.ExtrudeGeometry {
  const depth = Math.max(0.01, width - bevelThickness * 2);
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

/**
 * Extrudes a 2D shape defined in (x, y) front-view coordinates along Z, centered at Z = 0.
 */
function extrudeFrontProfile(
  shape: THREE.Shape,
  depth: number,
  bevelThickness = 0.015,
  bevelSize = 0.015,
  bevelSegments = 3,
  curveSegments = 16
): THREE.ExtrudeGeometry {
  const innerDepth = Math.max(0.005, depth - bevelThickness * 2);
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

/**
 * Extrudes a 2D shape defined in (x, z) top-down coordinates along Y.
 * Shape X maps to car X, Shape Y maps to car +Z.
 */
function extrudeTopProfile(
  shape: THREE.Shape,
  thickness: number,
  bevelThickness = 0.01,
  bevelSize = 0.01,
  bevelSegments = 3,
  curveSegments = 18
): THREE.ExtrudeGeometry {
  const inner = Math.max(0.004, thickness - bevelThickness * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: inner,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  geo.translate(0, 0, -inner / 2);
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createVwBadge(materials: CarMaterialLibrary, radius: number): THREE.Group {
  const group = new THREE.Group();

  const backing = configureMesh(
    new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.012, 28), materials.darkTrim)
  );
  backing.rotation.x = Math.PI / 2;
  group.add(backing);

  const ring = configureMesh(
    new THREE.Mesh(new THREE.TorusGeometry(radius * 0.92, radius * 0.1, 12, 32), materials.chrome)
  );
  ring.position.z = 0.007;
  group.add(ring);

  const barMat = materials.chrome;
  const barThickness = radius * 0.12;
  const barDepth = 0.008;

  const makeBar = (len: number, x: number, y: number, rotZ: number) => {
    const bar = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(barThickness, len, barDepth), barMat),
      false,
      true
    );
    bar.position.set(x, y, 0.008);
    bar.rotation.z = rotZ;
    group.add(bar);
  };

  // Upper V
  makeBar(radius * 0.82, -radius * 0.16, radius * 0.24, 0.34);
  makeBar(radius * 0.82, radius * 0.16, radius * 0.24, -0.34);

  // Lower W
  makeBar(radius * 0.96, -radius * 0.38, -radius * 0.06, 0.32);
  makeBar(radius * 0.96, radius * 0.38, -radius * 0.06, -0.32);
  makeBar(radius * 0.62, -radius * 0.12, -radius * 0.22, -0.34);
  makeBar(radius * 0.62, radius * 0.12, -radius * 0.22, 0.34);

  return group;
}

function createUDrls(materials: CarMaterialLibrary, scaleX = 1): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = [];
  const createSingleU = (width: number, height: number, offsetX: number, offsetY: number) => {
    const hw = width / 2;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, height);
    shape.lineTo(-hw, height * 0.18);
    shape.quadraticCurveTo(-hw, 0, -hw * 0.65, 0);
    shape.lineTo(hw * 0.65, 0);
    shape.quadraticCurveTo(hw, 0, hw, height * 0.18);
    shape.lineTo(hw, height);
    shape.lineTo(hw - 0.014, height);
    shape.lineTo(hw - 0.014, height * 0.2);
    shape.quadraticCurveTo(hw - 0.014, 0.014, hw * 0.62, 0.014);
    shape.lineTo(-hw * 0.62, 0.014);
    shape.quadraticCurveTo(-hw + 0.014, 0.014, -hw + 0.014, height * 0.2);
    shape.lineTo(-hw + 0.014, height);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.018,
      bevelEnabled: false,
      curveSegments: 10,
    });
    const mesh = configureMesh(new THREE.Mesh(geo, materials.headlightBeam), false, false);
    mesh.position.set(offsetX * scaleX, offsetY, 0);
    return mesh;
  };

  // Iconic Golf MK7 GTI double-U LED DRL signature
  meshes.push(createSingleU(0.145, 0.062, -0.075, -0.028));
  meshes.push(createSingleU(0.13, 0.056, 0.082, -0.025));

  return meshes;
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
  // 1. MAIN LOWER BODY SHELL (Sculpted Golf MK7 silhouette with wheel arches)
  // =========================================================================
  const archR = 0.395;
  const frontAxleZ = 1.32;
  const rearAxleZ = -1.31;
  const archCy = 0.34;

  const lowerBodyShape = new THREE.Shape();
  // Start at rear lower valance
  lowerBodyShape.moveTo(-2.03, 0.30);
  // Rear overhang up to rear arch
  lowerBodyShape.lineTo(rearAxleZ - archR, 0.25);
  // Rear wheel arch cutout
  lowerBodyShape.absarc(rearAxleZ, archCy, archR, Math.PI * 1.07, -Math.PI * 0.07, true);
  // Rocker sill between wheels
  lowerBodyShape.lineTo(frontAxleZ - archR, 0.21);
  // Front wheel arch cutout
  lowerBodyShape.absarc(frontAxleZ, archCy, archR, Math.PI * 1.07, -Math.PI * 0.07, true);
  // Front lower overhang
  lowerBodyShape.lineTo(1.98, 0.23);
  // Front nose & bumper upper curve
  lowerBodyShape.quadraticCurveTo(2.11, 0.38, 2.09, 0.59);
  lowerBodyShape.quadraticCurveTo(2.07, 0.72, 1.93, 0.75);
  // Low, taut Golf MK7 hood line
  lowerBodyShape.bezierCurveTo(1.56, 0.80, 1.16, 0.84, 0.84, 0.90);
  // Crisp MK7 beltline sweeping gently upward toward rear
  lowerBodyShape.bezierCurveTo(0.20, 0.92, -0.85, 0.95, -1.86, 0.99);
  // Rear hatch shoulder & tailgate curve
  lowerBodyShape.quadraticCurveTo(-2.00, 0.97, -2.04, 0.84);
  lowerBodyShape.bezierCurveTo(-2.07, 0.68, -2.09, 0.46, -2.03, 0.30);
  lowerBodyShape.closePath();

  const lowerBodyGeo = extrudeSideProfile(lowerBodyShape, 1.72, 0.055, 0.045, 5, 24);
  const lowerBodyMesh = configureMesh(new THREE.Mesh(lowerBodyGeo, materials.bodyPaint));
  bodyGroup.add(lowerBodyMesh);
  bodyMeshes.push(lowerBodyMesh);

  // Sculpted upper door / fender shoulders & tornado character line (both sides)
  const shoulderShape = new THREE.Shape();
  shoulderShape.moveTo(-1.90, 0.68);
  shoulderShape.lineTo(1.88, 0.63);
  shoulderShape.quadraticCurveTo(1.96, 0.71, 1.84, 0.76);
  shoulderShape.bezierCurveTo(1.10, 0.84, -0.45, 0.90, -1.84, 0.94);
  shoulderShape.quadraticCurveTo(-1.97, 0.86, -1.90, 0.68);
  shoulderShape.closePath();

  const shoulderGeo = extrudeSideProfile(shoulderShape, 1.77, 0.035, 0.025, 4, 20);
  const shoulderMesh = configureMesh(new THREE.Mesh(shoulderGeo, materials.bodyPaint));
  bodyGroup.add(shoulderMesh);
  bodyMeshes.push(shoulderMesh);

  // Subtle wide-body fender flares over all 4 wheel arches
  for (const side of [-1, 1] as const) {
    for (const axleZ of [frontAxleZ, rearAxleZ]) {
      const flareGeo = new THREE.TorusGeometry(archR + 0.012, 0.028, 10, 28, Math.PI * 1.02);
      const flare = configureMesh(new THREE.Mesh(flareGeo, materials.bodyPaint));
      flare.rotation.y = Math.PI / 2;
      flare.rotation.z = -0.02;
      flare.scale.set(1, 1, 0.55);
      flare.position.set(side * 0.865, archCy, axleZ);
      bodyGroup.add(flare);
      bodyMeshes.push(flare);

      // Dark wheel well liner inside arch
      const linerGeo = new THREE.CylinderGeometry(
        archR - 0.005,
        archR - 0.005,
        0.34,
        24,
        1,
        true,
        0,
        Math.PI * 1.15
      );
      const liner = configureMesh(new THREE.Mesh(linerGeo, materials.darkTrim), false, true);
      liner.rotation.z = Math.PI / 2;
      liner.rotation.x = -Math.PI * 0.075;
      liner.position.set(side * 0.72, archCy, axleZ);
      bodyGroup.add(liner);
    }
  }

  // Dark underbody floor pan
  const underbody = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.08, 3.65), materials.darkTrim),
    true,
    true
  );
  underbody.position.set(0, 0.21, 0.0);
  bodyGroup.add(underbody);

  // =========================================================================
  // 2. UPPER CABIN & ICONIC THICK GOLF MK7 C-PILLAR
  // =========================================================================
  // Main structural cabin greenhouse frame (tapered inward via tumblehome width)
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.90, 0.95);
  // Steeply raked sporty rear hatch
  cabinShape.bezierCurveTo(-1.78, 1.14, -1.62, 1.30, -1.42, 1.37);
  // Firm horizontal Golf roofline
  cabinShape.bezierCurveTo(-0.92, 1.405, -0.22, 1.405, 0.24, 1.375);
  // Sporty A-pillar slope
  cabinShape.bezierCurveTo(0.46, 1.24, 0.68, 1.06, 0.88, 0.89);
  cabinShape.lineTo(-1.90, 0.95);
  cabinShape.closePath();

  const cabinGeo = extrudeSideProfile(cabinShape, 1.42, 0.075, 0.06, 5, 22);
  const cabinMesh = configureMesh(new THREE.Mesh(cabinGeo, materials.bodyPaint));
  bodyGroup.add(cabinMesh);
  bodyMeshes.push(cabinMesh);

  // Sculpted C-pillar muscular side cheeks (iconic Golf MK7 thick hockey-stick C-pillar)
  const cPillarShape = new THREE.Shape();
  cPillarShape.moveTo(-1.86, 0.95);
  cPillarShape.bezierCurveTo(-1.74, 1.12, -1.58, 1.29, -1.40, 1.365);
  cPillarShape.lineTo(-1.02, 1.37);
  cPillarShape.bezierCurveTo(-1.14, 1.21, -1.24, 1.06, -1.32, 0.94);
  cPillarShape.closePath();

  const cPillarGeo = extrudeSideProfile(cPillarShape, 1.54, 0.05, 0.04, 4, 18);
  const cPillarMesh = configureMesh(new THREE.Mesh(cPillarGeo, materials.bodyPaint));
  bodyGroup.add(cPillarMesh);
  bodyMeshes.push(cPillarMesh);

  // Dark cabin interior silhouette (visible softly when window tint is light)
  const interiorMesh = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.44, 1.92), materials.darkTrim),
    false,
    true
  );
  interiorMesh.position.set(0, 1.05, -0.28);
  bodyGroup.add(interiorMesh);

  // =========================================================================
  // 3. WINDOWS (Windshield, Rear Glass, Side Windows — tintable glassMeshes)
  // =========================================================================
  // Front windshield
  const windshieldShape = new THREE.Shape();
  windshieldShape.moveTo(-0.62, 0);
  windshieldShape.lineTo(0.62, 0);
  windshieldShape.quadraticCurveTo(0.58, 0.56, 0.53, 0.72);
  windshieldShape.quadraticCurveTo(0, 0.75, -0.53, 0.72);
  windshieldShape.quadraticCurveTo(-0.58, 0.56, -0.62, 0);
  windshieldShape.closePath();

  const windshieldGeo = new THREE.ExtrudeGeometry(windshieldShape, {
    depth: 0.016,
    bevelEnabled: false,
    curveSegments: 14,
  });
  const windshield = configureMesh(new THREE.Mesh(windshieldGeo, materials.glass), false, true);
  windshield.position.set(0, 0.90, 0.875);
  windshield.rotation.x = -0.91;
  bodyGroup.add(windshield);
  glassMeshes.push(windshield);

  // Rear hatch window
  const rearGlassShape = new THREE.Shape();
  rearGlassShape.moveTo(-0.57, 0);
  rearGlassShape.lineTo(0.57, 0);
  rearGlassShape.quadraticCurveTo(0.52, 0.36, 0.47, 0.55);
  rearGlassShape.quadraticCurveTo(0, 0.58, -0.47, 0.55);
  rearGlassShape.quadraticCurveTo(-0.52, 0.36, -0.57, 0);
  rearGlassShape.closePath();

  const rearGlassGeo = new THREE.ExtrudeGeometry(rearGlassShape, {
    depth: 0.016,
    bevelEnabled: false,
    curveSegments: 14,
  });
  const rearGlass = configureMesh(new THREE.Mesh(rearGlassGeo, materials.glass), false, true);
  rearGlass.position.set(0, 0.97, -1.86);
  rearGlass.rotation.x = 0.82;
  bodyGroup.add(rearGlass);
  glassMeshes.push(rearGlass);

  // Side windows (front & rear door glass on both sides)
  for (const side of [-1, 1] as const) {
    // Front door window
    const frontWinShape = new THREE.Shape();
    frontWinShape.moveTo(0.73, 0.93);
    frontWinShape.bezierCurveTo(0.56, 1.10, 0.38, 1.25, 0.22, 1.335);
    frontWinShape.lineTo(-0.10, 1.345);
    frontWinShape.lineTo(-0.10, 0.945);
    frontWinShape.closePath();

    const frontWinGeo = new THREE.ExtrudeGeometry(frontWinShape, {
      depth: 0.018,
      bevelEnabled: false,
      curveSegments: 14,
    });
    frontWinGeo.translate(0, 0, -0.009);
    frontWinGeo.rotateY(-Math.PI / 2);

    const frontWin = configureMesh(new THREE.Mesh(frontWinGeo, materials.glass), false, true);
    frontWin.position.set(side * 0.722, 0, 0);
    bodyGroup.add(frontWin);
    glassMeshes.push(frontWin);

    // Rear door window (tapers cleanly into thick Golf C-pillar)
    const rearWinShape = new THREE.Shape();
    rearWinShape.moveTo(-0.19, 0.945);
    rearWinShape.lineTo(-0.19, 1.345);
    rearWinShape.bezierCurveTo(-0.55, 1.35, -0.84, 1.34, -1.03, 1.31);
    rearWinShape.bezierCurveTo(-1.14, 1.18, -1.21, 1.06, -1.26, 0.96);
    rearWinShape.closePath();

    const rearWinGeo = new THREE.ExtrudeGeometry(rearWinShape, {
      depth: 0.018,
      bevelEnabled: false,
      curveSegments: 14,
    });
    rearWinGeo.translate(0, 0, -0.009);
    rearWinGeo.rotateY(-Math.PI / 2);

    const rearWin = configureMesh(new THREE.Mesh(rearWinGeo, materials.glass), false, true);
    rearWin.position.set(side * 0.722, 0, 0);
    bodyGroup.add(rearWin);
    glassMeshes.push(rearWin);

    // Subtle dark rubber window trim strip along bottom of side glass
    const trimBar = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.018, 2.02), materials.darkTrim),
      false,
      true
    );
    trimBar.position.set(side * 0.735, 0.942, -0.26);
    bodyGroup.add(trimBar);
  }

  // =========================================================================
  // 4. ZONE: bPillar (Gloss/matte pillar between front and rear door glass)
  // =========================================================================
  for (const side of [-1, 1] as const) {
    const bPillarGeo = new THREE.BoxGeometry(0.026, 0.405, 0.105);
    const bPillarMesh = configureMesh(new THREE.Mesh(bPillarGeo, materials.wraps['matte-black']));
    bPillarMesh.position.set(side * 0.725, 1.145, -0.145);
    bodyGroup.add(bPillarMesh);
    registerZone('bPillar', bPillarMesh);
  }

  // =========================================================================
  // 5. ZONE: roof (Sculpted Golf MK7 roof panel + shark-fin antenna)
  // =========================================================================
  const roofTopShape = new THREE.Shape();
  roofTopShape.moveTo(-0.56, 0.24);
  roofTopShape.quadraticCurveTo(0, 0.29, 0.56, 0.24);
  roofTopShape.lineTo(0.54, -1.36);
  roofTopShape.quadraticCurveTo(0, -1.40, -0.54, -1.36);
  roofTopShape.closePath();

  const roofGeo = extrudeTopProfile(roofTopShape, 0.036, 0.012, 0.014, 3, 18);
  const roofMesh = configureMesh(new THREE.Mesh(roofGeo, materials.bodyPaint));
  roofMesh.position.set(0, 1.392, 0);
  bodyGroup.add(roofMesh);
  registerZone('roof', roofMesh);

  // Shark-fin roof antenna
  const finShape = new THREE.Shape();
  finShape.moveTo(0.07, 0);
  finShape.quadraticCurveTo(-0.01, 0.055, -0.07, 0.068);
  finShape.lineTo(-0.085, 0);
  finShape.closePath();
  const finGeo = extrudeSideProfile(finShape, 0.028, 0.005, 0.005, 2, 10);
  const sharkFin = configureMesh(new THREE.Mesh(finGeo, materials.bodyPaint));
  sharkFin.position.set(0, 1.40, -1.14);
  bodyGroup.add(sharkFin);
  registerZone('roof', sharkFin);

  // =========================================================================
  // 6. ZONE: hood (Sculpted hood with prominent V-character creases)
  // =========================================================================
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-0.75, 0.88);
  hoodShape.lineTo(0.75, 0.88);
  hoodShape.bezierCurveTo(0.74, 1.38, 0.69, 1.78, 0.58, 2.02);
  hoodShape.quadraticCurveTo(0, 2.09, -0.58, 2.02);
  hoodShape.bezierCurveTo(-0.69, 1.78, -0.74, 1.38, -0.75, 0.88);
  hoodShape.closePath();

  const hoodGeo = extrudeTopProfile(hoodShape, 0.044, 0.014, 0.016, 4, 20);
  const hoodMesh = configureMesh(new THREE.Mesh(hoodGeo, materials.bodyPaint));
  hoodMesh.rotation.x = 0.135;
  hoodMesh.position.set(0, 1.034, 0);
  bodyGroup.add(hoodMesh);
  registerZone('hood', hoodMesh);

  // Two sculpted GTI hood creases (power lines converging toward the VW grille emblem)
  for (const side of [-1, 1] as const) {
    const creaseGeo = new THREE.BoxGeometry(0.055, 0.018, 1.06);
    const creaseMesh = configureMesh(new THREE.Mesh(creaseGeo, materials.bodyPaint));
    creaseMesh.position.set(side * 0.34, 0.858, 1.44);
    creaseMesh.rotation.x = 0.135;
    creaseMesh.rotation.y = side * -0.14;
    bodyGroup.add(creaseMesh);
    registerZone('hood', creaseMesh);
  }

  // =========================================================================
  // 7. ZONE: frontBumper (Sculpted sporty MK7 GTI front bumper)
  // =========================================================================
  const bumperCenterShape = new THREE.Shape();
  bumperCenterShape.moveTo(-0.84, 0.23);
  bumperCenterShape.lineTo(0.84, 0.23);
  bumperCenterShape.quadraticCurveTo(0.89, 0.44, 0.86, 0.64);
  bumperCenterShape.lineTo(0.56, 0.66);
  bumperCenterShape.lineTo(0.46, 0.54);
  bumperCenterShape.lineTo(-0.46, 0.54);
  bumperCenterShape.lineTo(-0.56, 0.66);
  bumperCenterShape.lineTo(-0.86, 0.64);
  bumperCenterShape.quadraticCurveTo(-0.89, 0.44, -0.84, 0.23);
  bumperCenterShape.closePath();

  const frontBumperGeo = extrudeFrontProfile(bumperCenterShape, 0.16, 0.032, 0.028, 4, 18);
  const frontBumperMesh = configureMesh(new THREE.Mesh(frontBumperGeo, materials.bodyPaint));
  frontBumperMesh.position.set(0, 0, 2.04);
  bodyGroup.add(frontBumperMesh);
  registerZone('frontBumper', frontBumperMesh);

  // Bumper side wrap cheeks curving back to the front wheel arches
  for (const side of [-1, 1] as const) {
    const cheekShape = new THREE.Shape();
    cheekShape.moveTo(1.70, 0.22);
    cheekShape.lineTo(2.05, 0.24);
    cheekShape.quadraticCurveTo(2.11, 0.43, 2.06, 0.62);
    cheekShape.lineTo(1.74, 0.65);
    cheekShape.quadraticCurveTo(1.69, 0.46, 1.70, 0.22);
    cheekShape.closePath();

    const cheekGeo = extrudeSideProfile(cheekShape, 0.10, 0.024, 0.02, 3, 14);
    const cheekMesh = configureMesh(new THREE.Mesh(cheekGeo, materials.bodyPaint));
    cheekMesh.position.set(side * 0.835, 0, 0);
    bodyGroup.add(cheekMesh);
    registerZone('frontBumper', cheekMesh);
  }

  // =========================================================================
  // 8. ZONE: frontMouth (Upper honeycomb grille + wide lower intake + GTI fins)
  // =========================================================================
  // Upper slim MK7 grille connecting the headlights
  const upperGrilleShape = new THREE.Shape();
  upperGrilleShape.moveTo(-0.49, 0.62);
  upperGrilleShape.lineTo(0.49, 0.62);
  upperGrilleShape.lineTo(0.46, 0.725);
  upperGrilleShape.lineTo(-0.46, 0.725);
  upperGrilleShape.closePath();

  const upperGrilleGeo = extrudeFrontProfile(upperGrilleShape, 0.06, 0.01, 0.01, 2, 10);
  const upperGrilleMesh = configureMesh(
    new THREE.Mesh(upperGrilleGeo, materials.wraps['black-piano'])
  );
  upperGrilleMesh.position.set(0, 0, 2.09);
  bodyGroup.add(upperGrilleMesh);
  registerZone('frontMouth', upperGrilleMesh);

  // Signature GTI horizontal accent bar across the upper grille
  const gtiStripe = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.016, 0.024), materials.wraps['red-accent']),
    false,
    true
  );
  gtiStripe.position.set(0, 0.642, 2.118);
  bodyGroup.add(gtiStripe);

  // Wide lower central GTI trapezoidal mouth
  const lowerMouthShape = new THREE.Shape();
  lowerMouthShape.moveTo(-0.56, 0.245);
  lowerMouthShape.lineTo(0.56, 0.245);
  lowerMouthShape.lineTo(0.47, 0.44);
  lowerMouthShape.lineTo(-0.47, 0.44);
  lowerMouthShape.closePath();

  const lowerMouthGeo = extrudeFrontProfile(lowerMouthShape, 0.07, 0.012, 0.012, 3, 12);
  const lowerMouthMesh = configureMesh(
    new THREE.Mesh(lowerMouthGeo, materials.wraps['black-piano'])
  );
  lowerMouthMesh.position.set(0, 0, 2.095);
  bodyGroup.add(lowerMouthMesh);
  registerZone('frontMouth', lowerMouthMesh);

  // Horizontal honeycomb/slat bars inside the lower mouth for depth
  for (const yBar of [0.295, 0.345, 0.395]) {
    const slat = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.012, 0.028), materials.darkTrim),
      false,
      true
    );
    slat.position.set(0, yBar, 2.126);
    bodyGroup.add(slat);
  }

  // Iconic Golf MK7 GTI side fog-light intakes with 3 horizontal strakes each
  for (const side of [-1, 1] as const) {
    const intakeShape = new THREE.Shape();
    intakeShape.moveTo(-0.14, 0.265);
    intakeShape.lineTo(0.12, 0.265);
    intakeShape.lineTo(0.15, 0.475);
    intakeShape.lineTo(-0.11, 0.455);
    intakeShape.closePath();

    const intakeGeo = extrudeFrontProfile(intakeShape, 0.06, 0.01, 0.01, 2, 10);
    const intakeMesh = configureMesh(new THREE.Mesh(intakeGeo, materials.wraps['black-piano']));
    intakeMesh.position.set(side * 0.675, 0, 2.075);
    intakeMesh.rotation.y = side * 0.16;
    bodyGroup.add(intakeMesh);
    registerZone('frontMouth', intakeMesh);

    // 3 classic GTI horizontal claw strakes per side intake
    for (let i = 0; i < 3; i++) {
      const strake = configureMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.014, 0.032), materials.wraps['black-piano']),
        false,
        true
      );
      strake.position.set(side * 0.68, 0.31 + i * 0.055, 2.10);
      strake.rotation.y = side * 0.16;
      bodyGroup.add(strake);
      registerZone('frontMouth', strake);
    }
  }

  // =========================================================================
  // 9. ZONE: frontLip (Sporty front splitter with side winglets)
  // =========================================================================
  const lipShape = new THREE.Shape();
  lipShape.moveTo(-0.88, 1.84);
  lipShape.lineTo(0.88, 1.84);
  lipShape.quadraticCurveTo(0.90, 2.04, 0.78, 2.13);
  lipShape.quadraticCurveTo(0, 2.19, -0.78, 2.13);
  lipShape.quadraticCurveTo(-0.90, 2.04, -0.88, 1.84);
  lipShape.closePath();

  const lipGeo = extrudeTopProfile(lipShape, 0.042, 0.01, 0.01, 3, 18);
  const lipMesh = configureMesh(new THREE.Mesh(lipGeo, materials.wraps['black-piano']));
  lipMesh.position.set(0, 0.185, 0);
  bodyGroup.add(lipMesh);
  registerZone('frontLip', lipMesh);

  // Subtle splitter vertical winglets at the corners
  for (const side of [-1, 1] as const) {
    const winglet = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.068, 0.16), materials.wraps['black-piano'])
    );
    winglet.position.set(side * 0.875, 0.21, 1.97);
    bodyGroup.add(winglet);
    registerZone('frontLip', winglet);
  }

  // =========================================================================
  // 10. ZONE: sideSkirts (Sporty GTI rocker side skirts)
  // =========================================================================
  for (const side of [-1, 1] as const) {
    const skirtShape = new THREE.Shape();
    skirtShape.moveTo(-0.88, 0.17);
    skirtShape.lineTo(0.88, 0.17);
    skirtShape.lineTo(0.84, 0.245);
    skirtShape.lineTo(-0.82, 0.245);
    skirtShape.closePath();

    const skirtGeo = extrudeSideProfile(skirtShape, 0.09, 0.014, 0.014, 3, 12);
    const skirtMesh = configureMesh(new THREE.Mesh(skirtGeo, materials.bodyPaint));
    skirtMesh.position.set(side * 0.87, 0, 0.01);
    bodyGroup.add(skirtMesh);
    registerZone('sideSkirts', skirtMesh);
  }

  // =========================================================================
  // 11. ZONE: mirrors (Aerodynamic sporty side mirrors)
  // =========================================================================
  for (const side of [-1, 1] as const) {
    // Mirror stalk (dark trim)
    const stalk = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.032, 0.065), materials.darkTrim)
    );
    stalk.position.set(side * 0.81, 0.94, 0.56);
    stalk.rotation.z = side * 0.28;
    bodyGroup.add(stalk);

    // Sculpted aerodynamic mirror cap (zone: mirrors)
    const capShape = new THREE.Shape();
    capShape.moveTo(-0.08, -0.04);
    capShape.quadraticCurveTo(-0.09, 0.055, 0.02, 0.06);
    capShape.quadraticCurveTo(0.11, 0.055, 0.10, -0.025);
    capShape.quadraticCurveTo(0.01, -0.055, -0.08, -0.04);
    capShape.closePath();

    const capGeo = extrudeFrontProfile(capShape, 0.125, 0.022, 0.02, 3, 14);
    const capMesh = configureMesh(new THREE.Mesh(capGeo, materials.bodyPaint));
    capMesh.position.set(side * 0.905, 0.975, 0.545);
    capMesh.rotation.y = side * -0.18;
    bodyGroup.add(capMesh);
    registerZone('mirrors', capMesh);

    // Mirror reflective glass face (facing rear)
    const mirrorGlass = configureMesh(
      new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.075), materials.glass),
      false,
      false
    );
    mirrorGlass.position.set(side * 0.908, 0.975, 0.48);
    mirrorGlass.rotation.y = Math.PI + side * -0.18;
    bodyGroup.add(mirrorGlass);
  }

  // =========================================================================
  // 12. ZONE: rearLower (Wide GTI diffuser with fins + DUAL EXHAUST TIPS!)
  // =========================================================================
  const diffuserShape = new THREE.Shape();
  diffuserShape.moveTo(-0.83, 0.19);
  diffuserShape.lineTo(0.83, 0.19);
  diffuserShape.quadraticCurveTo(0.86, 0.30, 0.80, 0.385);
  diffuserShape.lineTo(-0.80, 0.385);
  diffuserShape.quadraticCurveTo(-0.86, 0.30, -0.83, 0.19);
  diffuserShape.closePath();

  const diffuserGeo = extrudeFrontProfile(diffuserShape, 0.12, 0.022, 0.02, 3, 14);
  const diffuserMesh = configureMesh(
    new THREE.Mesh(diffuserGeo, materials.wraps['black-piano'])
  );
  diffuserMesh.position.set(0, 0, -2.04);
  bodyGroup.add(diffuserMesh);
  registerZone('rearLower', diffuserMesh);

  // 4 aerodynamic vertical diffuser fins (strakes)
  for (const fx of [-0.30, -0.10, 0.10, 0.30]) {
    const fin = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.145, 0.085), materials.wraps['black-piano'])
    );
    fin.position.set(fx, 0.255, -2.085);
    bodyGroup.add(fin);
    registerZone('rearLower', fin);
  }

  // Dual GTI chrome exhaust tips — one on each side!
  for (const side of [-1, 1] as const) {
    const exhaustGroup = new THREE.Group();
    exhaustGroup.position.set(side * 0.56, 0.245, -2.09);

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

  // Rear bumper slim red reflectors on left and right
  for (const side of [-1, 1] as const) {
    const reflector = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.02), materials.taillightLens),
      false,
      false
    );
    reflector.position.set(side * 0.67, 0.43, -2.07);
    reflector.rotation.y = side * -0.12;
    bodyGroup.add(reflector);
  }

  // =========================================================================
  // 13. ZONE: spoiler (Sporty roof-edge GTI / Clubsport rear spoiler)
  // =========================================================================
  const spoilerShape = new THREE.Shape();
  spoilerShape.moveTo(-0.66, -1.36);
  spoilerShape.lineTo(0.66, -1.36);
  spoilerShape.quadraticCurveTo(0.68, -1.52, 0.62, -1.66);
  spoilerShape.quadraticCurveTo(0, -1.70, -0.62, -1.66);
  spoilerShape.quadraticCurveTo(-0.68, -1.52, -0.66, -1.36);
  spoilerShape.closePath();

  const spoilerGeo = extrudeTopProfile(spoilerShape, 0.048, 0.012, 0.012, 3, 16);
  const spoilerMesh = configureMesh(new THREE.Mesh(spoilerGeo, materials.bodyPaint));
  spoilerMesh.rotation.x = 0.06;
  spoilerMesh.position.set(0, 1.30, 0);
  bodyGroup.add(spoilerMesh);
  registerZone('spoiler', spoilerMesh);

  // Side vertical endplates framing the rear window (classic Golf GTI detail)
  for (const side of [-1, 1] as const) {
    const endplateShape = new THREE.Shape();
    endplateShape.moveTo(-1.44, 1.37);
    endplateShape.lineTo(-1.66, 1.38);
    endplateShape.lineTo(-1.82, 1.06);
    endplateShape.lineTo(-1.74, 1.04);
    endplateShape.closePath();

    const endplateGeo = extrudeSideProfile(endplateShape, 0.032, 0.006, 0.006, 2, 10);
    const endplate = configureMesh(new THREE.Mesh(endplateGeo, materials.bodyPaint));
    endplate.position.set(side * 0.625, 0, 0);
    bodyGroup.add(endplate);
    registerZone('spoiler', endplate);
  }

  // Third LED brake light integrated under the spoiler
  const thirdBrake = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.016, 0.022), materials.taillightLens),
    false,
    false
  );
  thirdBrake.position.set(0, 1.362, -1.655);
  bodyGroup.add(thirdBrake);
  taillightMeshes.push(thirdBrake);

  // =========================================================================
  // 14. AGGRESSIVE LED HEADLIGHTS WITH DOUBLE-U SIGNATURE
  // =========================================================================
  for (const side of [-1, 1] as const) {
    const hlGroup = new THREE.Group();
    hlGroup.position.set(side * 0.65, 0.675, 2.045);
    hlGroup.rotation.y = side * 0.24;

    // Angled housing shape
    const housingShape = new THREE.Shape();
    housingShape.moveTo(-0.21 * side, -0.045);
    housingShape.lineTo(0.20 * side, -0.028);
    housingShape.lineTo(0.22 * side, 0.065);
    housingShape.lineTo(-0.18 * side, 0.045);
    housingShape.closePath();

    const housingGeo = extrudeFrontProfile(housingShape, 0.095, 0.01, 0.01, 2, 10);
    const housingMesh = configureMesh(new THREE.Mesh(housingGeo, materials.headlightHousing));
    hlGroup.add(housingMesh);
    headlightHousingMeshes.push(housingMesh);

    // Dual projector lenses (bi-xenon / LED)
    for (const px of [-0.075, 0.082]) {
      const projector = configureMesh(
        new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.03, 18), materials.headlightBeam),
        false,
        false
      );
      projector.rotation.x = Math.PI / 2;
      projector.position.set(px * side, 0.008, 0.036);
      hlGroup.add(projector);
      headlightBeamMeshes.push(projector);
    }

    // Iconic Golf MK7 GTI Double-U LED DRLs
    const uMeshes = createUDrls(materials, side);
    for (const uMesh of uMeshes) {
      uMesh.position.z = 0.034;
      hlGroup.add(uMesh);
      headlightBeamMeshes.push(uMesh);
    }

    // Fine red GTI continuation line inside the headlight housing
    const innerRed = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.01, 0.012), materials.wraps['red-accent']),
      false,
      false
    );
    innerRed.position.set(0, -0.032, 0.046);
    hlGroup.add(innerRed);

    // Clear angled outer lens cover
    const lensGeo = extrudeFrontProfile(housingShape, 0.02, 0.005, 0.005, 2, 10);
    const lensMesh = configureMesh(new THREE.Mesh(lensGeo, materials.headlightLens), false, false);
    lensMesh.position.z = 0.056;
    hlGroup.add(lensMesh);
    headlightLensMeshes.push(lensMesh);

    bodyGroup.add(hlGroup);
  }

  // =========================================================================
  // 15. SHARP HORIZONTAL MK7 LED TAILLIGHTS
  // =========================================================================
  for (const side of [-1, 1] as const) {
    const tlGroup = new THREE.Group();
    tlGroup.position.set(side * 0.61, 0.81, -2.04);
    tlGroup.rotation.y = side * -0.14;

    const tlShape = new THREE.Shape();
    tlShape.moveTo(-0.26 * side, -0.052);
    tlShape.lineTo(0.24 * side, -0.032);
    tlShape.lineTo(0.21 * side, 0.068);
    tlShape.lineTo(-0.24 * side, 0.055);
    tlShape.closePath();

    const tlGeo = extrudeFrontProfile(tlShape, 0.055, 0.01, 0.01, 2, 10);
    const tlMesh = configureMesh(new THREE.Mesh(tlGeo, materials.taillightLens));
    tlGroup.add(tlMesh);
    taillightMeshes.push(tlMesh);

    // Crisp horizontal white reverse/turn strip inside the MK7 taillight
    const reverseStrip = configureMesh(
      new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.016, 0.014), materials.headlightLens),
      false,
      false
    );
    reverseStrip.position.set(-0.04 * side, -0.022, -0.028);
    tlGroup.add(reverseStrip);

    bodyGroup.add(tlGroup);
  }

  // =========================================================================
  // 16. FRONT & REAR VW CIRCULAR EMBLEMS
  // =========================================================================
  const frontBadge = createVwBadge(materials, 0.062);
  frontBadge.position.set(0, 0.675, 2.126);
  bodyGroup.add(frontBadge);

  const rearBadge = createVwBadge(materials, 0.056);
  rearBadge.position.set(0, 0.835, -2.055);
  rearBadge.rotation.y = Math.PI;
  rearBadge.rotation.x = 0.08;
  bodyGroup.add(rearBadge);

  // =========================================================================
  // 17. MERCOSUL LICENSE PLATES (Front & Rear)
  // =========================================================================
  // Front plate
  const frontPlateBacking = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.415, 0.138, 0.016), materials.darkTrim)
  );
  frontPlateBacking.position.set(0, 0.455, 2.122);
  bodyGroup.add(frontPlateBacking);

  const frontPlate = configureMesh(
    new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.128), materials.plateMat),
    false,
    true
  );
  frontPlate.position.set(0, 0.455, 2.132);
  bodyGroup.add(frontPlate);
  plateMeshes.push(frontPlate);

  // Rear plate
  const rearPlateBacking = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.415, 0.138, 0.016), materials.darkTrim)
  );
  rearPlateBacking.position.set(0, 0.50, -2.075);
  bodyGroup.add(rearPlateBacking);

  const rearPlate = configureMesh(
    new THREE.Mesh(new THREE.PlaneGeometry(0.40, 0.128), materials.plateMat),
    false,
    true
  );
  rearPlate.position.set(0, 0.50, -2.085);
  rearPlate.rotation.y = Math.PI;
  bodyGroup.add(rearPlate);
  plateMeshes.push(rearPlate);

  // =========================================================================
  // 18. DOOR HANDLES & REAR WIPER DETAIL
  // =========================================================================
  for (const side of [-1, 1] as const) {
    for (const hz of [0.05, -0.78]) {
      const handle = configureMesh(
        new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.03, 0.155), materials.bodyPaint)
      );
      handle.position.set(side * 0.885, 0.82, hz);
      bodyGroup.add(handle);
      bodyMeshes.push(handle);
    }
  }

  // Subtle rear wiper on hatch glass
  const wiperArm = configureMesh(
    new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.014, 0.016), materials.darkTrim),
    false,
    true
  );
  wiperArm.position.set(0.11, 0.995, -1.87);
  wiperArm.rotation.z = 0.06;
  bodyGroup.add(wiperArm);

  // =========================================================================
  // 19. 4 WHEEL ANCHOR NODES DIRECTLY IN ROOT (Outside bodyGroup)
  // =========================================================================
  const wheelCoords: Array<{ name: string; pos: [number, number, number] }> = [
    { name: 'wheel-fl', pos: [0.81, WHEEL_RADIUS, frontAxleZ] },
    { name: 'wheel-fr', pos: [-0.81, WHEEL_RADIUS, frontAxleZ] },
    { name: 'wheel-rl', pos: [0.81, WHEEL_RADIUS, rearAxleZ] },
    { name: 'wheel-rr', pos: [-0.81, WHEEL_RADIUS, rearAxleZ] },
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
