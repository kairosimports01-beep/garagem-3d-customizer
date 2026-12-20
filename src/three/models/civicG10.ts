import * as THREE from 'three';
import type { BuiltCarModel, WrapZone } from '../../types/car';
import { type CarMaterialLibrary, createEmptyZoneMap } from '../materials';

function enableShadows(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Extrudes a 2D side-profile shape (u = +Z front/-Z rear, v = +Y height)
 * centered along the X axis with optional bevels.
 */
function createSideExtrusion(
  shape: THREE.Shape,
  width: number,
  bevel: { thickness: number; size: number; segments: number } | null
): THREE.ExtrudeGeometry {
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: bevel !== null,
    bevelThickness: bevel?.thickness ?? 0,
    bevelSize: bevel?.size ?? 0,
    bevelSegments: bevel?.segments ?? 1,
    curveSegments: 24,
  });
  geom.translate(0, 0, -width / 2);
  geom.rotateY(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Extrudes a 2D front/rear shape (u = X width, v = Y height)
 * centered along Z.
 */
function createFrontExtrusion(
  shape: THREE.Shape,
  depth: number,
  bevel: { thickness: number; size: number; segments: number } | null
): THREE.ExtrudeGeometry {
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel !== null,
    bevelThickness: bevel?.thickness ?? 0,
    bevelSize: bevel?.size ?? 0,
    bevelSegments: bevel?.segments ?? 1,
    curveSegments: 20,
  });
  geom.translate(0, 0, -depth / 2);
  geom.computeVertexNormals();
  return geom;
}

function createHondaBadge(chromeMat: THREE.Material, darkMat: THREE.Material): THREE.Group {
  const badge = new THREE.Group();

  const backing = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.092, 0.012), darkMat)
  );
  badge.add(backing);

  const frameOuter = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.098, 0.008), chromeMat)
  );
  frameOuter.position.z = -0.002;
  badge.add(frameOuter);

  // Stylized "H" bars
  const leftBar = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.074, 0.014), chromeMat)
  );
  leftBar.position.set(-0.032, 0, 0.004);
  leftBar.rotation.z = -0.09;
  badge.add(leftBar);

  const rightBar = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.074, 0.014), chromeMat)
  );
  rightBar.position.set(0.032, 0, 0.004);
  rightBar.rotation.z = 0.09;
  badge.add(rightBar);

  const crossBar = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.014), chromeMat)
  );
  crossBar.position.set(0, -0.004, 0.004);
  badge.add(crossBar);

  return badge;
}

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

  const wheelRadius = 0.33;
  const wheelWidth = 0.24;
  const frontAxleZ = 1.35;
  const rearAxleZ = -1.35;
  const trackHalf = 0.82;
  const archRadius = 0.375;

  // =========================================================================
  // 1. MAIN LOWER BODY SHELL (fastback sedan silhouette with wheel arches)
  //    Length ~4.64m (-2.30 to +2.30), Width ~1.80m, Height ~1.39m
  // =========================================================================
  const lowerBodyShape = new THREE.Shape();
  // Start at rear lower valance
  lowerBodyShape.moveTo(-2.14, 0.25);
  // Rear overhang up to rear wheel arch
  lowerBodyShape.lineTo(rearAxleZ - archRadius, 0.23);
  // Rear wheel arch (clockwise semicircular cutout)
  lowerBodyShape.absarc(rearAxleZ, wheelRadius, archRadius, Math.PI, 0, true);
  // Rocker line between wheels
  lowerBodyShape.lineTo(frontAxleZ - archRadius, 0.21);
  // Front wheel arch
  lowerBodyShape.absarc(frontAxleZ, wheelRadius, archRadius, Math.PI, 0, true);
  // Front overhang to nose
  lowerBodyShape.lineTo(2.14, 0.22);
  lowerBodyShape.quadraticCurveTo(2.26, 0.26, 2.25, 0.44);
  // Sharp Civic G10 nose rising to hood edge
  lowerBodyShape.bezierCurveTo(2.24, 0.56, 2.20, 0.63, 2.12, 0.66);
  // Long low hood line to windshield base (slightly recessed so hood zone sits cleanly on top)
  lowerBodyShape.bezierCurveTo(1.86, 0.72, 1.48, 0.78, 1.15, 0.83);
  // Beltline sweeping subtly upward toward rear haunches
  lowerBodyShape.bezierCurveTo(0.45, 0.86, -0.55, 0.90, -1.58, 0.96);
  // Short, high fastback trunk deck
  lowerBodyShape.bezierCurveTo(-1.86, 0.96, -2.08, 0.95, -2.21, 0.91);
  // Crisp rear deck edge down to tail panel
  lowerBodyShape.bezierCurveTo(-2.27, 0.86, -2.28, 0.66, -2.26, 0.46);
  lowerBodyShape.quadraticCurveTo(-2.24, 0.30, -2.14, 0.25);

  const lowerBodyGeom = createSideExtrusion(lowerBodyShape, 1.62, {
    thickness: 0.08,
    size: 0.05,
    segments: 5,
  });
  registerBody(new THREE.Mesh(lowerBodyGeom, materials.bodyPaint));

  // Sculpted upper fender haunches (left & right muscular shoulder flares)
  const haunchShape = new THREE.Shape();
  haunchShape.moveTo(-2.14, 0.54);
  haunchShape.bezierCurveTo(-1.82, 0.54, -1.68, 0.74, -1.35, 0.74);
  haunchShape.bezierCurveTo(-1.02, 0.74, -0.85, 0.52, -0.40, 0.52);
  haunchShape.lineTo(0.85, 0.50);
  haunchShape.bezierCurveTo(1.06, 0.50, 1.12, 0.73, 1.35, 0.73);
  haunchShape.bezierCurveTo(1.60, 0.73, 1.72, 0.54, 2.02, 0.52);
  haunchShape.lineTo(2.04, 0.65);
  haunchShape.bezierCurveTo(1.55, 0.77, 0.45, 0.85, -1.58, 0.95);
  haunchShape.bezierCurveTo(-1.90, 0.94, -2.10, 0.90, -2.18, 0.82);
  haunchShape.closePath();

  const haunchGeom = createSideExtrusion(haunchShape, 0.07, {
    thickness: 0.03,
    size: 0.025,
    segments: 3,
  });
  for (const side of [-1, 1]) {
    const haunch = new THREE.Mesh(haunchGeom, materials.bodyPaint);
    haunch.position.x = side * 0.84;
    registerBody(haunch);
  }

  // Sculpted fender arch lips around all 4 wheel wells
  const archLipGeom = new THREE.TorusGeometry(archRadius + 0.015, 0.024, 10, 28, Math.PI);
  for (const side of [-1, 1]) {
    for (const axleZ of [frontAxleZ, rearAxleZ]) {
      const archLip = new THREE.Mesh(archLipGeom, materials.bodyPaint);
      archLip.rotation.y = Math.PI / 2;
      archLip.position.set(side * 0.88, wheelRadius, axleZ);
      registerBody(archLip);

      // Dark inner wheel well liner
      const liner = enableShadows(
        new THREE.Mesh(
          new THREE.CylinderGeometry(archRadius + 0.01, archRadius + 0.01, 0.34, 24, 1, true, 0, Math.PI),
          materials.darkTrim
        )
      );
      liner.rotation.z = Math.PI / 2;
      liner.rotation.x = Math.PI / 2;
      liner.position.set(side * 0.72, wheelRadius, axleZ);
      bodyGroup.add(liner);
    }
  }

  // Dark underbody floor pan
  const floorPan = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 4.05), materials.darkTrim)
  );
  floorPan.position.set(0, 0.21, 0);
  bodyGroup.add(floorPan);

  // Subtle side door character creases & flush door handles
  for (const side of [-1, 1]) {
    const lowerCrease = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.045, 1.72),
      materials.bodyPaint
    );
    lowerCrease.position.set(side * 0.895, 0.39, 0.02);
    lowerCrease.rotation.x = -0.045;
    registerBody(lowerCrease);

    // Front & rear door handles
    for (const handleZ of [0.22, -0.58]) {
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.032, 0.165),
        materials.bodyPaint
      );
      handle.position.set(side * 0.905, 0.77 + (handleZ < 0 ? 0.02 : 0), handleZ);
      registerBody(handle);
    }
  }

  // =========================================================================
  // 2. FASTBACK GREENHOUSE / CABIN (iconic sweeping coupe roofline)
  // =========================================================================
  // Dark interior cabin core (narrower for tumblehome)
  const cabinCoreShape = new THREE.Shape();
  cabinCoreShape.moveTo(-1.86, 0.92);
  cabinCoreShape.lineTo(1.12, 0.82);
  // Sweeping A-pillar & windshield angle
  cabinCoreShape.bezierCurveTo(0.86, 1.06, 0.60, 1.25, 0.38, 1.34);
  // Roof apex
  cabinCoreShape.bezierCurveTo(0.14, 1.38, -0.28, 1.38, -0.66, 1.32);
  // Signature Civic G10 fastback C-pillar sweep all the way to the short trunk
  cabinCoreShape.bezierCurveTo(-1.14, 1.22, -1.56, 1.04, -1.86, 0.92);

  const cabinCoreGeom = createSideExtrusion(cabinCoreShape, 1.28, {
    thickness: 0.05,
    size: 0.03,
    segments: 4,
  });
  const cabinCore = enableShadows(new THREE.Mesh(cabinCoreGeom, materials.darkTrim));
  bodyGroup.add(cabinCore);

  // Body-colored A-pillars, roof rails & fastback C-pillar sail panels (left & right)
  const pillarArchShape = new THREE.Shape();
  pillarArchShape.moveTo(1.16, 0.83);
  pillarArchShape.bezierCurveTo(0.90, 1.07, 0.62, 1.27, 0.39, 1.36);
  pillarArchShape.bezierCurveTo(0.12, 1.395, -0.30, 1.39, -0.68, 1.33);
  pillarArchShape.bezierCurveTo(-1.18, 1.23, -1.62, 1.04, -1.94, 0.93);
  pillarArchShape.lineTo(-1.62, 0.92);
  pillarArchShape.bezierCurveTo(-1.32, 1.02, -0.96, 1.18, -0.64, 1.25);
  pillarArchShape.bezierCurveTo(-0.30, 1.31, 0.12, 1.31, 0.36, 1.28);
  pillarArchShape.bezierCurveTo(0.56, 1.20, 0.80, 1.03, 1.02, 0.83);
  pillarArchShape.closePath();

  const pillarArchGeom = createSideExtrusion(pillarArchShape, 0.075, {
    thickness: 0.025,
    size: 0.018,
    segments: 3,
  });
  for (const side of [-1, 1]) {
    const pillarArch = new THREE.Mesh(pillarArchGeom, materials.bodyPaint);
    pillarArch.position.x = side * 0.65;
    pillarArch.rotation.z = side * 0.19; // inward tumblehome tilt
    pillarArch.position.y = -0.10;
    registerBody(pillarArch);
  }

  // Signature Civic G10 chrome upper window trim along the coupe roofline
  const trimCurvePoints: THREE.Vector3[] = [
    new THREE.Vector3(0, 0.86, 0.96),
    new THREE.Vector3(0, 1.27, 0.36),
    new THREE.Vector3(0, 1.31, -0.18),
    new THREE.Vector3(0, 1.24, -0.72),
    new THREE.Vector3(0, 1.05, -1.24),
    new THREE.Vector3(0, 0.94, -1.48),
  ];
  const trimCurve = new THREE.CatmullRomCurve3(trimCurvePoints);
  const chromeTrimGeom = new THREE.TubeGeometry(trimCurve, 28, 0.011, 8, false);
  for (const side of [-1, 1]) {
    const chromeTrim = enableShadows(new THREE.Mesh(chromeTrimGeom, materials.chrome));
    chromeTrim.position.set(side * 0.70, -0.02, 0);
    chromeTrim.rotation.z = side * 0.18;
    bodyGroup.add(chromeTrim);
  }

  // =========================================================================
  // 3. GLASS (windshield, fastback rear glass, side windows)
  // =========================================================================
  // Front windshield (raked, slightly curved)
  const windshieldShape = new THREE.Shape();
  windshieldShape.moveTo(-0.68, 0);
  windshieldShape.lineTo(0.68, 0);
  windshieldShape.quadraticCurveTo(0.64, 0.44, 0.56, 0.88);
  windshieldShape.quadraticCurveTo(0, 0.93, -0.56, 0.88);
  windshieldShape.quadraticCurveTo(-0.64, 0.44, -0.68, 0);
  const windshieldGeom = createFrontExtrusion(windshieldShape, 0.018, null);
  const windshield = new THREE.Mesh(windshieldGeom, materials.glass);
  windshield.position.set(0, 0.84, 1.13);
  windshield.rotation.x = -0.96;
  registerGlass(windshield);

  // Fastback rear glass (long, steeply raked)
  const rearGlassShape = new THREE.Shape();
  rearGlassShape.moveTo(-0.56, 0);
  rearGlassShape.lineTo(0.56, 0);
  rearGlassShape.quadraticCurveTo(0.65, 0.58, 0.67, 1.18);
  rearGlassShape.quadraticCurveTo(0, 1.22, -0.67, 1.18);
  rearGlassShape.quadraticCurveTo(-0.65, 0.58, -0.56, 0);
  const rearGlassGeom = createFrontExtrusion(rearGlassShape, 0.018, null);
  const rearGlass = new THREE.Mesh(rearGlassGeom, materials.glass);
  rearGlass.position.set(0, 1.32, -0.66);
  rearGlass.rotation.x = -1.25;
  registerGlass(rearGlass);

  // Side windows (continuous coupe DLO with triangular C-quarter glass)
  const sideGlassShape = new THREE.Shape();
  sideGlassShape.moveTo(0.95, 0.85);
  sideGlassShape.bezierCurveTo(0.75, 1.05, 0.52, 1.22, 0.34, 1.29);
  sideGlassShape.bezierCurveTo(0.08, 1.33, -0.28, 1.32, -0.64, 1.26);
  sideGlassShape.bezierCurveTo(-0.96, 1.20, -1.24, 1.06, -1.46, 0.95);
  sideGlassShape.lineTo(-1.38, 0.93);
  sideGlassShape.bezierCurveTo(-0.45, 0.89, 0.38, 0.86, 0.95, 0.85);

  const sideGlassGeom = createSideExtrusion(sideGlassShape, 0.016, null);
  for (const side of [-1, 1]) {
    const sideGlass = new THREE.Mesh(sideGlassGeom, materials.glass);
    sideGlass.position.set(side * 0.72, -0.02, 0);
    sideGlass.rotation.z = side * 0.18;
    registerGlass(sideGlass);
  }

  // Windshield wipers at cowl
  for (const offset of [-0.26, 0.24]) {
    const wiper = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.014, 0.018), materials.darkTrim)
    );
    wiper.position.set(offset, 0.85, 1.15);
    wiper.rotation.y = 0.12;
    bodyGroup.add(wiper);
  }

  // =========================================================================
  // 4. WRAP ZONE: ROOF (fastback curved roof panel + shark fin antenna)
  // =========================================================================
  const roofShape = new THREE.Shape();
  roofShape.moveTo(0.41, 1.345);
  roofShape.bezierCurveTo(0.14, 1.395, -0.28, 1.392, -0.69, 1.328);
  roofShape.lineTo(-0.67, 1.305);
  roofShape.bezierCurveTo(-0.28, 1.365, 0.14, 1.368, 0.39, 1.325);
  roofShape.closePath();

  const roofGeom = createSideExtrusion(roofShape, 1.14, {
    thickness: 0.03,
    size: 0.015,
    segments: 3,
  });
  registerZone('roof', new THREE.Mesh(roofGeom, materials.bodyPaint));

  // Shark fin antenna
  const finShape = new THREE.Shape();
  finShape.moveTo(-0.08, 0);
  finShape.lineTo(0.08, 0);
  finShape.quadraticCurveTo(0.02, 0.055, -0.06, 0.068);
  finShape.quadraticCurveTo(-0.085, 0.04, -0.08, 0);
  const finGeom = createSideExtrusion(finShape, 0.022, {
    thickness: 0.006,
    size: 0.005,
    segments: 2,
  });
  const sharkFin = new THREE.Mesh(finGeom, materials.bodyPaint);
  sharkFin.position.set(0, 1.34, -0.52);
  registerZone('roof', sharkFin);

  // =========================================================================
  // 5. WRAP ZONE: B-PILLAR (between front and rear side doors)
  // =========================================================================
  for (const side of [-1, 1]) {
    const bPillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.44, 0.115),
      materials.bodyPaint
    );
    bPillar.position.set(side * 0.725, 1.07, -0.10);
    bPillar.rotation.z = side * 0.18;
    bPillar.rotation.x = 0.03;
    registerZone('bPillar', bPillar);

    // Small rear quarter divider
    const cDivider = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.25, 0.045),
      materials.bodyPaint
    );
    cDivider.position.set(side * 0.725, 1.04, -0.92);
    cDivider.rotation.z = side * 0.18;
    cDivider.rotation.x = -0.28;
    registerZone('bPillar', cDivider);
  }

  // =========================================================================
  // 6. WRAP ZONE: HOOD (long, low sculpted hood with twin power creases)
  // =========================================================================
  const hoodProfile = new THREE.Shape();
  hoodProfile.moveTo(1.14, 0.835);
  hoodProfile.bezierCurveTo(1.48, 0.79, 1.88, 0.73, 2.18, 0.655);
  hoodProfile.lineTo(2.19, 0.625);
  hoodProfile.bezierCurveTo(1.88, 0.695, 1.48, 0.755, 1.14, 0.805);
  hoodProfile.closePath();

  const hoodMainGeom = createSideExtrusion(hoodProfile, 1.36, {
    thickness: 0.04,
    size: 0.02,
    segments: 3,
  });
  registerZone('hood', new THREE.Mesh(hoodMainGeom, materials.bodyPaint));

  // Center power dome & lateral hood creases
  const hoodCreaseProfile = new THREE.Shape();
  hoodCreaseProfile.moveTo(1.22, 0.828);
  hoodCreaseProfile.bezierCurveTo(1.56, 0.785, 1.88, 0.732, 2.13, 0.665);
  hoodCreaseProfile.lineTo(2.13, 0.648);
  hoodCreaseProfile.bezierCurveTo(1.88, 0.715, 1.56, 0.768, 1.22, 0.812);
  hoodCreaseProfile.closePath();

  const hoodCreaseGeom = createSideExtrusion(hoodCreaseProfile, 0.10, {
    thickness: 0.02,
    size: 0.012,
    segments: 2,
  });
  for (const side of [-1, 1]) {
    const crease = new THREE.Mesh(hoodCreaseGeom, materials.bodyPaint);
    crease.position.x = side * 0.44;
    registerZone('hood', crease);
  }

  // =========================================================================
  // 7. WRAP ZONE: FRONT BUMPER (aggressive Civic G10 Touring/Si bumper & intakes)
  // =========================================================================
  const frontBumperShape = new THREE.Shape();
  frontBumperShape.moveTo(-0.85, 0.21);
  frontBumperShape.lineTo(0.85, 0.21);
  frontBumperShape.quadraticCurveTo(0.89, 0.38, 0.86, 0.56);
  frontBumperShape.lineTo(0.62, 0.57);
  frontBumperShape.lineTo(0.46, 0.49);
  frontBumperShape.lineTo(-0.46, 0.49);
  frontBumperShape.lineTo(-0.62, 0.57);
  frontBumperShape.lineTo(-0.86, 0.56);
  frontBumperShape.quadraticCurveTo(-0.89, 0.38, -0.85, 0.21);

  const frontBumperGeom = createFrontExtrusion(frontBumperShape, 0.18, {
    thickness: 0.045,
    size: 0.03,
    segments: 4,
  });
  const frontBumperMain = new THREE.Mesh(frontBumperGeom, materials.bodyPaint);
  frontBumperMain.position.set(0, 0, 2.18);
  registerZone('frontBumper', frontBumperMain);

  // Aggressive sculpted lateral air intake surrounds (left & right)
  for (const side of [-1, 1]) {
    const intakeSurround = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.22, 0.11),
      materials.bodyPaint
    );
    intakeSurround.position.set(side * 0.65, 0.36, 2.245);
    intakeSurround.rotation.y = side * -0.22;
    registerZone('frontBumper', intakeSurround);

    // Dark recessed honeycomb intake vent inside bumper corner
    const ventRecess = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.165, 0.04), materials.darkTrim)
    );
    ventRecess.position.set(side * 0.66, 0.36, 2.285);
    ventRecess.rotation.y = side * -0.22;
    bodyGroup.add(ventRecess);

    // Horizontal intake strake bar
    const strake = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.048), materials.darkTrim)
    );
    strake.position.set(side * 0.66, 0.36, 2.295);
    strake.rotation.y = side * -0.22;
    bodyGroup.add(strake);

    // LED fog light housing inside lateral intake
    const fogHousing = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.03, 16), materials.headlightHousing)
    );
    fogHousing.rotation.x = Math.PI / 2;
    fogHousing.rotation.z = side * 0.22;
    fogHousing.position.set(side * 0.61, 0.355, 2.30);
    headlightHousingMeshes.push(fogHousing);
    bodyGroup.add(fogHousing);

    const fogBeam = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 16), materials.headlightBeam)
    );
    fogBeam.rotation.x = Math.PI / 2;
    fogBeam.rotation.z = side * 0.22;
    fogBeam.position.set(side * 0.612, 0.355, 2.312);
    headlightBeamMeshes.push(fogBeam);
    bodyGroup.add(fogBeam);
  }

  // =========================================================================
  // 8. WRAP ZONE: FRONT MOUTH ("Solid Wing Face" bar + lower sport grille)
  // =========================================================================
  // Iconic Honda "Solid Wing Face" thick horizontal bar sweeping across the nose
  const wingShape = new THREE.Shape();
  wingShape.moveTo(-0.84, 0.625);
  wingShape.quadraticCurveTo(-0.56, 0.64, -0.44, 0.635);
  wingShape.lineTo(0.44, 0.635);
  wingShape.quadraticCurveTo(0.56, 0.64, 0.84, 0.625);
  wingShape.lineTo(0.84, 0.592);
  wingShape.quadraticCurveTo(0.55, 0.595, 0.42, 0.545);
  wingShape.lineTo(-0.42, 0.545);
  wingShape.quadraticCurveTo(-0.55, 0.595, -0.84, 0.592);
  wingShape.closePath();

  const wingGeom = createFrontExtrusion(wingShape, 0.055, {
    thickness: 0.015,
    size: 0.01,
    segments: 3,
  });
  const solidWingBar = new THREE.Mesh(wingGeom, materials.bodyPaint);
  solidWingBar.position.set(0, 0, 2.275);
  registerZone('frontMouth', solidWingBar);

  // Upper grille dark mesh recess beneath Solid Wing
  const upperGrilleMesh = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.095, 0.04), materials.darkTrim)
  );
  upperGrilleMesh.position.set(0, 0.53, 2.265);
  bodyGroup.add(upperGrilleMesh);

  // Lower central sport grille surround (frontMouth zone)
  const lowerGrilleShape = new THREE.Shape();
  lowerGrilleShape.moveTo(-0.46, 0.225);
  lowerGrilleShape.lineTo(0.46, 0.225);
  lowerGrilleShape.lineTo(0.41, 0.425);
  lowerGrilleShape.lineTo(-0.41, 0.425);
  lowerGrilleShape.closePath();

  const lowerGrilleGeom = createFrontExtrusion(lowerGrilleShape, 0.045, {
    thickness: 0.012,
    size: 0.008,
    segments: 2,
  });
  const lowerGrilleFrame = new THREE.Mesh(lowerGrilleGeom, materials.bodyPaint);
  lowerGrilleFrame.position.set(0, 0, 2.278);
  registerZone('frontMouth', lowerGrilleFrame);

  // Lower grille horizontal slats
  for (let i = 0; i < 4; i++) {
    const slat = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.80 - i * 0.02, 0.014, 0.028), materials.darkTrim)
    );
    slat.position.set(0, 0.255 + i * 0.042, 2.296);
    bodyGroup.add(slat);
  }

  // Front Honda badge mounted on center of Solid Wing
  const frontBadge = createHondaBadge(materials.chrome, materials.darkTrim);
  frontBadge.position.set(0, 0.59, 2.316);
  bodyGroup.add(frontBadge);

  // =========================================================================
  // 9. WRAP ZONE: FRONT LIP (low aerodynamic splitter with side winglets)
  // =========================================================================
  const lipShape = new THREE.Shape();
  lipShape.moveTo(-0.88, -0.14);
  lipShape.lineTo(0.88, -0.14);
  lipShape.quadraticCurveTo(0.86, 0.08, 0.64, 0.14);
  lipShape.lineTo(-0.64, 0.14);
  lipShape.quadraticCurveTo(-0.86, 0.08, -0.88, -0.14);

  const lipGeom = new THREE.ExtrudeGeometry(lipShape, {
    depth: 0.036,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 16,
  });
  lipGeom.rotateX(Math.PI / 2);
  lipGeom.computeVertexNormals();

  const frontLip = new THREE.Mesh(lipGeom, materials.bodyPaint);
  frontLip.position.set(0, 0.19, 2.20);
  registerZone('frontLip', frontLip);

  // Front lip side winglets
  for (const side of [-1, 1]) {
    const winglet = new THREE.Mesh(
      new THREE.BoxGeometry(0.025, 0.075, 0.19),
      materials.bodyPaint
    );
    winglet.position.set(side * 0.875, 0.19, 2.13);
    winglet.rotation.y = side * -0.10;
    registerZone('frontLip', winglet);
  }

  // =========================================================================
  // 10. HEADLIGHTS (slim, sharp Civic G10 Full-LED headlights)
  // =========================================================================
  for (const side of [-1, 1]) {
    const hlGroup = new THREE.Group();
    hlGroup.position.set(side * 0.64, 0.595, 2.17);
    hlGroup.rotation.y = side * 0.28;
    bodyGroup.add(hlGroup);

    // Housing (reflector / black mask)
    const housing = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.095, 0.14), materials.headlightHousing)
    );
    headlightHousingMeshes.push(housing);
    hlGroup.add(housing);

    // 4 signature Civic G10 Touring Full-LED jewel projectors
    for (let i = 0; i < 4; i++) {
      const jewel = enableShadows(
        new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.036, 0.035), materials.headlightBeam)
      );
      jewel.position.set(-0.12 + i * 0.08, 0.008, 0.062);
      headlightBeamMeshes.push(jewel);
      hlGroup.add(jewel);
    }

    // Sweeping LED DRL strip along bottom edge
    const drl = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.014, 0.025), materials.headlightBeam)
    );
    drl.position.set(0, -0.032, 0.068);
    headlightBeamMeshes.push(drl);
    hlGroup.add(drl);

    // Clear aerodynamic outer lens
    const lens = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.435, 0.105, 0.035), materials.headlightLens)
    );
    lens.position.set(0, 0, 0.072);
    headlightLensMeshes.push(lens);
    hlGroup.add(lens);
  }

  // =========================================================================
  // 11. WRAP ZONE: MIRRORS (aerodynamic door-mounted mirrors)
  // =========================================================================
  for (const side of [-1, 1]) {
    // Dark mounting stalk on door shoulder
    const stalk = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.036, 0.075), materials.darkTrim)
    );
    stalk.position.set(side * 0.88, 0.85, 0.72);
    stalk.rotation.z = side * 0.25;
    bodyGroup.add(stalk);

    // Sculpted aerodynamic mirror cap
    const capShape = new THREE.Shape();
    capShape.moveTo(-0.07, -0.045);
    capShape.lineTo(0.06, -0.045);
    capShape.quadraticCurveTo(0.095, 0.0, 0.06, 0.052);
    capShape.lineTo(-0.055, 0.045);
    capShape.quadraticCurveTo(-0.09, 0.0, -0.07, -0.045);
    const capGeom = createFrontExtrusion(capShape, 0.11, {
      thickness: 0.02,
      size: 0.015,
      segments: 3,
    });
    const mirrorCap = new THREE.Mesh(capGeom, materials.bodyPaint);
    mirrorCap.position.set(side * 0.96, 0.90, 0.69);
    mirrorCap.rotation.y = side * -0.18;
    registerZone('mirrors', mirrorCap);

    // Mirror reflective face (rear-facing)
    const mirrorFace = enableShadows(
      new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.075), materials.glass)
    );
    mirrorFace.position.set(side * 0.96, 0.90, 0.625);
    mirrorFace.rotation.y = Math.PI + side * -0.18;
    bodyGroup.add(mirrorFace);

    // Slim LED turn-signal strip on mirror cap
    const turnSignal = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.011, 0.012), materials.headlightBeam)
    );
    turnSignal.position.set(side * 0.97, 0.895, 0.752);
    turnSignal.rotation.y = side * -0.18;
    bodyGroup.add(turnSignal);
  }

  // =========================================================================
  // 12. WRAP ZONE: SIDE SKIRTS (sculpted lower rocker blades)
  // =========================================================================
  const skirtShape = new THREE.Shape();
  skirtShape.moveTo(-0.96, 0.16);
  skirtShape.lineTo(0.96, 0.16);
  skirtShape.lineTo(0.94, 0.245);
  skirtShape.lineTo(-0.94, 0.255);
  skirtShape.closePath();

  const skirtGeom = createSideExtrusion(skirtShape, 0.065, {
    thickness: 0.016,
    size: 0.012,
    segments: 2,
  });
  for (const side of [-1, 1]) {
    const skirt = new THREE.Mesh(skirtGeom, materials.bodyPaint);
    skirt.position.x = side * 0.875;
    registerZone('sideSkirts', skirt);
  }

  // =========================================================================
  // 13. WRAP ZONE: REAR LOWER (wide sport diffuser + fins + dual exhausts)
  // =========================================================================
  const diffuserShape = new THREE.Shape();
  diffuserShape.moveTo(-0.84, 0.20);
  diffuserShape.lineTo(0.84, 0.20);
  diffuserShape.quadraticCurveTo(0.87, 0.30, 0.83, 0.42);
  diffuserShape.lineTo(0.56, 0.40);
  diffuserShape.lineTo(0.48, 0.44);
  diffuserShape.lineTo(-0.48, 0.44);
  diffuserShape.lineTo(-0.56, 0.40);
  diffuserShape.lineTo(-0.83, 0.42);
  diffuserShape.quadraticCurveTo(-0.87, 0.30, -0.84, 0.20);

  const diffuserGeom = createFrontExtrusion(diffuserShape, 0.12, {
    thickness: 0.025,
    size: 0.018,
    segments: 3,
  });
  const rearLowerMain = new THREE.Mesh(diffuserGeom, materials.bodyPaint);
  rearLowerMain.position.set(0, 0, -2.23);
  registerZone('rearLower', rearLowerMain);

  // 4 vertical aerodynamic diffuser fins
  for (const finX of [-0.36, -0.14, 0.14, 0.36]) {
    const fin = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.17, 0.12),
      materials.bodyPaint
    );
    fin.position.set(finX, 0.27, -2.285);
    registerZone('rearLower', fin);
  }

  // Rear bumper decorative corner vents (signature Civic G10 rear bumper styling)
  for (const side of [-1, 1]) {
    const rearVent = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.03), materials.darkTrim)
    );
    rearVent.position.set(side * 0.68, 0.49, -2.265);
    rearVent.rotation.y = side * 0.18;
    bodyGroup.add(rearVent);

    // Sport dual chrome exhaust tips
    const exhaustOuter = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.14, 20), materials.chrome)
    );
    exhaustOuter.rotation.x = Math.PI / 2;
    exhaustOuter.position.set(side * 0.56, 0.26, -2.28);
    bodyGroup.add(exhaustOuter);

    const exhaustInner = enableShadows(
      new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.03, 16), materials.darkTrim)
    );
    exhaustInner.rotation.x = Math.PI / 2;
    exhaustInner.position.set(side * 0.56, 0.26, -2.342);
    bodyGroup.add(exhaustInner);
  }

  // =========================================================================
  // 14. WRAP ZONE: SPOILER (Civic G10 Si / Touring rear trunk wing)
  // =========================================================================
  const wingBladeShape = new THREE.Shape();
  wingBladeShape.moveTo(-0.74, -0.06);
  wingBladeShape.lineTo(0.74, -0.06);
  wingBladeShape.quadraticCurveTo(0.76, 0.03, 0.68, 0.075);
  wingBladeShape.lineTo(-0.68, 0.075);
  wingBladeShape.quadraticCurveTo(-0.76, 0.03, -0.74, -0.06);

  const wingBladeGeom = new THREE.ExtrudeGeometry(wingBladeShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  wingBladeGeom.rotateX(Math.PI / 2);
  wingBladeGeom.computeVertexNormals();

  const spoilerBlade = new THREE.Mesh(wingBladeGeom, materials.bodyPaint);
  spoilerBlade.position.set(0, 1.035, -2.18);
  spoilerBlade.rotation.x = 0.08; // aggressive downforce pitch
  registerZone('spoiler', spoilerBlade);

  // Sculpted side pedestals & endplates for the Civic Si wing
  for (const side of [-1, 1]) {
    const pedestal = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.11, 0.12),
      materials.bodyPaint
    );
    pedestal.position.set(side * 0.64, 0.965, -2.16);
    pedestal.rotation.x = -0.14;
    registerZone('spoiler', pedestal);

    const endplate = new THREE.Mesh(
      new THREE.BoxGeometry(0.022, 0.085, 0.16),
      materials.bodyPaint
    );
    endplate.position.set(side * 0.74, 1.025, -2.18);
    registerZone('spoiler', endplate);
  }

  // =========================================================================
  // 15. TAILLIGHTS (iconic Civic G10 boomerang / C-shaped LED taillights)
  // =========================================================================
  const buildBoomerangTailShape = (side: -1 | 1): THREE.Shape => {
    const s = new THREE.Shape();
    // Coordinates in X (mirror by side) and Y (relative to tail center)
    const sx = (v: number) => v * side;
    // Outer C / Boomerang profile
    s.moveTo(sx(0.18), 0.13);
    s.lineTo(sx(0.76), 0.15);
    s.quadraticCurveTo(sx(0.84), 0.14, sx(0.84), 0.04);
    s.lineTo(sx(0.82), -0.11);
    s.quadraticCurveTo(sx(0.80), -0.16, sx(0.70), -0.16);
    s.lineTo(sx(0.32), -0.15);
    s.lineTo(sx(0.32), -0.08);
    s.lineTo(sx(0.68), -0.09);
    s.quadraticCurveTo(sx(0.74), -0.09, sx(0.74), -0.01);
    s.lineTo(sx(0.74), 0.05);
    s.quadraticCurveTo(sx(0.74), 0.08, sx(0.66), 0.08);
    s.lineTo(sx(0.18), 0.07);
    s.closePath();
    return s;
  };

  for (const side of [-1, 1] as const) {
    const tailShape = buildBoomerangTailShape(side);
    const tailGeom = createFrontExtrusion(tailShape, 0.045, {
      thickness: 0.012,
      size: 0.008,
      segments: 3,
    });

    // Dark backing housing behind boomerang lens
    const tailBack = enableShadows(new THREE.Mesh(tailGeom, materials.darkTrim));
    tailBack.position.set(0, 0.74, -2.255);
    bodyGroup.add(tailBack);

    // Emissive red boomerang lens
    const tailLens = enableShadows(new THREE.Mesh(tailGeom, materials.taillightLens));
    tailLens.position.set(0, 0.74, -2.272);
    taillightMeshes.push(tailLens);
    bodyGroup.add(tailLens);

    // Wrap-around side claw of the C-taillight hugging the rear quarter panel
    const sideClaw = enableShadows(
      new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.26, 0.24), materials.taillightLens)
    );
    sideClaw.position.set(side * 0.855, 0.74, -2.14);
    taillightMeshes.push(sideClaw);
    bodyGroup.add(sideClaw);
  }

  // High-mount 3rd brake light strip at top of rear fastback glass
  const thirdBrake = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.022, 0.024), materials.taillightLens)
  );
  thirdBrake.position.set(0, 1.30, -0.78);
  taillightMeshes.push(thirdBrake);
  bodyGroup.add(thirdBrake);

  // Rear Honda emblem centered on trunk lid
  const rearBadge = createHondaBadge(materials.chrome, materials.darkTrim);
  rearBadge.position.set(0, 0.80, -2.275);
  rearBadge.rotation.y = Math.PI;
  bodyGroup.add(rearBadge);

  // =========================================================================
  // 16. MERCOSUL LICENSE PLATES (front & rear)
  // =========================================================================
  // Front plate
  const frontPlateFrame = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.415, 0.142, 0.016), materials.darkTrim)
  );
  frontPlateFrame.position.set(0, 0.34, 2.302);
  bodyGroup.add(frontPlateFrame);

  const frontPlate = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(0.395, 0.128), materials.plateMat)
  );
  frontPlate.position.set(0, 0.34, 2.312);
  plateMeshes.push(frontPlate);
  bodyGroup.add(frontPlate);

  // Rear plate (in trunk recess)
  const rearPlateFrame = enableShadows(
    new THREE.Mesh(new THREE.BoxGeometry(0.415, 0.142, 0.016), materials.darkTrim)
  );
  rearPlateFrame.position.set(0, 0.61, -2.274);
  bodyGroup.add(rearPlateFrame);

  const rearPlate = enableShadows(
    new THREE.Mesh(new THREE.PlaneGeometry(0.395, 0.128), materials.plateMat)
  );
  rearPlate.position.set(0, 0.61, -2.284);
  rearPlate.rotation.y = Math.PI;
  plateMeshes.push(rearPlate);
  bodyGroup.add(rearPlate);

  // =========================================================================
  // 17. WHEEL ANCHOR NODES (directly on root, outside bodyGroup)
  // =========================================================================
  const wheelCoords: Array<{ name: string; pos: [number, number, number] }> = [
    { name: 'WheelFL', pos: [trackHalf, wheelRadius, frontAxleZ] },
    { name: 'WheelFR', pos: [-trackHalf, wheelRadius, frontAxleZ] },
    { name: 'WheelRL', pos: [trackHalf, wheelRadius, rearAxleZ] },
    { name: 'WheelRR', pos: [-trackHalf, wheelRadius, rearAxleZ] },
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
    wheelRadius,
    wheelWidth,
  };
}
