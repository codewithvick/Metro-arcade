import * as THREE from 'three';
import {createCustomVehicle, isCustomProceduralCar} from './customVehicles';
import type {ProceduralTextureSet} from './textures';
import type {BoardStyle, CarStyle, PowerUpType, SkinDefinition} from './types';

export interface RunnerCharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftShoeGlow: THREE.Mesh;
  rightShoeGlow: THREE.Mesh;
  backpack: THREE.Group;
  jetpackGroup: THREE.Group;
  jetpackFlames: THREE.Group;
  hoverboard: THREE.Group;
  carMesh: CyberCarRig;
  magnetRing: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  dispose: () => void;
}

export interface CyberCarRig {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  nitroFlames: THREE.Group;
}

export function buildCyberCar(
  carStyle: CarStyle,
  track: <T extends {dispose: () => void}>(item: T) => T,
): CyberCarRig {
  const root = new THREE.Group();
  const wheels: THREE.Mesh[] = [];

  const paintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: carStyle.bodyColor,
      metalness: 0.72,
      roughness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: carStyle.accentColor,
      metalness: 0.85,
      roughness: 0.2,
    }),
  );
  const darkCarbonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.35,
      roughness: 0.65,
    }),
  );
  const canopyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x090d16,
      metalness: 0.2,
      roughness: 0.08,
      clearcoat: 1.0,
    }),
  );
  const glowMat = track(
    new THREE.MeshBasicMaterial({
      color: carStyle.glowColor,
    }),
  );
  const tailGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xef4444,
    }),
  );

  // Lower chassis skirt
  const skirt = new THREE.Mesh(track(new THREE.BoxGeometry(2.05, 0.32, 4.35)), darkCarbonMat);
  skirt.position.set(0, 0.36, 0);
  skirt.castShadow = true;
  root.add(skirt);

  // Main sculpted coupe hull
  const hull = new THREE.Mesh(track(new THREE.BoxGeometry(1.98, 0.48, 4.1)), paintMat);
  hull.position.set(0, 0.68, 0);
  hull.castShadow = true;
  root.add(hull);

  // Racing nose wedge (front faces -Z)
  const nose = new THREE.Mesh(track(new THREE.BoxGeometry(1.88, 0.28, 1.15)), paintMat);
  nose.position.set(0, 0.6, -1.75);
  nose.rotation.x = 0.18;
  root.add(nose);

  // Hood stripe
  const hoodStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.04, 3.8)), accentMat);
  hoodStripe.position.set(0, 0.93, -0.05);
  root.add(hoodStripe);

  // Sleek cockpit cabin
  const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(1.48, 0.46, 1.95)), canopyMat);
  cabin.position.set(0, 1.08, 0.12);
  cabin.castShadow = true;
  root.add(cabin);

  // Rear GT Spoiler Wing
  const wingBlade = new THREE.Mesh(track(new THREE.BoxGeometry(2.08, 0.08, 0.42)), accentMat);
  wingBlade.position.set(0, 1.24, 1.85);
  wingBlade.rotation.x = 0.12;
  root.add(wingBlade);

  const strutGeo = track(new THREE.BoxGeometry(0.1, 0.36, 0.18));
  for (const sx of [-0.62, 0.62]) {
    const strut = new THREE.Mesh(strutGeo, darkCarbonMat);
    strut.position.set(sx, 1.04, 1.85);
    root.add(strut);
  }

  // Headlight LED bar (-Z) & Taillight bar (+Z)
  const headStrip = new THREE.Mesh(track(new THREE.BoxGeometry(1.72, 0.1, 0.1)), glowMat);
  headStrip.position.set(0, 0.64, -2.26);
  root.add(headStrip);

  const tailStrip = new THREE.Mesh(track(new THREE.BoxGeometry(1.76, 0.12, 0.1)), tailGlowMat);
  tailStrip.position.set(0, 0.74, 2.08);
  root.add(tailStrip);

  // 4 Alloy Wheels
  const tireGeo = track(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16));
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = track(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12));
  rimGeo.rotateZ(Math.PI / 2);

  const wheelCoords: Array<[number, number, number]> = [
    [-0.98, 0.36, -1.32],
    [0.98, 0.36, -1.32],
    [-0.98, 0.36, 1.32],
    [0.98, 0.36, 1.32],
  ];
  for (const [wx, wy, wz] of wheelCoords) {
    const wheel = new THREE.Mesh(tireGeo, darkCarbonMat);
    wheel.position.set(wx, wy, wz);
    const rim = new THREE.Mesh(rimGeo, accentMat);
    wheel.add(rim);
    root.add(wheel);
    wheels.push(wheel);
  }

  // Twin Real Fire Nitro Exhaust Plumes (+Z rear)
  const nitroFlames = buildFireNitroPlume(
    [
      [-0.46, 0.46, 2.24],
      [0.46, 0.46, 2.24],
    ],
    1.15,
    track,
  );
  root.add(nitroFlames);

  return {root, wheels, nitroFlames};
}

export function buildFireNitroPlume(
  exhaustPoints: Array<[number, number, number]>,
  scale: number,
  track: <T extends {dispose: () => void}>(item: T) => T,
): THREE.Group {
  const nitroFlames = new THREE.Group();

  const crimsonOuterMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff3b00,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const orangeMidMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff7a00,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const yellowFlameMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.95,
    }),
  );
  const whiteCoreMat = track(new THREE.MeshBasicMaterial({color: 0xffffff}));

  const outerGeo = track(new THREE.ConeGeometry(0.24 * scale, 1.85 * scale, 12));
  outerGeo.rotateX(Math.PI / 2);
  outerGeo.translate(0, 0, 0.92 * scale);

  const midGeo = track(new THREE.ConeGeometry(0.17 * scale, 1.35 * scale, 12));
  midGeo.rotateX(Math.PI / 2);
  midGeo.translate(0, 0, 0.68 * scale);

  const yellowGeo = track(new THREE.ConeGeometry(0.115 * scale, 0.92 * scale, 10));
  yellowGeo.rotateX(Math.PI / 2);
  yellowGeo.translate(0, 0, 0.46 * scale);

  const coreGeo = track(new THREE.ConeGeometry(0.065 * scale, 0.55 * scale, 8));
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 0.28 * scale);

  const ringGeo = track(new THREE.TorusGeometry(0.16 * scale, 0.035 * scale, 8, 16));

  for (const [ex, ey, ez] of exhaustPoints) {
    const nozzle = new THREE.Group();
    nozzle.position.set(ex, ey, ez);

    nozzle.add(new THREE.Mesh(outerGeo, crimsonOuterMat));
    nozzle.add(new THREE.Mesh(midGeo, orangeMidMat));
    nozzle.add(new THREE.Mesh(yellowGeo, yellowFlameMat));
    nozzle.add(new THREE.Mesh(coreGeo, whiteCoreMat));

    const ring = new THREE.Mesh(ringGeo, orangeMidMat);
    ring.position.z = 0.22 * scale;
    nozzle.add(ring);

    nitroFlames.add(nozzle);
  }

  return nitroFlames;
}

export function buildTankCar(
  carStyle: CarStyle,
  track: <T extends {dispose: () => void}>(item: T) => T,
): CyberCarRig {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  // Rich metallic PBR armor palette (avoid flat pitch-black slabs)
  const hullColor = new THREE.Color(carStyle.bodyColor);
  const darkHullColor = hullColor.clone().multiplyScalar(0.72);
  if (darkHullColor.r + darkHullColor.g + darkHullColor.b < 0.25) {
    hullColor.setHex(0x4b5868);
    darkHullColor.setHex(0x333e4c);
  }

  const armorMat = track(
    new THREE.MeshPhysicalMaterial({
      color: hullColor,
      metalness: 0.58,
      roughness: 0.36,
      clearcoat: 0.45,
      clearcoatRoughness: 0.36,
    }),
  );
  const armorDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: darkHullColor,
      metalness: 0.62,
      roughness: 0.42,
    }),
  );
  const rubberTrackMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2b313a,
      metalness: 0.14,
      roughness: 0.85,
    }),
  );
  const gunmetalMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x64748b,
      metalness: 0.82,
      roughness: 0.28,
      clearcoat: 0.3,
    }),
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe3ee,
      metalness: 0.86,
      roughness: 0.24,
    }),
  );
  const accentMat = track(
    new THREE.MeshPhysicalMaterial({
      color: carStyle.accentColor,
      metalness: 0.65,
      roughness: 0.28,
      clearcoat: 0.7,
    }),
  );
  const opticMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.15,
      roughness: 0.12,
    }),
  );
  const headLightMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 1.4,
      roughness: 0.15,
    }),
  );
  const tailMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    }),
  );

  // Sloped Main Battle Tank Hull Profile (extruded along X axis)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.72, 0.26); // front lower glacis bottom
  hullShape.lineTo(-2.22, 0.74); // sharp front nose beak (-Z)
  hullShape.lineTo(-1.35, 1.06); // sloped upper glacis
  hullShape.lineTo(1.55, 1.06); // roof deck
  hullShape.lineTo(2.12, 0.94); // rear engine deck slope
  hullShape.lineTo(2.05, 0.42); // rear lower hull
  hullShape.lineTo(1.62, 0.26);
  hullShape.closePath();

  const hullGeo = track(
    new THREE.ExtrudeGeometry(hullShape, {
      depth: 1.88,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    }),
  );
  hullGeo.translate(0, 0, -0.94);
  hullGeo.rotateY(-Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, armorMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  root.add(hullMesh);

  // Front Dozer / Reactive Armor Wedge Bricks
  for (let i = -2; i <= 2; i++) {
    const era = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.34, 0.1, 0.26)),
      i % 2 === 0 ? armorDarkMat : accentMat,
    );
    era.position.set(i * 0.37, 0.92, -1.78);
    era.rotation.x = 0.35;
    era.castShadow = true;
    root.add(era);
  }

  // Front Driver Periscope Visor Slot
  const driverHatch = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.46, 0.08, 0.28)),
    gunmetalMat,
  );
  driverHatch.position.set(0, 1.08, -1.24);
  root.add(driverHatch);
  const driverOptic = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.36, 0.045, 0.06)),
    opticMat,
  );
  driverOptic.position.set(0, 1.085, -1.39);
  root.add(driverOptic);

  // Rounded Stadium-Profile Rubber Track Belts + Spoked Road Wheels + Side ERA Skirts
  const beltShape = new THREE.Shape();
  const rBel = 0.34;
  beltShape.absarc(-1.72, 0.36, rBel, Math.PI * 0.5, Math.PI * 1.5, false);
  beltShape.lineTo(1.72, 0.36 - rBel);
  beltShape.absarc(1.72, 0.36, rBel, -Math.PI * 0.5, Math.PI * 0.5, false);
  beltShape.closePath();

  const beltHole = new THREE.Path();
  const rIn = 0.26;
  beltHole.absarc(-1.72, 0.36, rIn, Math.PI * 0.5, Math.PI * 1.5, false);
  beltHole.lineTo(1.72, 0.36 - rIn);
  beltHole.absarc(1.72, 0.36, rIn, -Math.PI * 0.5, Math.PI * 0.5, false);
  beltHole.closePath();
  beltShape.holes.push(beltHole);

  const beltGeo = track(
    new THREE.ExtrudeGeometry(beltShape, {
      depth: 0.48,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
      curveSegments: 16,
    }),
  );
  beltGeo.translate(0, 0, -0.24);
  beltGeo.rotateY(-Math.PI / 2);

  const roadRimGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.44, 16));
  roadRimGeo.rotateZ(Math.PI / 2);
  const roadHubGeo = track(new THREE.CylinderGeometry(0.11, 0.11, 0.48, 12));
  roadHubGeo.rotateZ(Math.PI / 2);
  const boltGeo = track(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6));
  boltGeo.rotateZ(Math.PI / 2);

  for (const side of [-1, 1]) {
    const trackX = side * 1.09;
    const belt = new THREE.Mesh(beltGeo, rubberTrackMat);
    belt.position.set(trackX, 0.0, 0);
    belt.castShadow = true;
    belt.receiveShadow = true;
    root.add(belt);

    // Individual rubber grouser tread ribs along top & bottom runs
    for (let ti = 0; ti < 10; ti++) {
      const tz = -1.55 + ti * 0.345;
      const rib = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.5, 0.04, 0.09)),
        gunmetalMat,
      );
      rib.position.set(trackX, 0.72, tz);
      root.add(rib);
    }

    // 6 Road Wheels + Drive Sprocket / Idler with spinning hubs & bolt details
    for (let wi = 0; wi < 6; wi++) {
      const wz = -1.68 + wi * 0.672;
      const wg = new THREE.Group();
      wg.position.set(trackX, 0.34, wz);
      const rim = new THREE.Mesh(roadRimGeo, gunmetalMat);
      const hub = new THREE.Mesh(roadHubGeo, wi === 0 || wi === 5 ? accentMat : armorMat);
      wg.add(rim, hub);
      for (let bi = 0; bi < 4; bi++) {
        const ang = (bi / 4) * Math.PI * 2;
        const bolt = new THREE.Mesh(boltGeo, steelMat);
        bolt.position.set(0, Math.sin(ang) * 0.145, Math.cos(ang) * 0.145);
        wg.add(bolt);
      }
      root.add(wg);
      wheels.push(wg);
    }

    // Upper armored reactive side skirts (segmented panels)
    for (let si = 0; si < 5; si++) {
      const sz = -1.5 + si * 0.75;
      const skirt = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.11, 0.36, 0.69)),
        si === 0 ? accentMat : armorMat,
      );
      skirt.position.set(side * 1.36, 0.74, sz);
      skirt.castShadow = true;
      root.add(skirt);

      const panelTrim = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.03, 0.06, 0.56)),
        gunmetalMat,
      );
      panelTrim.position.set(side * 1.415, 0.66, sz);
      root.add(panelTrim);
    }

    // Recessed Tactical Headlight Housings + Guard Brush Bars
    const lampBox = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.32, 0.15, 0.14)),
      gunmetalMat,
    );
    lampBox.position.set(side * 0.92, 0.98, -1.96);
    root.add(lampBox);
    const lamp = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.24, 0.08, 0.04)),
      headLightMat,
    );
    lamp.position.set(side * 0.92, 0.98, -2.035);
    root.add(lamp);

    // Armored fender tow hooks
    const hook = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.065, 0.018, 8, 12)),
      steelMat,
    );
    hook.rotation.y = Math.PI / 2;
    hook.position.set(side * 0.65, 0.6, -2.18);
    root.add(hook);
  }

  // Rear Engine Louver Deck Grille & Bustle Stowage Rack
  const grilleDeck = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.42, 0.05, 0.78)),
    gunmetalMat,
  );
  grilleDeck.position.set(0, 1.07, 1.36);
  root.add(grilleDeck);
  for (let li = 0; li < 6; li++) {
    const slat = new THREE.Mesh(
      track(new THREE.BoxGeometry(1.32, 0.025, 0.05)),
      rubberTrackMat,
    );
    slat.position.set(0, 1.095, 1.06 + li * 0.12);
    root.add(slat);
  }

  // --- Angled Modern MBT Rotating Turret ---
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 1.12, 0.1);
  root.add(turretGroup);

  const turretShape = new THREE.Shape();
  turretShape.moveTo(-0.82, 0.0);
  turretShape.lineTo(-1.12, 0.28); // sloped composite arrowhead cheeks
  turretShape.lineTo(-0.62, 0.56);
  turretShape.lineTo(0.88, 0.56);
  turretShape.lineTo(1.24, 0.34); // rear bustle
  turretShape.lineTo(1.12, 0.0);
  turretShape.closePath();

  const turretGeo = track(
    new THREE.ExtrudeGeometry(turretShape, {
      depth: 1.56,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.05,
      bevelSegments: 2,
    }),
  );
  turretGeo.translate(0, 0, -0.78);
  turretGeo.rotateY(-Math.PI / 2);
  const turretMesh = new THREE.Mesh(turretGeo, armorMat);
  turretMesh.castShadow = true;
  turretMesh.receiveShadow = true;
  turretGroup.add(turretMesh);

  // Turret Roof Armor Plate & Rear Stowage Basket
  const roofPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.26, 0.08, 1.48)),
    armorDarkMat,
  );
  roofPlate.position.set(0, 0.58, 0.12);
  turretGroup.add(roofPlate);

  const bustleRack = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.38, 0.24, 0.42)),
    gunmetalMat,
  );
  bustleRack.position.set(0, 0.38, 1.24);
  turretGroup.add(bustleRack);

  // Side Turret Smoke Grenade Discharger Pods (4 tubes per side)
  for (const side of [-1, 1]) {
    const podBracket = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 0.16, 0.28)),
      gunmetalMat,
    );
    podBracket.position.set(side * 0.88, 0.32, -0.35);
    turretGroup.add(podBracket);
    for (let s = 0; s < 3; s++) {
      const tube = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.036, 0.036, 0.22, 10)),
        steelMat,
      );
      tube.position.set(side * 0.94, 0.35 + (s === 1 ? 0.06 : 0), -0.45 + s * 0.09);
      tube.rotation.x = -0.65;
      tube.rotation.z = side * -0.25;
      turretGroup.add(tube);
    }

    // Cheek accent stripe
    const stripe = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 0.09, 0.95)),
      accentMat,
    );
    stripe.position.set(side * 0.84, 0.26, 0.22);
    turretGroup.add(stripe);
  }

  // Commander Cupola, Thermal Sight Pod & Whip Antenna
  const cupola = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.28, 0.32, 0.18, 16)),
    gunmetalMat,
  );
  cupola.position.set(-0.34, 0.66, 0.28);
  turretGroup.add(cupola);

  const sightBox = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.22, 0.32)),
    armorDarkMat,
  );
  sightBox.position.set(0.38, 0.69, -0.28);
  turretGroup.add(sightBox);
  const sightGlass = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.24, 0.12, 0.04)),
    opticMat,
  );
  sightGlass.position.set(0.38, 0.69, -0.445);
  turretGroup.add(sightGlass);

  const antenna = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.012, 0.02, 1.35, 8)),
    steelMat,
  );
  antenna.position.set(-0.56, 1.22, 0.92);
  antenna.rotation.x = 0.08;
  turretGroup.add(antenna);

  // Coaxial heavy machine gun mount beside cannon
  const coax = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.028, 0.032, 0.72, 10)),
    gunmetalMat,
  );
  coax.rotation.x = Math.PI / 2;
  coax.position.set(0.34, 0.26, -1.25);
  turretGroup.add(coax);

  // --- Tapered 120mm Smoothbore Main Cannon + Bore Evacuator + Slotted Muzzle Brake ---
  const mantlet = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.56, 0.38, 0.44)),
    gunmetalMat,
  );
  mantlet.position.set(0, 0.25, -1.06);
  mantlet.castShadow = true;
  turretGroup.add(mantlet);

  const barrel = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.082, 0.118, 2.38, 18)),
    armorDarkMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.26, -2.26);
  barrel.castShadow = true;
  turretGroup.add(barrel);

  // Cylindrical fume extractor / bore evacuator mid-barrel
  const evacuator = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.132, 0.132, 0.56, 18)),
    gunmetalMat,
  );
  evacuator.rotation.x = Math.PI / 2;
  evacuator.position.set(0, 0.26, -2.06);
  turretGroup.add(evacuator);

  const evacBand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.136, 0.136, 0.06, 18)),
    accentMat,
  );
  evacBand.rotation.x = Math.PI / 2;
  evacBand.position.set(0, 0.26, -1.86);
  turretGroup.add(evacBand);

  // Slotted cylindrical muzzle reference sensor & brake
  const muzzle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.112, 0.102, 0.32, 16)),
    steelMat,
  );
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.26, -3.44);
  turretGroup.add(muzzle);

  const boreCap = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.072, 0.072, 0.05, 14)),
    rubberTrackMat,
  );
  boreCap.rotation.x = Math.PI / 2;
  boreCap.position.set(0, 0.26, -3.59);
  turretGroup.add(boreCap);

  // --- Rear Tail Lights & Twin Brushed Turbine Exhaust Pods (+Z Rear) ---
  for (const side of [-1, 1]) {
    const tail = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.42, 0.09, 0.08)),
      tailMat,
    );
    tail.position.set(side * 0.68, 0.92, 2.13);
    root.add(tail);

    const pod = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.2, 0.24, 0.56, 16)),
      gunmetalMat,
    );
    pod.rotation.x = Math.PI / 2;
    pod.position.set(side * 0.54, 0.66, 2.16);
    root.add(pod);

    const nozzleRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.19, 0.028, 10, 18)),
      steelMat,
    );
    nozzleRim.position.set(side * 0.54, 0.66, 2.43);
    root.add(nozzleRim);
  }

  // Twin Blazing Real Fire Nitro Exhaust Plumes
  const nitroFlames = buildFireNitroPlume(
    [
      [-0.54, 0.66, 2.46],
      [0.54, 0.66, 2.46],
    ],
    1.25,
    track,
  );
  root.add(nitroFlames);

  return {root, wheels, nitroFlames};
}

export function buildHoverboardMesh(
  boardStyle: BoardStyle,
  track: <T extends {dispose: () => void}>(item: T) => T,
): THREE.Group {
  const hoverboard = new THREE.Group();

  const deckShape = new THREE.Shape();
  deckShape.moveTo(-0.32, -0.95);
  deckShape.quadraticCurveTo(0, -1.25, 0.32, -0.95);
  deckShape.lineTo(0.32, 0.95);
  deckShape.quadraticCurveTo(0, 1.2, -0.32, 0.95);
  deckShape.closePath();

  const deckGeo = track(
    new THREE.ExtrudeGeometry(deckShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    }),
  );
  deckGeo.rotateX(Math.PI / 2);

  const boardMat = track(
    new THREE.MeshStandardMaterial({
      color: boardStyle.deckColor,
      roughness: 0.25,
      metalness: boardStyle.metalness,
    }),
  );
  const boardMesh = new THREE.Mesh(deckGeo, boardMat);
  boardMesh.castShadow = true;
  hoverboard.add(boardMesh);

  const boardStripeMat = track(
    new THREE.MeshStandardMaterial({
      color: boardStyle.stripeColor,
      emissive: boardStyle.stripeColor,
      emissiveIntensity: 0.55,
      roughness: 0.22,
      metalness: 0.6,
    }),
  );
  const boardStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.04, 1.75)), boardStripeMat);
  boardStripe.position.y = 0.025;
  hoverboard.add(boardStripe);

  const underGlowMat = track(new THREE.MeshBasicMaterial({color: boardStyle.glowColor}));
  for (const zPos of [-0.65, 0.65]) {
    const pad = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 0.05, 12)), underGlowMat);
    pad.position.set(0, -0.09, zPos);
    hoverboard.add(pad);
  }

  return hoverboard;
}

export function buildRunnerCharacter(
  skin: SkinDefinition,
  boardStyle: BoardStyle,
  carStyle: CarStyle,
  contactShadowTex: THREE.Texture,
): RunnerCharacterRig {
  const disposables: Array<{dispose: () => void}> = [];
  const track = <T extends {dispose: () => void}>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();

  const shadowGeo = track(new THREE.PlaneGeometry(1.45, 1.45));
  const shadowMat = track(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  root.add(shadowDisc);

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.92;
  root.add(bodyPivot);

  const jacketMat = track(
    new THREE.MeshStandardMaterial({
      color: skin.primaryColor,
      roughness: skin.roughness,
      metalness: skin.metalness,
    }),
  );
  const secondaryMat = track(
    new THREE.MeshStandardMaterial({
      color: skin.secondaryColor,
      roughness: Math.max(0.16, skin.roughness - 0.25),
      metalness: Math.min(0.92, skin.metalness + 0.3),
    }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: skin.accentColor,
      roughness: 0.22,
      metalness: 0.65,
      emissive: new THREE.Color(skin.emissiveAccent),
      emissiveIntensity: 0.95,
    }),
  );
  const pantsMat = track(
    new THREE.MeshStandardMaterial({
      color: skin.pantsColor,
      roughness: 0.8,
      metalness: 0.08,
    }),
  );
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: skin.skinTone,
      roughness: 0.62,
      metalness: 0.02,
    }),
  );
  const shoeMat = track(
    new THREE.MeshStandardMaterial({
      color: skin.shoeColor,
      roughness: 0.32,
      metalness: 0.25,
    }),
  );
  const darkTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.38,
    }),
  );

  // 1. Torso & Arcane Cyberpunk Coat/Armor
  const torso = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.66, 0.32)), jacketMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Glowing Hex-Core on chest
  const hexCore = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.11, 0)), accentMat);
  hexCore.position.set(0, 0.36, -0.17);
  bodyPivot.add(hexCore);

  // Collar & Trim
  const chestTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.1, 0.35)), secondaryMat);
  chestTrim.position.y = 0.56;
  bodyPivot.add(chestTrim);

  const belt = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.09, 0.34)), darkTrimMat);
  belt.position.y = -0.01;
  bodyPivot.add(belt);

  // Optional Shoulder Pauldrons (Arcane Fighter / Herald silhouettes)
  if (skin.hasPauldrons) {
    const pauldronGeo = track(new THREE.BoxGeometry(0.26, 0.18, 0.36));
    for (const side of [-1, 1]) {
      const p = new THREE.Mesh(pauldronGeo, secondaryMat);
      p.position.set(side * 0.39, 0.54, 0);
      p.rotation.z = side * -0.22;
      p.castShadow = true;
      bodyPivot.add(p);
    }
  }

  // 2. Hex-Tech Backpack (procedural character pack)
  const backpack = new THREE.Group();
  backpack.position.set(0, 0.32, 0.25);
  bodyPivot.add(backpack);

  const packBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.5, 0.22)), secondaryMat);
  packBody.castShadow = true;
  backpack.add(packBody);

  const thrusterGeo = track(new THREE.CylinderGeometry(0.065, 0.09, 0.26, 12));
  for (const sx of [-0.13, 0.13]) {
    const t = new THREE.Mesh(thrusterGeo, darkTrimMat);
    t.position.set(sx, -0.15, 0.06);
    backpack.add(t);
  }
  const coreRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.11, 0.03, 8, 16)), accentMat);
  coreRing.position.set(0, 0.07, 0.12);
  backpack.add(coreRing);

  // Standalone 3D Dual-Turbine Sky Jetpack (mounted directly on root so GLTF & procedural runners both show it)
  const jetpackGroup = new THREE.Group();
  jetpackGroup.position.set(0, 1.22, 0.18);
  jetpackGroup.visible = false;
  root.add(jetpackGroup);

  const jpWhiteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.24,
      metalness: 0.55,
    }),
  );
  const jpCobaltMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.22,
      metalness: 0.72,
    }),
  );
  const jpDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.42,
      metalness: 0.65,
    }),
  );
  const jpGlowMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));

  const jpHarness = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.44, 0.16)), jpDarkMat);
  jpHarness.position.set(0, 0.04, 0.05);
  jpHarness.castShadow = true;
  jetpackGroup.add(jpHarness);

  const jpCoreBadge = new THREE.Mesh(track(new THREE.TorusGeometry(0.12, 0.035, 8, 18)), jpGlowMat);
  jpCoreBadge.position.set(0, 0.08, 0.15);
  jetpackGroup.add(jpCoreBadge);

  const jpTankGeo = track(new THREE.CylinderGeometry(0.115, 0.135, 0.58, 14));
  const jpCapGeo = track(new THREE.ConeGeometry(0.115, 0.18, 12));
  const jpNozzleGeo = track(new THREE.CylinderGeometry(0.085, 0.125, 0.18, 12));
  const jpWingGeo = track(new THREE.BoxGeometry(0.32, 0.06, 0.24));

  for (const side of [-1, 1]) {
    const tx = side * 0.19;
    const tank = new THREE.Mesh(jpTankGeo, jpWhiteMat);
    tank.position.set(tx, 0.04, 0.1);
    tank.castShadow = true;
    jetpackGroup.add(tank);

    const band = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.128, 0.128, 0.12, 14)),
      jpCobaltMat,
    );
    band.position.set(tx, 0.12, 0.1);
    jetpackGroup.add(band);

    const cap = new THREE.Mesh(jpCapGeo, jpCobaltMat);
    cap.position.set(tx, 0.42, 0.1);
    jetpackGroup.add(cap);

    const nozzle = new THREE.Mesh(jpNozzleGeo, jpDarkMat);
    nozzle.position.set(tx, -0.3, 0.1);
    jetpackGroup.add(nozzle);

    const wing = new THREE.Mesh(jpWingGeo, jpCobaltMat);
    wing.position.set(side * 0.36, 0.14, 0.12);
    wing.rotation.z = side * -0.28;
    wing.rotation.y = side * 0.22;
    jetpackGroup.add(wing);
  }

  // Blazing Real Fire Nitro Thruster Plumes angled down & backward behind runner
  const jetpackFlames = buildFireNitroPlume(
    [
      [-0.19, -0.36, 0.12],
      [0.19, -0.36, 0.12],
    ],
    0.78,
    track,
  );
  jetpackFlames.rotation.x = Math.PI * 0.36;
  jetpackFlames.position.set(0, -0.1, 0.24);
  jetpackFlames.visible = false;
  jetpackGroup.add(jetpackFlames);

  // 3. Head + Arcane Cyberpunk Headgear
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.72, 0);
  bodyPivot.add(headGroup);

  const headMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 0.4, 0.4)), skinMat);
  headMesh.position.y = 0.14;
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  const eyeGeo = track(new THREE.BoxGeometry(0.07, 0.065, 0.03));
  for (const ex of [-0.09, 0.09]) {
    const eye = new THREE.Mesh(eyeGeo, accentMat);
    eye.position.set(ex, 0.16, -0.2);
    headGroup.add(eye);
  }

  if (skin.headgear === 'rebel') {
    // Twin vibrant cyberpunk braids + glowing goggles on forehead
    const hairTop = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.16, 0.44)), accentMat);
    hairTop.position.set(0, 0.34, 0.02);
    headGroup.add(hairTop);
    const braidGeo = track(new THREE.BoxGeometry(0.11, 0.62, 0.12));
    for (const bx of [-0.24, 0.24]) {
      const braid = new THREE.Mesh(braidGeo, accentMat);
      braid.position.set(bx, 0.04, 0.14);
      braid.rotation.z = bx < 0 ? 0.15 : -0.15;
      headGroup.add(braid);
    }
    const goggles = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.1, 0.12)), secondaryMat);
    goggles.position.set(0, 0.27, -0.18);
    headGroup.add(goggles);
  } else if (skin.headgear === 'brawler') {
    // Swept undercut crest + scarred cheek guard
    const crest = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.18, 0.46)), secondaryMat);
    crest.position.set(0, 0.34, 0.02);
    crest.rotation.x = -0.12;
    headGroup.add(crest);
    const guard = new THREE.Mesh(track(new THREE.BoxGeometry(0.43, 0.14, 0.42)), darkTrimMat);
    guard.position.set(0, 0.02, 0.01);
    headGroup.add(guard);
  } else if (skin.headgear === 'chrono') {
    // White street-mask + high-collar hood
    const hood = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.26, 0.46)), jacketMat);
    hood.position.set(0, 0.29, 0.03);
    headGroup.add(hood);
    const mask = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.16, 0.1)), track(new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.3})));
    mask.position.set(0, 0.04, -0.19);
    headGroup.add(mask);
  } else if (skin.headgear === 'enforcer') {
    // Peaked brass-rimmed enforcer cap + sapphire targeting scope
    const cap = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.17, 0.45)), jacketMat);
    cap.position.set(0, 0.35, 0.02);
    headGroup.add(cap);
    const brim = new THREE.Mesh(track(new THREE.BoxGeometry(0.44, 0.05, 0.24)), secondaryMat);
    brim.position.set(0, 0.28, -0.25);
    headGroup.add(brim);
    const scope = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.06, 0.14, 10)), accentMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0.11, 0.16, -0.22);
    headGroup.add(scope);
  } else if (skin.headgear === 'automaton') {
    // Brushed metal split mask + arcane halo
    const cowl = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.45, 0.45)), jacketMat);
    cowl.position.set(0, 0.16, 0);
    headGroup.add(cowl);
    const visorBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.1, 0.08)), accentMat);
    visorBar.position.set(0, 0.18, -0.21);
    headGroup.add(visorBar);
    const halo = new THREE.Mesh(track(new THREE.TorusGeometry(0.3, 0.03, 8, 20)), secondaryMat);
    halo.position.set(0, 0.35, 0.12);
    headGroup.add(halo);
  } else {
    // Sovereign golden circlet + glowing halo
    const crown = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.22, 0.12, 8)), secondaryMat);
    crown.position.set(0, 0.39, 0);
    headGroup.add(crown);
    const crestGem = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.07, 0)), accentMat);
    crestGem.position.set(0, 0.42, -0.2);
    headGroup.add(crestGem);
  }

  // 4. Arms + Optional Hex Gauntlets
  const buildArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.39, 0.52, 0);
    const sleeve = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.44, 0.18)), jacketMat);
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    if (skin.hasGauntlets) {
      const gauntlet = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.28, 0.3)), secondaryMat);
      gauntlet.position.y = -0.44;
      gauntlet.castShadow = true;
      pivot.add(gauntlet);
      const glowKnuckle = new THREE.Mesh(track(new THREE.BoxGeometry(0.29, 0.09, 0.1)), accentMat);
      glowKnuckle.position.set(0, -0.46, -0.12);
      pivot.add(glowKnuckle);
    } else {
      const hand = new THREE.Mesh(track(new THREE.BoxGeometry(0.15, 0.14, 0.15)), skinMat);
      hand.position.y = -0.46;
      pivot.add(hand);
    }

    bodyPivot.add(pivot);
    return pivot;
  };
  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);

  // 5. Legs & Boots
  const buildLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.15, -0.02, 0);

    const thigh = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.62, 0.22)), pantsMat);
    thigh.position.y = -0.34;
    thigh.castShadow = true;
    pivot.add(thigh);

    const sneakerBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.18, 0.36)), shoeMat);
    sneakerBody.position.set(0, -0.74, -0.05);
    sneakerBody.castShadow = true;
    pivot.add(sneakerBody);

    const sole = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.06, 0.38)), darkTrimMat);
    sole.position.set(0, -0.86, -0.05);
    pivot.add(sole);

    bodyPivot.add(pivot);
    return pivot;
  };
  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);

  // Standalone Kinetic Boot Glow Rings (mounted on root so both GLTF & procedural runners show them)
  const bootGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  const bootRingGeo = track(new THREE.TorusGeometry(0.22, 0.045, 8, 20));
  const leftShoeGlow = new THREE.Mesh(bootRingGeo, bootGlowMat);
  leftShoeGlow.rotation.x = Math.PI / 2;
  leftShoeGlow.position.set(-0.18, 0.12, 0);
  leftShoeGlow.visible = false;
  root.add(leftShoeGlow);

  const rightShoeGlow = new THREE.Mesh(bootRingGeo, bootGlowMat);
  rightShoeGlow.rotation.x = Math.PI / 2;
  rightShoeGlow.position.set(0.18, 0.12, 0);
  rightShoeGlow.visible = false;
  root.add(rightShoeGlow);

  // 6. Hoverboard
  const hoverboard = buildHoverboardMesh(boardStyle, track);
  hoverboard.visible = false;
  hoverboard.position.set(0, 0.16, 0);
  root.add(hoverboard);

  // 7. Getaway Cyber-Car / Tank / Custom Vehicle (attached to root, hidden unless in Car Getaway mode)
  const carMesh = (() => {
    if (carStyle.modelId === 'tank') return buildTankCar(carStyle, track);
    if (isCustomProceduralCar(carStyle.modelId)) {
      const inst = createCustomVehicle(carStyle);
      const flamesGroup = new THREE.Group();
      inst.nitroFlames.forEach((f) => {
        f.parent?.remove(f);
        flamesGroup.add(f);
      });
      inst.root.add(flamesGroup);
      return {root: inst.root, wheels: inst.wheels, nitroFlames: flamesGroup};
    }
    return buildCyberCar(carStyle, track);
  })();
  carMesh.root.visible = false;
  root.add(carMesh.root);

  // 8. Magnet Aura Ring (mounted on root so both GLTF & procedural runners display it)
  const magnetRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  const magnetRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.82, 0.045, 8, 28)), magnetRingMat);
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.y = 1.05;
  magnetRing.visible = false;
  root.add(magnetRing);

  return {
    root,
    bodyPivot,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    leftShoeGlow,
    rightShoeGlow,
    backpack,
    jetpackGroup,
    jetpackFlames,
    hoverboard,
    carMesh,
    magnetRing,
    shadowDisc,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

export function buildSubwayTrain(
  variant: 0 | 1 | 2,
  hasRamp: boolean,
  textures: ProceduralTextureSet,
  sharedDisposables: Array<{dispose: () => void}>,
): THREE.Group {
  const track = <T extends {dispose: () => void}>(item: T): T => {
    sharedDisposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const sideTex =
    variant === 0
      ? textures.trainSideBlue
      : variant === 1
        ? textures.trainSideCrimson
        : textures.trainSideAmber;

  const sideMat = track(
    new THREE.MeshStandardMaterial({
      map: sideTex,
      roughness: 0.35,
      metalness: 0.55,
    }),
  );
  const roofMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.42,
      metalness: 0.48,
    }),
  );
  const frontMat = track(
    new THREE.MeshStandardMaterial({
      color: variant === 0 ? 0x2563eb : variant === 1 ? 0xdc2626 : 0x059669,
      roughness: 0.28,
      metalness: 0.45,
    }),
  );
  const glassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x090d16,
      roughness: 0.12,
      metalness: 0.85,
    }),
  );
  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.72,
      metalness: 0.4,
    }),
  );
  const headlightMat = track(new THREE.MeshBasicMaterial({color: 0xf8fafc}));

  const length = 14;
  const width = 2.24;
  const bodyHeight = 2.85;

  const chassis = new THREE.Mesh(
    track(new THREE.BoxGeometry(width * 0.9, 0.36, length * 0.96)),
    darkMetalMat,
  );
  chassis.position.set(0, 0.24, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  group.add(chassis);

  // 3D Bogie Trucks & Rotating-Style Steel Wheels
  const bogieWheelGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 14));
  bogieWheelGeo.rotateZ(Math.PI / 2);
  const wheelRimMat = track(
    new THREE.MeshStandardMaterial({color: 0x94a3b8, roughness: 0.28, metalness: 0.88}),
  );
  for (const bogieZ of [-4.6, 0, 4.6]) {
    const truck = new THREE.Mesh(track(new THREE.BoxGeometry(2.02, 0.22, 1.85)), darkMetalMat);
    truck.position.set(0, 0.24, bogieZ);
    group.add(truck);
    for (const sideX of [-1.02, 1.02]) {
      for (const axleOff of [-0.55, 0.55]) {
        const wheel = new THREE.Mesh(bogieWheelGeo, wheelRimMat);
        wheel.position.set(sideX, 0.28, bogieZ + axleOff);
        group.add(wheel);
      }
    }
  }

  const body = new THREE.Mesh(
    track(new THREE.BoxGeometry(width, bodyHeight, length)),
    [sideMat, sideMat, roofMat, darkMetalMat, frontMat, frontMat],
  );
  body.position.set(0, 0.38 + bodyHeight / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // Sculpted 3D Nose Cowl + Glowing Route Header (+Z front facing oncoming player)
  const noseCowl = new THREE.Mesh(
    track(new THREE.BoxGeometry(width * 0.94, 1.25, 0.55)),
    frontMat,
  );
  noseCowl.position.set(0, 1.08, length / 2 + 0.2);
  noseCowl.rotation.x = -0.14;
  group.add(noseCowl);

  const routeSignMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));
  const routeHeader = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.24, 0.14)), routeSignMat);
  routeHeader.position.set(0, 2.95, length / 2 + 0.04);
  group.add(routeHeader);

  // 3D Roof HVAC Pods & Articulated Pantograph Frame
  const hvacGeo = track(new THREE.BoxGeometry(1.36, 0.24, 2.2));
  for (const zOff of [-4.2, 4.2]) {
    const hvac = new THREE.Mesh(hvacGeo, darkMetalMat);
    hvac.position.set(0, 3.35, zOff);
    group.add(hvac);
  }
  const pantoBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.12, 1.2)), darkMetalMat);
  pantoBase.position.set(0, 3.3, 0);
  group.add(pantoBase);
  const pantoArmGeo = track(new THREE.BoxGeometry(0.08, 0.72, 0.08));
  for (const px of [-0.36, 0.36]) {
    const arm = new THREE.Mesh(pantoArmGeo, wheelRimMat);
    arm.position.set(px, 3.6, -0.12);
    arm.rotation.x = 0.42;
    group.add(arm);
  }
  const pantoShoe = new THREE.Mesh(track(new THREE.BoxGeometry(1.45, 0.08, 0.16)), routeSignMat);
  pantoShoe.position.set(0, 3.92, -0.25);
  group.add(pantoShoe);

  // Side 3D Door Frame Ribs
  const ribGeo = track(new THREE.BoxGeometry(2.3, 2.2, 0.12));
  for (const dz of [-4.8, -1.6, 1.6, 4.8]) {
    const rib = new THREE.Mesh(ribGeo, darkMetalMat);
    rib.position.set(0, 1.62, dz);
    group.add(rib);
  }

  const windshield = new THREE.Mesh(track(new THREE.BoxGeometry(1.68, 0.92, 0.14)), glassMat);
  windshield.position.set(0, 2.22, length / 2 + 0.04);
  group.add(windshield);

  const bumper = new THREE.Mesh(track(new THREE.BoxGeometry(2.32, 0.34, 0.48)), darkMetalMat);
  bumper.position.set(0, 0.48, length / 2 + 0.22);
  group.add(bumper);

  const lampGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 12));
  lampGeo.rotateX(Math.PI / 2);
  for (const xOff of [-0.68, 0.68]) {
    const lamp = new THREE.Mesh(lampGeo, headlightMat);
    lamp.position.set(xOff, 0.98, length / 2 + 0.32);
    group.add(lamp);
  }

  if (hasRamp) {
    const rampLength = 4.6;
    const rampSlopeAngle = Math.atan2(3.15, rampLength);
    const rampHyp = Math.hypot(3.15, rampLength);

    const rampDeckMat = track(
      new THREE.MeshStandardMaterial({
        map: textures.barrierStripes,
        roughness: 0.48,
        metalness: 0.22,
      }),
    );

    // +rampSlopeAngle puts z=+rampHyp/2 (facing player) at ground y~0 and z=-rampHyp/2 at train roof y~3.15
    const rampDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.2, rampHyp)), rampDeckMat);
    rampDeck.position.set(0, 1.58, length / 2 + rampLength / 2);
    rampDeck.rotation.x = rampSlopeAngle;
    rampDeck.castShadow = true;
    rampDeck.receiveShadow = true;
    group.add(rampDeck);

    const railGeo = track(new THREE.BoxGeometry(0.12, 0.32, rampHyp));
    for (const xOff of [-1.05, 1.05]) {
      const sideRail = new THREE.Mesh(railGeo, darkMetalMat);
      sideRail.position.set(xOff, 1.72, length / 2 + rampLength / 2);
      sideRail.rotation.x = rampSlopeAngle;
      group.add(sideRail);
    }

    const rampChevronMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));
    for (const frac of [0.22, 0.5, 0.78]) {
      const stepY = 0.22 + frac * 2.95;
      const stepZ = length / 2 + rampLength * (1 - frac);
      const bar = new THREE.Mesh(track(new THREE.BoxGeometry(1.55, 0.08, 0.28)), rampChevronMat);
      bar.position.set(0, stepY, stepZ);
      bar.rotation.x = rampSlopeAngle;
      group.add(bar);
    }
  }

  return group;
}

export function buildBarrier(
  type: 'low' | 'high' | 'tall',
  textures: ProceduralTextureSet,
  sharedDisposables: Array<{dispose: () => void}>,
): THREE.Group {
  const track = <T extends {dispose: () => void}>(item: T): T => {
    sharedDisposables.push(item);
    return item;
  };

  const group = new THREE.Group();
  const stripeMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.barrierStripes,
      roughness: 0.45,
      metalness: 0.15,
    }),
  );
  const concreteMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.88,
      metalness: 0.05,
    }),
  );
  const steelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.72,
    }),
  );

  const footGeo = track(new THREE.BoxGeometry(0.36, 0.24, 0.7));
  for (const xOff of [-0.95, 0.95]) {
    const foot = new THREE.Mesh(footGeo, concreteMat);
    foot.position.set(xOff, 0.12, 0);
    foot.castShadow = true;
    group.add(foot);
  }

  if (type === 'low') {
    const legGeo = track(new THREE.BoxGeometry(0.14, 0.95, 0.14));
    for (const xOff of [-0.95, 0.95]) {
      const leg = new THREE.Mesh(legGeo, steelMat);
      leg.position.set(xOff, 0.55, 0);
      group.add(leg);
    }
    const bar = new THREE.Mesh(track(new THREE.BoxGeometry(2.3, 0.42, 0.18)), stripeMat);
    bar.position.set(0, 0.86, 0);
    bar.castShadow = true;
    group.add(bar);
  } else if (type === 'high') {
    const postGeo = track(new THREE.BoxGeometry(0.16, 2.75, 0.16));
    for (const xOff of [-0.98, 0.98]) {
      const post = new THREE.Mesh(postGeo, steelMat);
      post.position.set(xOff, 1.45, 0);
      post.castShadow = true;
      group.add(post);
    }
    const beam = new THREE.Mesh(track(new THREE.BoxGeometry(2.35, 1.15, 0.24)), stripeMat);
    beam.position.set(0, 2.02, 0);
    beam.castShadow = true;
    group.add(beam);

    const arrowMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));
    const arrowBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.14, 0.28)), arrowMat);
    arrowBar.position.set(0, 1.56, 0);
    group.add(arrowBar);
  } else {
    const wall = new THREE.Mesh(track(new THREE.BoxGeometry(2.26, 2.35, 0.48)), steelMat);
    wall.position.set(0, 1.28, 0);
    wall.castShadow = true;
    group.add(wall);

    const sign = new THREE.Mesh(track(new THREE.BoxGeometry(2.15, 0.65, 0.52)), stripeMat);
    sign.position.set(0, 1.9, 0);
    group.add(sign);

    const beaconMat = track(new THREE.MeshBasicMaterial({color: 0x60a5fa}));
    for (const xOff of [-0.75, 0.75]) {
      const beacon = new THREE.Mesh(track(new THREE.CylinderGeometry(0.11, 0.13, 0.2, 10)), beaconMat);
      beacon.position.set(xOff, 2.55, 0);
      group.add(beacon);
    }
  }

  return group;
}

export function buildPickupMesh(
  kind: 'coin' | PowerUpType,
  sharedDisposables: Array<{dispose: () => void}>,
): THREE.Group {
  const track = <T extends {dispose: () => void}>(item: T): T => {
    sharedDisposables.push(item);
    return item;
  };
  const group = new THREE.Group();

  if (kind === 'coin') {
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0x78350f,
        emissiveIntensity: 0.25,
        roughness: 0.2,
        metalness: 0.88,
      }),
    );
    const rim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.38, 0.38, 0.11, 18)), goldMat);
    rim.rotation.x = Math.PI / 2;
    group.add(rim);

    const innerMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        roughness: 0.15,
        metalness: 0.95,
      }),
    );
    const emblem = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.32, 0.14)), innerMat);
    group.add(emblem);
    return group;
  }

  const glowColor =
    kind === 'magnet'
      ? 0xef4444
      : kind === 'jetpack'
        ? 0xf97316
        : kind === 'sneakers'
          ? 0x10b981
          : kind === 'car'
            ? 0x38bdf8
            : 0xf59e0b;

  const auraMat = track(
    new THREE.MeshBasicMaterial({
      color: glowColor,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    }),
  );
  const aura = new THREE.Mesh(track(new THREE.TorusGeometry(0.7, 0.05, 8, 24)), auraMat);
  group.add(aura);

  if (kind === 'magnet') {
    const redMat = track(new THREE.MeshStandardMaterial({color: 0xef4444, roughness: 0.3, metalness: 0.5}));
    const silverMat = track(new THREE.MeshStandardMaterial({color: 0xe2e8f0, roughness: 0.2, metalness: 0.9}));

    const arc = new THREE.Mesh(track(new THREE.TorusGeometry(0.34, 0.11, 10, 18, Math.PI)), redMat);
    arc.position.y = 0.06;
    group.add(arc);

    for (const xOff of [-0.34, 0.34]) {
      const tip = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.26, 0.2)), silverMat);
      tip.position.set(xOff, -0.06, 0);
      group.add(tip);
    }
  } else if (kind === 'jetpack') {
    const bodyMat = track(new THREE.MeshStandardMaterial({color: 0xf97316, roughness: 0.28, metalness: 0.65}));
    const steelMat = track(new THREE.MeshStandardMaterial({color: 0xcbd5e1, roughness: 0.25, metalness: 0.85}));
    const cylGeo = track(new THREE.CylinderGeometry(0.14, 0.16, 0.62, 12));
    for (const xOff of [-0.18, 0.18]) {
      const tank = new THREE.Mesh(cylGeo, bodyMat);
      tank.position.set(xOff, 0.05, 0);
      group.add(tank);
      const cone = new THREE.Mesh(track(new THREE.ConeGeometry(0.14, 0.22, 12)), steelMat);
      cone.position.set(xOff, 0.44, 0);
      group.add(cone);
    }
    const brace = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.16, 0.18)), steelMat);
    group.add(brace);
  } else if (kind === 'sneakers') {
    const shoeMat = track(new THREE.MeshStandardMaterial({color: 0x10b981, roughness: 0.3, metalness: 0.35}));
    const wingMat = track(new THREE.MeshStandardMaterial({color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.2}));
    const boot = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.32, 0.56)), shoeMat);
    boot.position.y = -0.04;
    group.add(boot);
    const sole = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 0.1, 0.6)), wingMat);
    sole.position.y = -0.22;
    group.add(sole);
    for (const xOff of [-0.24, 0.24]) {
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.26, 0.34)), wingMat);
      wing.position.set(xOff, 0.12, 0.08);
      wing.rotation.z = xOff < 0 ? 0.35 : -0.35;
      group.add(wing);
    }
  } else if (kind === 'car') {
    // Miniature Glowing Cyber Getaway Coupe Emblem
    const carMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.55,
        roughness: 0.18,
        metalness: 0.88,
      }),
    );
    const body = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.22, 0.92)), carMat);
    body.position.y = -0.05;
    group.add(body);
    const cabin = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.18, 0.48)), track(new THREE.MeshStandardMaterial({color: 0x0f172a, metalness: 0.9, roughness: 0.1})));
    cabin.position.y = 0.12;
    group.add(cabin);
    const spoiler = new THREE.Mesh(track(new THREE.BoxGeometry(0.58, 0.05, 0.14)), carMat);
    spoiler.position.set(0, 0.16, 0.38);
    group.add(spoiler);
  } else {
    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
        roughness: 0.18,
        metalness: 0.88,
      }),
    );
    const starA = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.42, 0)), goldMat);
    group.add(starA);
    const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.48, 0.06, 8, 20)), goldMat);
    group.add(ring);
  }

  return group;
}

export function buildTrackSegment(
  segmentLength: number,
  textures: ProceduralTextureSet,
  sharedDisposables: Array<{dispose: () => void}>,
  variantIndex: number,
): THREE.Group {
  const track = <T extends {dispose: () => void}>(item: T): T => {
    sharedDisposables.push(item);
    return item;
  };

  const group = new THREE.Group();

  const bedMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.trackBed,
      roughness: 0.9,
      metalness: 0.05,
    }),
  );
  const bed = new THREE.Mesh(track(new THREE.PlaneGeometry(9.6, segmentLength)), bedMat);
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = 0;
  bed.receiveShadow = true;
  group.add(bed);

  const railMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.28,
      metalness: 0.88,
    }),
  );
  const railGeo = track(new THREE.BoxGeometry(0.11, 0.1, segmentLength));
  for (const laneX of [-2.8, 0, 2.8]) {
    for (const rOff of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(laneX + rOff, 0.06, 0);
      rail.receiveShadow = true;
      group.add(rail);
    }
  }

  const platformMat = track(
    new THREE.MeshStandardMaterial({
      map: textures.platformConcrete,
      roughness: 0.82,
      metalness: 0.08,
    }),
  );
  const platformGeo = track(new THREE.BoxGeometry(4.2, 0.75, segmentLength));
  const steelFrameMat = track(
    new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.35, metalness: 0.8}),
  );
  const whiteTrimMat = track(
    new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.3, metalness: 0.4}),
  );
  const cobaltEmissiveMat = track(new THREE.MeshBasicMaterial({color: 0x2563eb}));
  const skyEmissiveMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));

  for (const side of [-1, 1]) {
    const plat = new THREE.Mesh(platformGeo, platformMat);
    plat.position.set(side * 6.9, 0.375, 0);
    plat.receiveShadow = true;
    group.add(plat);

    // 3D Station Platform Commuter Shelter Stand + Bench + Digital Display Kiosk
    const standGroup = new THREE.Group();
    standGroup.position.set(side * 6.9, 0.75, -segmentLength * 0.15);
    for (const postZ of [-3.2, 3.2]) {
      const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 3.3, 0.22)), steelFrameMat);
      post.position.set(side * 0.65, 1.65, postZ);
      standGroup.add(post);
    }
    const canopyRoof = new THREE.Mesh(track(new THREE.BoxGeometry(2.6, 0.16, 8.2)), whiteTrimMat);
    canopyRoof.position.set(0, 3.35, 0);
    canopyRoof.rotation.z = side * -0.08;
    standGroup.add(canopyRoof);

    const canopyStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.18, 8.22)), cobaltEmissiveMat);
    canopyStripe.position.set(-side * 1.25, 3.28, 0);
    standGroup.add(canopyStripe);

    // Ticket Stand / Kiosk Counter & Glowing Screen
    const kioskBase = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 1.15, 2.2)), steelFrameMat);
    kioskBase.position.set(side * 0.45, 0.58, 0);
    standGroup.add(kioskBase);

    const kioskScreen = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 0.72, 1.6)), skyEmissiveMat);
    kioskScreen.position.set(side * 0.05, 1.55, 0);
    standGroup.add(kioskScreen);

    group.add(standGroup);

    // 3D Trackside Signal Sign Post
    if (variantIndex % 2 === 0) {
      const sigPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.1, 3.6, 8)), steelFrameMat);
      sigPost.position.set(side * 4.95, 1.8, 5.2);
      group.add(sigPost);

      const sigHead = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 1.05, 0.25)), steelFrameMat);
      sigHead.position.set(side * 4.95, 3.25, 5.2);
      group.add(sigHead);

      const sigLight = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10)),
        side < 0 ? skyEmissiveMat : cobaltEmissiveMat,
      );
      sigLight.rotation.x = Math.PI / 2;
      sigLight.position.set(side * 4.95, 3.45, 5.2);
      group.add(sigLight);
    }
  }

  // Overhead Cobalt-Steel Transit Viaduct Arch + 3D Overhead Direction Signs
  const gantryMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.78,
    }),
  );
  const brassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      roughness: 0.26,
      metalness: 0.85,
    }),
  );
  const pillarGeo = track(new THREE.BoxGeometry(0.32, 10.2, 0.32));
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(pillarGeo, gantryMat);
    pillar.position.set(side * 5.2, 5.1, 0);
    group.add(pillar);

    const collar = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.5, 0.42)), brassMat);
    collar.position.set(side * 5.2, 9.45, 0);
    group.add(collar);
  }
  const crossbeam = new THREE.Mesh(track(new THREE.BoxGeometry(10.8, 0.28, 0.28)), gantryMat);
  crossbeam.position.set(0, 10.05, 0);
  group.add(crossbeam);

  // 3D Overhead Route / Speed Gantry Signboards high above jetpack flight path
  for (const signX of [-2.8, 2.8]) {
    const signBoard = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.92, 0.18)), gantryMat);
    signBoard.position.set(signX, 9.3, 0.1);
    group.add(signBoard);

    const signFace = new THREE.Mesh(track(new THREE.BoxGeometry(1.9, 0.72, 0.2)), cobaltEmissiveMat);
    signFace.position.set(signX, 9.3, 0.11);
    group.add(signFace);

    const chevron = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 0.14, 0.22)), skyEmissiveMat);
    chevron.position.set(signX, 9.3, 0.12);
    group.add(chevron);
  }

  const lampGlow = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.4, 0.1, 0.2)),
    track(new THREE.MeshBasicMaterial({color: variantIndex % 2 === 0 ? 0x38bdf8 : 0xf8fafc})),
  );
  lampGlow.position.set(0, 9.86, 0);
  group.add(lampGlow);

  // Realistic Architectural White/Black/Blue Skyline Towers
  const facadeMats = [
    track(new THREE.MeshStandardMaterial({map: textures.buildingFacadeA, roughness: 0.55, metalness: 0.35})),
    track(new THREE.MeshStandardMaterial({map: textures.buildingFacadeB, roughness: 0.5, metalness: 0.4})),
    track(new THREE.MeshStandardMaterial({map: textures.buildingFacadeC, roughness: 0.52, metalness: 0.38})),
  ];
  const neonColors = [0x38bdf8, 0xf59e0b, 0x10b981, 0xf43f5e, 0xa855f7, 0xf8fafc];

  const heights = [14, 21, 16, 26, 18, 23];
  for (const side of [-1, 1]) {
    const idx = (variantIndex + (side > 0 ? 2 : 0)) % heights.length;
    const h = heights[idx];
    const bWidth = 7.6;
    const bDepth = segmentLength * 0.92;
    const facadeMat = facadeMats[(variantIndex + (side > 0 ? 1 : 0)) % facadeMats.length];

    // Lower podium tier
    const building = new THREE.Mesh(track(new THREE.BoxGeometry(bWidth, h, bDepth)), facadeMat);
    building.position.set(side * 12.8, h / 2, 0);
    group.add(building);

    // Stepped upper crown + spire
    const upperH = 5 + (idx % 3) * 2.5;
    const crown = new THREE.Mesh(
      track(new THREE.BoxGeometry(bWidth * 0.65, upperH, bDepth * 0.65)),
      facadeMat,
    );
    crown.position.set(side * 12.8, h + upperH / 2, 0);
    group.add(crown);

    const neonColor = neonColors[(variantIndex + (side > 0 ? 1 : 0)) % neonColors.length];
    const neonMat = track(new THREE.MeshBasicMaterial({color: neonColor}));

    // Vertical neon blade sign facing track
    const billboard = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.18, 4.2, 1.4)),
      neonMat,
    );
    billboard.position.set(side * 8.85, 5.6 + (idx % 3) * 1.4, -segmentLength * 0.18);
    group.add(billboard);

    // Rooftop antenna / beacon spire
    const spire = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.16, 4.2, 8)), brassMat);
    spire.position.set(side * 12.8, h + upperH + 2.1, 0);
    group.add(spire);

    // Distant second-row skyscraper for deep skyline
    const h2 = h + 14;
    const bgTower = new THREE.Mesh(
      track(new THREE.BoxGeometry(9.5, h2, bDepth * 0.85)),
      facadeMats[(idx + 1) % facadeMats.length],
    );
    bgTower.position.set(side * 22.8, h2 / 2, 0);
    group.add(bgTower);
  }

  return group;
}
