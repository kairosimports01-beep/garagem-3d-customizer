import * as THREE from 'three';
import type { BuiltCarModel, WrapZone } from '../../types/car';
import { createEmptyZoneMap, type CarMaterialLibrary } from '../materials';

const WHEEL_RADIUS = 0.30;
const WHEEL_WIDTH = 0.21;
const FRONT_AXLE_Z = 1.23;
const REAR_AXLE_Z = -1.23;
const TRACK_HALF_X = 0.76;

function enableShadows(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Extrudes a 2D shape authored in (Z, Y) coordinates along X and centers it at X = 0.
 * Shape X -> World +Z (front), Shape Y -> World +Y (up), Depth -> World X (width).
 */
function extrudeSideProfile(
  shape: THREE.Shape,
  width: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments = 6,
  curveSegments = 24
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  geo.translate(0, 0, -width / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Extrudes a 2D plan-view shape authored in (X, Z) coordinates along Y.
 * Shape X -> World +X, Shape Y -> World +Z (front), Depth -> World +Y (up).
 */
function extrudePlanProfile(
  shape: THREE.Shape,
  height: number,
  bevelThickness: number,
  bevelSize: number,
  bevelSegments = 4,
  curveSegments = 24
): THREE.ExtrudeGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments,
    curveSegments,
  });
  // Rotate +PI/2 around X: maps shape (x, y) -> (x, +z) and extrusion depth z -> -y;
  // translating by +height places the extrusion cleanly in y in [0, height].
  geo.rotateX(Math.PI / 2);
  geo.translate(0, height, 0);
  geo.computeVertexNormals();
  return geo;
}

function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return shape;
}

function createTrapezoidShape(
  topWidth: number,
  bottomWidth: number,
  height: number,
  radius: number
): THREE.Shape {
  const htw = topWidth / 2;
  const hbw = bottomWidth / 2;
  const hh = height / 2;
  const r = Math.min(radius, hbw * 0.4, hh * 0.4);

  const shape = new THREE.Shape();
  shape.moveTo(-hbw + r, -hh);
  shape.lineTo(hbw - r, -hh);
  shape.quadraticCurveTo(hbw, -hh, hbw + (htw - hbw) * 0.08, -hh + r);
  shape.lineTo(htw - (htw - hbw) * 0.08, hh - r);
  shape.quadraticCurveTo(htw, hh, htw - r, hh);
  shape.lineTo(-htw + r, hh);
  shape.quadraticCurveTo(-htw, hh, -htw + (htw - hbw) * 0.08, hh - r);
  shape.lineTo(-hbw - (htw - hbw) * 0.08, -hh + r);
  shape.quadraticCurveTo(-hbw, -hh, -hbw + r, -hh);
  return shape;
}

function createVWEmblem(
  radius: number,
  chromeMat: THREE.Material,
  darkMat: THREE.Material
): THREE.Group {
  const group = new THREE.Group();

  // Dark backing disc
  const backing = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.96, radius * 0.96, 0.014, 28), darkMat)
  );
  backing.rotation.x = Math.PI / 2;
  group.add(backing);

  // Outer chrome ring
  const ring = enableShadows(
    new THREE.Mesh(new THREE.TorusGeometry(radius * 0.92, radius * 0.11, 12, 32), chromeMat)
  );
  ring.position.z = 0.007;
  group.add(ring);

  // Stylized V and W chrome strokes
  const barThickness = radius * 0.13;
  const barDepth = 0.012;

  const makeBar = (length: number, x: number, y: number, rotZ: number): THREE.Mesh => {
    const bar = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(barThickness, length, barDepth), chromeMat)
    );
    bar.position.set(x, y, 0.008);
    bar.rotation.z = rotZ;
    return bar;
  };

  // Upper V
  group.add(makeBar(radius * 0.82, -radius * 0.19, radius * 0.24, 0.42));
  group.add(makeBar(radius * 0.82, radius * 0.19, radius * 0.24, -0.42));

  // Lower W outer legs
  group.add(makeBar(radius * 1.12, -radius * 0.46, -radius * 0.12, 0.36));
  group.add(makeBar(radius * 1.12, radius * 0.46, -radius * 0.12, -0.36));

  // Lower W center peak
  group.add(makeBar(radius * 0.72, -radius * 0.17, -radius * 0.26, -0.42));
  group.add(makeBar(radius * 0.72, radius * 0.17, -radius * 0.26, 0.42));

  return group;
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
  // 1. MAIN LOWER BODY (Sculpted Side Profile with Wheel Arch Cutouts)
  // =========================================================================
  const archR = 0.365;
  const archCenterY = WHEEL_RADIUS;
  const lowerShape = new THREE.Shape();

  // Start behind rear bumper bottom
  lowerShape.moveTo(-1.82, 0.26);
  // Rear wheel arch cutout (around z = -1.23)
  lowerShape.lineTo(REAR_AXLE_Z - archR, 0.23);
  lowerShape.absarc(REAR_AXLE_Z, archCenterY, archR, Math.PI + 0.18, -0.18, true);
  // Rocker sill between axles
  lowerShape.lineTo(FRONT_AXLE_Z - archR, 0.22);
  // Front wheel arch cutout (around z = +1.23)
  lowerShape.absarc(FRONT_AXLE_Z, archCenterY, archR, Math.PI + 0.18, -0.18, true);
  // Front lower overhang
  lowerShape.lineTo(1.78, 0.24);
  // Rounded Gol G5 nose profile
  lowerShape.quadraticCurveTo(1.89, 0.32, 1.88, 0.48);
  lowerShape.quadraticCurveTo(1.86, 0.63, 1.74, 0.69);
  // Sloping short hood line up to windshield base
  lowerShape.bezierCurveTo(1.48, 0.77, 1.15, 0.84, 0.86, 0.87);
  // Characteristic Gol G5 gently rising beltline towards rear
  lowerShape.bezierCurveTo(0.20, 0.88, -0.75, 0.90, -1.72, 0.92);
  // Rear tailgate lower transition
  lowerShape.bezierCurveTo(-1.84, 0.89, -1.89, 0.70, -1.89, 0.48);
  lowerShape.quadraticCurveTo(-1.89, 0.31, -1.82, 0.26);

  const lowerBodyGeo = extrudeSideProfile(lowerShape, 1.52, 0.06, 0.05, 6, 24);
  const lowerBodyMesh = registerBody(new THREE.Mesh(lowerBodyGeo, materials.bodyPaint));
  lowerBodyMesh.name = 'gol-lower-body';
  bodyGroup.add(lowerBodyMesh);

  // =========================================================================
  // 2. UPPER CABIN / GREENHOUSE (Tapered Width for Realistic Tumblehome)
  // =========================================================================
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.74, 0.86);
  cabinShape.lineTo(0.90, 0.85);
  // Steeply raked modern windshield (A-pillar)
  cabinShape.bezierCurveTo(0.68, 1.07, 0.48, 1.28, 0.26, 1.385);
  // Smoothly arched Gol G5 roofline
  cabinShape.bezierCurveTo(-0.18, 1.445, -0.82, 1.44, -1.26, 1.38);
  // Upright hatchback C-pillar & tailgate contour
  cabinShape.bezierCurveTo(-1.46, 1.32, -1.66, 1.08, -1.74, 0.86);

  const cabinGeo = extrudeSideProfile(cabinShape, 1.24, 0.07, 0.05, 6, 24);
  const cabinMesh = registerBody(new THREE.Mesh(cabinGeo, materials.bodyPaint));
  cabinMesh.name = 'gol-upper-cabin';
  bodyGroup.add(cabinMesh);

  // Smooth shoulder blend strips connecting lower body to cabin base
  const shoulderShape = new THREE.Shape();
  shoulderShape.moveTo(-1.72, 0.84);
  shoulderShape.lineTo(0.88, 0.82);
  shoulderShape.quadraticCurveTo(0.84, 0.90, 0.74, 0.91);
  shoulderShape.lineTo(-1.66, 0.93);
  shoulderShape.closePath();

  const shoulderGeo = extrudeSideProfile(shoulderShape, 1.40, 0.04, 0.03, 4, 16);
  const shoulderMesh = registerBody(new THREE.Mesh(shoulderGeo, materials.bodyPaint));
  shoulderMesh.name = 'gol-shoulder-blend';
  bodyGroup.add(shoulderMesh);

  // =========================================================================
  // 3. UNDERBODY FLOOR & WHEEL WELL LINERS
  // =========================================================================
  const underbodyGeo = new THREE.BoxGeometry(1.36, 0.06, 3.42);
  const underbodyMesh = enableShadows(new THREE.Mesh(underbodyGeo, materials.darkTrim));
  underbodyMesh.position.set(0, 0.22, 0);
  bodyGroup.add(underbodyMesh);

  const wheelWellCoords: Array<[number, number]> = [
    [0.64, FRONT_AXLE_Z],
    [-0.64, FRONT_AXLE_Z],
    [0.64, REAR_AXLE_Z],
    [-0.64, REAR_AXLE_Z],
  ];
  const wellGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 24, 1, true, 0, Math.PI);
  wellGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of wheelWellCoords) {
    const well = enableShadows(new THREE.Mesh(wellGeo, materials.darkTrim));
    well.position.set(wx, WHEEL_RADIUS, wz);
    bodyGroup.add(well);
  }

  // Sculpted Fender Arch Flares (aligned to the 4 wheels)
  const flareShape = new THREE.Shape();
  flareShape.absarc(0, 0, 0.39, -0.14, Math.PI + 0.14, false);
  flareShape.absarc(0, 0, 0.355, Math.PI + 0.14, -0.14, true);
  flareShape.closePath();

  const flareGeo = new THREE.ExtrudeGeometry(flareShape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 24,
  });
  flareGeo.translate(0, 0, -0.0225);
  flareGeo.rotateY(Math.PI / 2);
  flareGeo.computeVertexNormals();

  const flarePositions: Array<[number, number]> = [
    [0.805, FRONT_AXLE_Z],
    [-0.805, FRONT_AXLE_Z],
    [0.805, REAR_AXLE_Z],
    [-0.805, REAR_AXLE_Z],
  ];
  for (const [fx, fz] of flarePositions) {
    const flare = registerBody(new THREE.Mesh(flareGeo, materials.bodyPaint));
    flare.position.set(fx, WHEEL_RADIUS, fz);
    bodyGroup.add(flare);
  }

  // =========================================================================
  // 4. HOOD (Zone: 'hood') - Sloped panel with soft Gol G5 character creases
  // =========================================================================
  const hoodProfile = new THREE.Shape();
  hoodProfile.moveTo(0.86, 0.89);
  hoodProfile.bezierCurveTo(1.16, 0.86, 1.50, 0.79, 1.79, 0.70);
  hoodProfile.quadraticCurveTo(1.83, 0.68, 1.79, 0.66);
  hoodProfile.bezierCurveTo(1.48, 0.74, 1.15, 0.81, 0.86, 0.85);
  hoodProfile.closePath();

  const hoodGeo = extrudeSideProfile(hoodProfile, 1.24, 0.04, 0.025, 5, 20);
  const hoodMesh = registerZone('hood', new THREE.Mesh(hoodGeo, materials.bodyPaint));
  hoodMesh.name = 'zone-hood';
  bodyGroup.add(hoodMesh);

  // Subtle hood power creases (left & right converging lines)
  const creaseGeo = new THREE.CapsuleGeometry(0.012, 0.82, 4, 8);
  creaseGeo.rotateX(Math.PI / 2 - 0.21);
  for (const side of [-1, 1]) {
    const crease = registerZone('hood', new THREE.Mesh(creaseGeo, materials.bodyPaint));
    crease.position.set(side * 0.36, 0.81, 1.32);
    crease.rotation.y = -side * 0.11;
    crease.scale.set(1.6, 0.45, 1);
    bodyGroup.add(crease);
  }

  // =========================================================================
  // 5. FRONT BUMPER (Zone: 'frontBumper') - Rounded wrap-around plan profile
  // =========================================================================
  const frontBumperPlan = new THREE.Shape();
  frontBumperPlan.moveTo(-0.80, 1.58);
  frontBumperPlan.lineTo(-0.80, 1.74);
  frontBumperPlan.bezierCurveTo(-0.79, 1.88, -0.52, 1.94, 0.0, 1.955);
  frontBumperPlan.bezierCurveTo(0.52, 1.94, 0.79, 1.88, 0.80, 1.74);
  frontBumperPlan.lineTo(0.80, 1.58);
  frontBumperPlan.lineTo(0.66, 1.58);
  frontBumperPlan.lineTo(0.66, 1.74);
  frontBumperPlan.bezierCurveTo(0.54, 1.82, -0.54, 1.82, -0.66, 1.74);
  frontBumperPlan.lineTo(-0.66, 1.58);
  frontBumperPlan.closePath();

  const frontBumperGeo = extrudePlanProfile(frontBumperPlan, 0.34, 0.032, 0.028, 5, 24);
  const frontBumperMesh = registerZone(
    'frontBumper',
    new THREE.Mesh(frontBumperGeo, materials.bodyPaint)
  );
  frontBumperMesh.position.y = 0.245;
  frontBumperMesh.name = 'zone-frontBumper';
  bodyGroup.add(frontBumperMesh);

  // =========================================================================
  // 6. FRONT MOUTH / "BOCÃO" DO GOL G5 (Zone: 'frontMouth') + GRILLES + VW EMBLEM
  // =========================================================================
  // Iconic Gol G5 trapezoidal center fascia connecting upper grille to lower intake
  const mouthShape = createTrapezoidShape(0.80, 0.66, 0.32, 0.03);
  const mouthGeo = new THREE.ExtrudeGeometry(mouthShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 4,
    curveSegments: 16,
  });
  const mouthMesh = registerZone('frontMouth', new THREE.Mesh(mouthGeo, materials.bodyPaint));
  mouthMesh.position.set(0, 0.425, 1.955);
  mouthMesh.name = 'zone-frontMouth';
  bodyGroup.add(mouthMesh);

  // Upper horizontal black grille (between headlights)
  const upperGrilleShape = createTrapezoidShape(0.84, 0.78, 0.115, 0.022);
  const upperGrilleGeo = new THREE.ExtrudeGeometry(upperGrilleShape, {
    depth: 0.03,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  const upperGrille = enableShadows(new THREE.Mesh(upperGrilleGeo, materials.darkTrim));
  upperGrille.position.set(0, 0.625, 1.945);
  bodyGroup.add(upperGrille);

  // Horizontal slats inside upper grille
  for (const sy of [0.60, 0.648]) {
    const slat = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.012, 0.018), materials.darkTrim)
    );
    slat.position.set(0, sy, 1.984);
    bodyGroup.add(slat);
  }
  // Subtle chrome accent strip on bottom edge of upper grille
  const grilleAccent = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.009, 0.014), materials.chrome)
  );
  grilleAccent.position.set(0, 0.576, 1.986);
  bodyGroup.add(grilleAccent);

  // Lower trapezoidal air intake inside the front mouth
  const lowerIntakeShape = createTrapezoidShape(0.68, 0.60, 0.125, 0.02);
  const lowerIntakeGeo = new THREE.ExtrudeGeometry(lowerIntakeShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  const lowerIntake = enableShadows(new THREE.Mesh(lowerIntakeGeo, materials.darkTrim));
  lowerIntake.position.set(0, 0.32, 1.986);
  bodyGroup.add(lowerIntake);

  for (const ly of [0.295, 0.325, 0.355]) {
    const bar = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.009, 0.014), materials.darkTrim)
    );
    bar.position.set(0, ly, 2.008);
    bodyGroup.add(bar);
  }

  // Front VW circular chrome emblem
  const frontEmblem = createVWEmblem(0.068, materials.chrome, materials.darkTrim);
  frontEmblem.position.set(0, 0.635, 1.992);
  frontEmblem.rotation.x = -0.14;
  bodyGroup.add(frontEmblem);

  // =========================================================================
  // 7. FRONT LIP (Zone: 'frontLip') - Sporty lower chin spoiler
  // =========================================================================
  const lipPlan = new THREE.Shape();
  lipPlan.moveTo(-0.80, 1.60);
  lipPlan.lineTo(-0.80, 1.76);
  lipPlan.bezierCurveTo(-0.79, 1.91, -0.50, 1.975, 0.0, 1.99);
  lipPlan.bezierCurveTo(0.50, 1.975, 0.79, 1.91, 0.80, 1.76);
  lipPlan.lineTo(0.80, 1.60);
  lipPlan.lineTo(0.68, 1.60);
  lipPlan.lineTo(0.68, 1.75);
  lipPlan.bezierCurveTo(0.54, 1.85, -0.54, 1.85, -0.68, 1.75);
  lipPlan.lineTo(-0.68, 1.60);
  lipPlan.closePath();

  const frontLipGeo = extrudePlanProfile(lipPlan, 0.052, 0.012, 0.012, 3, 24);
  const frontLipMesh = registerZone('frontLip', new THREE.Mesh(frontLipGeo, materials.bodyPaint));
  frontLipMesh.position.y = 0.19;
  frontLipMesh.name = 'zone-frontLip';
  bodyGroup.add(frontLipMesh);

  // =========================================================================
  // 8. FOG LIGHT NICHES & LENSES (Milhas do Gol G5)
  // =========================================================================
  const fogNicheShape = createTrapezoidShape(0.24, 0.20, 0.115, 0.024);
  const fogNicheGeo = new THREE.ExtrudeGeometry(fogNicheShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
  });

  for (const side of [-1, 1]) {
    const fogGroup = new THREE.Group();
    fogGroup.position.set(side * 0.565, 0.34, 1.882);
    fogGroup.rotation.y = side * 0.24;

    const niche = enableShadows(new THREE.Mesh(fogNicheGeo, materials.darkTrim));
    fogGroup.add(niche);

    // Chrome fog light bezel ring
    const bezel = enableShadows(
      new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 10, 20), materials.chrome)
    );
    bezel.position.set(side * 0.015, 0, 0.032);
    fogGroup.add(bezel);

    // Fog light reflector/beam
    const fogBeam = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.012, 18), materials.headlightBeam)
    );
    fogBeam.rotation.x = Math.PI / 2;
    fogBeam.position.set(side * 0.015, 0, 0.028);
    headlightBeamMeshes.push(fogBeam);
    fogGroup.add(fogBeam);

    // Fog crystal lens
    const fogLens = enableShadows(
      new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), materials.headlightLens)
    );
    fogLens.rotation.x = Math.PI / 2;
    fogLens.scale.set(1, 0.45, 1);
    fogLens.position.set(side * 0.015, 0, 0.032);
    headlightLensMeshes.push(fogLens);
    fogGroup.add(fogLens);

    bodyGroup.add(fogGroup);
  }

  // =========================================================================
  // 9. HEADLIGHTS (Gol G5 Horizontal Rounded Headlights with Dual Reflectors)
  // =========================================================================
  const hlShape = new THREE.Shape();
  hlShape.moveTo(-0.19, -0.055);
  hlShape.lineTo(0.15, -0.068);
  hlShape.quadraticCurveTo(0.21, -0.065, 0.21, 0.0);
  hlShape.quadraticCurveTo(0.20, 0.068, 0.13, 0.072);
  hlShape.lineTo(-0.16, 0.062);
  hlShape.quadraticCurveTo(-0.21, 0.052, -0.21, -0.01);
  hlShape.quadraticCurveTo(-0.21, -0.052, -0.19, -0.055);

  const hlHousingGeo = new THREE.ExtrudeGeometry(hlShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 16,
  });

  const hlLensGeo = new THREE.ExtrudeGeometry(hlShape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 4,
    curveSegments: 16,
  });

  for (const side of [-1, 1]) {
    const hlGroup = new THREE.Group();
    hlGroup.position.set(side * 0.57, 0.645, 1.81);
    hlGroup.rotation.y = side * 0.28;
    hlGroup.rotation.x = -0.12;
    if (side === -1) {
      hlGroup.scale.x = -1;
    }

    // Internal mask / housing (responds to headlightSmoke)
    const housing = enableShadows(new THREE.Mesh(hlHousingGeo, materials.headlightHousing));
    headlightHousingMeshes.push(housing);
    hlGroup.add(housing);

    // Dual circular reflectors (low beam + high beam, classic Gol G5 double-parabola)
    for (const [rx, rr] of [
      [-0.065, 0.044],
      [0.068, 0.036],
    ] as const) {
      const bulb = enableShadows(
        new THREE.Mesh(new THREE.CylinderGeometry(rr, rr * 0.72, 0.02, 20), materials.headlightBeam)
      );
      bulb.rotation.x = Math.PI / 2;
      bulb.position.set(rx, 0.004, 0.056);
      headlightBeamMeshes.push(bulb);
      hlGroup.add(bulb);
    }

    // Subtle DRL / parking light strip along bottom of headlight
    const drl = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.012, 0.012), materials.headlightBeam)
    );
    drl.position.set(-0.01, -0.045, 0.062);
    headlightBeamMeshes.push(drl);
    hlGroup.add(drl);

    // Outer crystal lens
    const lens = enableShadows(new THREE.Mesh(hlLensGeo, materials.headlightLens));
    lens.position.z = 0.058;
    headlightLensMeshes.push(lens);
    hlGroup.add(lens);

    bodyGroup.add(hlGroup);
  }

  // =========================================================================
  // 10. ROOF PANEL (Zone: 'roof') + ROOF ANTENNA
  // =========================================================================
  const roofProfile = new THREE.Shape();
  roofProfile.moveTo(0.24, 1.402);
  roofProfile.bezierCurveTo(-0.18, 1.462, -0.82, 1.458, -1.24, 1.398);
  roofProfile.lineTo(-1.24, 1.372);
  roofProfile.bezierCurveTo(-0.82, 1.432, -0.18, 1.436, 0.24, 1.376);
  roofProfile.closePath();

  const roofGeo = extrudeSideProfile(roofProfile, 1.12, 0.025, 0.018, 4, 24);
  const roofMesh = registerZone('roof', new THREE.Mesh(roofGeo, materials.bodyPaint));
  roofMesh.name = 'zone-roof';
  bodyGroup.add(roofMesh);

  // Rear roof antenna (classic Gol G5 rear mast)
  const antennaBase = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.018, 12), materials.darkTrim)
  );
  antennaBase.position.set(0, 1.438, -1.04);
  bodyGroup.add(antennaBase);

  const antennaMast = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.006, 0.16, 8), materials.darkTrim)
  );
  antennaMast.position.set(0, 1.50, -1.10);
  antennaMast.rotation.x = -0.68;
  bodyGroup.add(antennaMast);

  // =========================================================================
  // 11. GLASS CABIN (Windshield, Side Windows, Rear Hatch Glass)
  // =========================================================================
  // Front windshield
  const windshieldGeo = new THREE.PlaneGeometry(1.22, 0.78, 8, 4);
  const wsPos = windshieldGeo.attributes.position;
  for (let i = 0; i < wsPos.count; i++) {
    const x = wsPos.getX(i);
    const y = wsPos.getY(i);
    // Gentle wrap curvature + slight top taper
    const taper = 1 - (y + 0.39) * 0.10;
    wsPos.setX(i, x * taper);
    wsPos.setZ(i, -x * x * 0.14);
  }
  windshieldGeo.computeVertexNormals();
  const windshield = enableShadows(new THREE.Mesh(windshieldGeo, materials.glass));
  windshield.position.set(0, 1.135, 0.615);
  windshield.rotation.x = -0.84;
  glassMeshes.push(windshield);
  bodyGroup.add(windshield);

  // Windshield cowl & wipers
  const cowl = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.035, 0.10), materials.darkTrim)
  );
  cowl.position.set(0, 0.875, 0.88);
  bodyGroup.add(cowl);

  for (const wx of [-0.24, 0.24]) {
    const wiper = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.012, 0.016), materials.darkTrim)
    );
    wiper.position.set(wx, 0.915, 0.84);
    wiper.rotation.set(-0.84, 0, -0.14);
    bodyGroup.add(wiper);
  }

  // Side windows (4-door continuous greenhouse opening divided by B-pillar)
  const sideWinShape = new THREE.Shape();
  sideWinShape.moveTo(0.74, 0.90);
  sideWinShape.bezierCurveTo(0.56, 1.08, 0.40, 1.25, 0.24, 1.345);
  sideWinShape.bezierCurveTo(-0.18, 1.39, -0.78, 1.385, -1.16, 1.335);
  sideWinShape.quadraticCurveTo(-1.32, 1.28, -1.39, 1.12);
  sideWinShape.quadraticCurveTo(-1.42, 0.97, -1.34, 0.94);
  sideWinShape.lineTo(0.74, 0.90);

  const sideWinGeo = new THREE.ExtrudeGeometry(sideWinShape, {
    depth: 0.012,
    bevelEnabled: false,
    curveSegments: 20,
  });
  sideWinGeo.translate(0, 0, -0.006);
  sideWinGeo.rotateY(-Math.PI / 2);
  sideWinGeo.computeVertexNormals();

  for (const side of [-1, 1]) {
    const sideGlass = enableShadows(new THREE.Mesh(sideWinGeo, materials.glass));
    sideGlass.position.set(side * 0.692, 0, 0);
    // Subtle tumblehome tilt matching the cabin sides
    sideGlass.rotation.z = side * 0.04;
    glassMeshes.push(sideGlass);
    bodyGroup.add(sideGlass);
  }

  // Rear hatch glass
  const rearGlassGeo = new THREE.PlaneGeometry(1.14, 0.48, 8, 4);
  const rgPos = rearGlassGeo.attributes.position;
  for (let i = 0; i < rgPos.count; i++) {
    const x = rgPos.getX(i);
    const y = rgPos.getY(i);
    const taper = 1 - (y + 0.24) * 0.14;
    rgPos.setX(i, x * taper);
    rgPos.setZ(i, -x * x * 0.11);
  }
  rearGlassGeo.computeVertexNormals();
  const rearGlass = enableShadows(new THREE.Mesh(rearGlassGeo, materials.glass));
  rearGlass.position.set(0, 1.155, -1.555);
  rearGlass.rotation.y = Math.PI;
  rearGlass.rotation.x = -0.68;
  glassMeshes.push(rearGlass);
  bodyGroup.add(rearGlass);

  // Rear hatch wiper
  const rearWiperPivot = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 10), materials.darkTrim)
  );
  rearWiperPivot.rotation.x = Math.PI / 2;
  rearWiperPivot.position.set(0, 0.975, -1.72);
  bodyGroup.add(rearWiperPivot);

  const rearWiperBlade = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.014, 0.016), materials.darkTrim)
  );
  rearWiperBlade.position.set(0.14, 0.985, -1.725);
  rearWiperBlade.rotation.z = 0.08;
  bodyGroup.add(rearWiperBlade);

  // =========================================================================
  // 12. B-PILLAR (Zone: 'bPillar') - Editable vertical pillar between doors
  // =========================================================================
  const bPillarGeo = new THREE.BoxGeometry(0.02, 0.48, 0.115);
  for (const side of [-1, 1]) {
    const bPillar = registerZone('bPillar', new THREE.Mesh(bPillarGeo, materials.darkTrim));
    bPillar.position.set(side * 0.702, 1.145, -0.18);
    bPillar.rotation.z = side * 0.04;
    bPillar.name = side > 0 ? 'zone-bPillar-L' : 'zone-bPillar-R';
    bodyGroup.add(bPillar);
  }

  // =========================================================================
  // 13. SIDE MIRRORS (Zone: 'mirrors') - Aerodynamic housings + stalks
  // =========================================================================
  const mirrorCapGeo = new THREE.SphereGeometry(0.068, 18, 14);
  mirrorCapGeo.scale(1.25, 0.78, 1.08);

  for (const side of [-1, 1]) {
    const mirrorGroup = new THREE.Group();
    mirrorGroup.position.set(side * 0.76, 0.915, 0.60);

    // Door-mounted black stalk / base triangle
    const baseTriangle = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 0.11), materials.darkTrim)
    );
    baseTriangle.position.set(-side * 0.02, -0.015, 0.02);
    mirrorGroup.add(baseTriangle);

    const stalk = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.026, 0.042), materials.darkTrim)
    );
    stalk.position.set(side * 0.04, -0.01, 0);
    stalk.rotation.z = side * 0.22;
    mirrorGroup.add(stalk);

    // Sculpted painted/wrappable mirror housing
    const cap = registerZone('mirrors', new THREE.Mesh(mirrorCapGeo, materials.bodyPaint));
    cap.position.set(side * 0.115, 0.015, -0.01);
    cap.rotation.y = -side * 0.22;
    cap.name = side > 0 ? 'zone-mirrors-L' : 'zone-mirrors-R';
    mirrorGroup.add(cap);

    // Reflective mirror glass on rear face
    const mirrorGlass = enableShadows(
      new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.072), materials.chrome)
    );
    mirrorGlass.position.set(side * 0.115, 0.015, -0.074);
    mirrorGlass.rotation.y = Math.PI - side * 0.22;
    mirrorGroup.add(mirrorGlass);

    bodyGroup.add(mirrorGroup);
  }

  // =========================================================================
  // 14. SIDE SKIRTS (Zone: 'sideSkirts') & 4-DOOR DETAILS
  // =========================================================================
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-0.82, 0.0);
  skirtShape.lineTo(0.82, 0.0);
  skirtShape.quadraticCurveTo(0.84, 0.065, 0.78, 0.085);
  skirtShape.lineTo(-0.78, 0.085);
  skirtShape.quadraticCurveTo(-0.84, 0.065, -0.82, 0.0);

  const skirtGeo = new THREE.ExtrudeGeometry(skirtShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 12,
  });
  skirtGeo.translate(0, 0, -0.0275);
  skirtGeo.rotateY(-Math.PI / 2);
  skirtGeo.computeVertexNormals();

  for (const side of [-1, 1]) {
    const skirt = registerZone('sideSkirts', new THREE.Mesh(skirtGeo, materials.bodyPaint));
    skirt.position.set(side * 0.802, 0.195, 0);
    skirt.name = side > 0 ? 'zone-sideSkirts-L' : 'zone-sideSkirts-R';
    bodyGroup.add(skirt);
  }

  // 4 Door Handles + Subtle Door Seam Lines
  const handleGeo = new THREE.CapsuleGeometry(0.013, 0.11, 4, 8);
  handleGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1]) {
    // Front door handle & rear door handle
    for (const hz of [0.02, -0.78]) {
      const handle = registerBody(new THREE.Mesh(handleGeo, materials.bodyPaint));
      handle.position.set(side * 0.828, 0.775, hz);
      handle.scale.set(0.75, 1.0, 1.0);
      bodyGroup.add(handle);
    }

    // Subtle dark door shut lines (front edge, B-pillar seam, rear door edge)
    for (const sz of [0.76, -0.18, -0.92]) {
      const seam = enableShadows(
        new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.56, 0.006), materials.darkTrim)
      );
      seam.position.set(side * 0.818, 0.57, sz);
      bodyGroup.add(seam);
    }
  }

  // Fuel filler cap on passenger rear quarter (-X side)
  const fuelCap = enableShadows(
    new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.004, 8, 24), materials.darkTrim)
  );
  fuelCap.rotation.y = Math.PI / 2;
  fuelCap.position.set(-0.822, 0.74, -1.28);
  bodyGroup.add(fuelCap);

  // =========================================================================
  // 15. REAR TAILGATE (Smooth — NO plate on tailgate!), EMBLEM & TAILLIGHTS
  // =========================================================================
  // Rear VW chrome emblem centered on smooth tailgate
  const rearEmblem = createVWEmblem(0.062, materials.chrome, materials.darkTrim);
  rearEmblem.position.set(0, 0.79, -1.89);
  rearEmblem.rotation.y = Math.PI;
  bodyGroup.add(rearEmblem);

  // Subtle horizontal tailgate lower shut line
  const tailgateSeam = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.008, 0.012), materials.darkTrim)
  );
  tailgateSeam.position.set(0, 0.605, -1.895);
  bodyGroup.add(tailgateSeam);

  // Gol G5 Taillights: rounded trapezoidal/rectangular (top 1/3 crystal, bottom 2/3 red)
  const tlLowerShape = createRoundedRectShape(0.32, 0.135, 0.028);
  const tlLowerGeo = new THREE.ExtrudeGeometry(tlLowerShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 4,
    curveSegments: 16,
  });

  const tlUpperShape = createRoundedRectShape(0.30, 0.062, 0.02);
  const tlUpperGeo = new THREE.ExtrudeGeometry(tlUpperShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 14,
  });

  for (const side of [-1, 1]) {
    const tlGroup = new THREE.Group();
    tlGroup.position.set(side * 0.615, 0.755, -1.845);
    tlGroup.rotation.y = Math.PI - side * 0.24;

    // Dark housing rim
    const tlBack = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.215, 0.022), materials.darkTrim)
    );
    tlBack.position.z = -0.008;
    tlGroup.add(tlBack);

    // Lower 2/3 red taillight lens (registered in taillightMeshes)
    const redLens = enableShadows(new THREE.Mesh(tlLowerGeo, materials.taillightLens));
    redLens.position.set(0, -0.032, 0.002);
    taillightMeshes.push(redLens);
    tlGroup.add(redLens);

    // Upper 1/3 crystal reverse/turn signal strip
    const crystalBacking = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.012), materials.chrome)
    );
    crystalBacking.position.set(0, 0.068, 0.014);
    tlGroup.add(crystalBacking);

    const crystalLens = enableShadows(new THREE.Mesh(tlUpperGeo, materials.headlightLens));
    crystalLens.position.set(0, 0.068, 0.008);
    tlGroup.add(crystalLens);

    bodyGroup.add(tlGroup);
  }

  // =========================================================================
  // 16. REAR BUMPER, REAR LOWER DIFFUSER (Zone: 'rearLower') & EXHAUST
  // =========================================================================
  const rearBumperPlan = new THREE.Shape();
  rearBumperPlan.moveTo(-0.80, -1.58);
  rearBumperPlan.lineTo(-0.80, -1.73);
  rearBumperPlan.bezierCurveTo(-0.79, -1.85, -0.52, -1.90, 0.0, -1.915);
  rearBumperPlan.bezierCurveTo(0.52, -1.90, 0.79, -1.85, 0.80, -1.73);
  rearBumperPlan.lineTo(0.80, -1.58);
  rearBumperPlan.lineTo(0.66, -1.58);
  rearBumperPlan.lineTo(0.66, -1.72);
  rearBumperPlan.bezierCurveTo(0.54, -1.79, -0.54, -1.79, -0.66, -1.72);
  rearBumperPlan.lineTo(-0.66, -1.58);
  rearBumperPlan.closePath();

  const rearBumperGeo = extrudePlanProfile(rearBumperPlan, 0.24, 0.028, 0.025, 4, 24);
  const rearBumperMesh = registerBody(new THREE.Mesh(rearBumperGeo, materials.bodyPaint));
  rearBumperMesh.position.y = 0.355;
  rearBumperMesh.name = 'gol-rear-bumper';
  bodyGroup.add(rearBumperMesh);

  // Recessed license plate pocket IN THE REAR BUMPER (faithful Gol G5 2010 detail)
  const plateRecessShape = createTrapezoidShape(0.54, 0.48, 0.165, 0.018);
  const plateRecessGeo = new THREE.ExtrudeGeometry(plateRecessShape, {
    depth: 0.018,
    bevelEnabled: false,
  });
  const plateRecess = enableShadows(new THREE.Mesh(plateRecessGeo, materials.darkTrim));
  plateRecess.position.set(0, 0.468, -1.938);
  plateRecess.rotation.y = Math.PI;
  bodyGroup.add(plateRecess);

  // Zone 'rearLower': prominent lower bumper valance / diffuser below the rear plate
  const rearLowerPlan = new THREE.Shape();
  rearLowerPlan.moveTo(-0.76, -1.64);
  rearLowerPlan.lineTo(-0.76, -1.76);
  rearLowerPlan.bezierCurveTo(-0.74, -1.87, -0.46, -1.915, 0.0, -1.93);
  rearLowerPlan.bezierCurveTo(0.46, -1.915, 0.74, -1.87, 0.76, -1.76);
  rearLowerPlan.lineTo(0.76, -1.64);
  rearLowerPlan.lineTo(0.64, -1.64);
  rearLowerPlan.lineTo(0.64, -1.75);
  rearLowerPlan.bezierCurveTo(0.48, -1.82, -0.48, -1.82, -0.64, -1.75);
  rearLowerPlan.lineTo(-0.64, -1.64);
  rearLowerPlan.closePath();

  const rearLowerGeo = extrudePlanProfile(rearLowerPlan, 0.145, 0.016, 0.015, 4, 24);
  const rearLowerMesh = registerZone('rearLower', new THREE.Mesh(rearLowerGeo, materials.bodyPaint));
  rearLowerMesh.position.y = 0.205;
  rearLowerMesh.name = 'zone-rearLower';
  bodyGroup.add(rearLowerMesh);

  // Rear bumper slim red reflectors (olho-de-gato)
  for (const side of [-1, 1]) {
    const reflector = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.022, 0.012), materials.taillightLens)
    );
    reflector.position.set(side * 0.56, 0.31, -1.918);
    reflector.rotation.y = -side * 0.20;
    bodyGroup.add(reflector);
  }

  // Discreet chrome exhaust tip on left side (+X = left when viewed from rear)
  const exhaustOuter = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.14, 20, 1, true), materials.chrome)
  );
  exhaustOuter.rotation.x = Math.PI / 2;
  exhaustOuter.position.set(0.46, 0.23, -1.935);
  bodyGroup.add(exhaustOuter);

  const exhaustInner = enableShadows(
    new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.12, 16), materials.darkTrim)
  );
  exhaustInner.rotation.x = Math.PI / 2;
  exhaustInner.position.set(0.46, 0.23, -1.92);
  bodyGroup.add(exhaustInner);

  // =========================================================================
  // 17. REAR ROOF SPOILER (Zone: 'spoiler')
  // =========================================================================
  const spoilerProfile = new THREE.Shape();
  spoilerProfile.moveTo(-1.22, 1.38);
  spoilerProfile.bezierCurveTo(-1.31, 1.405, -1.39, 1.415, -1.435, 1.402);
  spoilerProfile.quadraticCurveTo(-1.445, 1.385, -1.41, 1.365);
  spoilerProfile.bezierCurveTo(-1.35, 1.358, -1.28, 1.355, -1.22, 1.36);
  spoilerProfile.closePath();

  const spoilerGeo = extrudeSideProfile(spoilerProfile, 1.14, 0.018, 0.014, 4, 16);
  const spoilerMesh = registerZone('spoiler', new THREE.Mesh(spoilerGeo, materials.bodyPaint));
  spoilerMesh.name = 'zone-spoiler';
  bodyGroup.add(spoilerMesh);

  // Subtle third brake light integrated under spoiler
  const brakeLight = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.016, 0.016), materials.taillightLens)
  );
  brakeLight.position.set(0, 1.372, -1.425);
  bodyGroup.add(brakeLight);

  // =========================================================================
  // 18. MERCOSUL LICENSE PLATES (Front & Rear in Bumper)
  // =========================================================================
  const plateGeo = new THREE.PlaneGeometry(0.40, 0.132);
  const plateFrameGeo = new THREE.BoxGeometry(0.418, 0.148, 0.012);

  // Front plate (mounted on the front mouth)
  const frontPlateFrame = enableShadows(new THREE.Mesh(plateFrameGeo, materials.darkTrim));
  frontPlateFrame.position.set(0, 0.445, 2.005);
  bodyGroup.add(frontPlateFrame);

  const frontPlate = enableShadows(new THREE.Mesh(plateGeo, materials.plateMat));
  frontPlate.position.set(0, 0.445, 2.013);
  plateMeshes.push(frontPlate);
  bodyGroup.add(frontPlate);

  // Rear plate (mounted in the rear bumper recess, NOT on the tailgate)
  const rearPlateFrame = enableShadows(new THREE.Mesh(plateFrameGeo, materials.darkTrim));
  rearPlateFrame.position.set(0, 0.468, -1.958);
  bodyGroup.add(rearPlateFrame);

  const rearPlate = enableShadows(new THREE.Mesh(plateGeo, materials.plateMat));
  rearPlate.position.set(0, 0.468, -1.966);
  rearPlate.rotation.y = Math.PI;
  plateMeshes.push(rearPlate);
  bodyGroup.add(rearPlate);

  // =========================================================================
  // 19. WHEEL ANCHOR NODES (Direct children of root, outside bodyGroup!)
  // =========================================================================
  const wheelSpecs: Array<{ name: string; pos: [number, number, number] }> = [
    { name: 'wheel-FL', pos: [TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'wheel-FR', pos: [-TRACK_HALF_X, WHEEL_RADIUS, FRONT_AXLE_Z] },
    { name: 'wheel-RL', pos: [TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
    { name: 'wheel-RR', pos: [-TRACK_HALF_X, WHEEL_RADIUS, REAR_AXLE_Z] },
  ];

  const wheelNodes: THREE.Group[] = wheelSpecs.map(({ name, pos }) => {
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
