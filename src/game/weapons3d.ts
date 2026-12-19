import * as THREE from 'three';
import type {WeaponId} from './types';

export interface WeaponViewModelRig {
  root: THREE.Group;
  magMesh: THREE.Mesh;
  boltHandle: THREE.Mesh;
  muzzleFlash: THREE.Mesh;
  opticAnchorY: number;
}

/**
 * Generates a subtle procedural knurled/brushed metal bump map so receivers
 * and grips read like machined aerospace alloy instead of flat plastic boxes.
 */
function makeBrushedBumpTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y++) {
      const v = 112 + Math.floor(Math.sin(y * 0.7) * 10 + (Math.random() - 0.5) * 18);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(0, y, 128, 1);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.9, hh * 0.9);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function createExtrudedBlock(
  widthX: number,
  heightY: number,
  lengthZ: number,
  bevel: number,
  radius: number,
  material: THREE.Material,
  track: <T extends {dispose: () => void}>(item: T) => T,
): THREE.Mesh {
  const shape = makeRoundedRectShape(widthX, heightY, radius);
  const geo = track(
    new THREE.ExtrudeGeometry(shape, {
      depth: Math.max(0.005, lengthZ - bevel * 2),
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 2,
      curveSegments: 4,
    }),
  );
  geo.center();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildWeaponViewModel(
  weaponId: WeaponId,
  track: <T extends {dispose: () => void}>(item: T) => T,
  includeHands = true,
): WeaponViewModelRig {
  const root = new THREE.Group();
  const isSmg = weaponId === 'vx9-smg';
  const isRail = weaponId === 'lr50-rail';

  const brushedBump = track(makeBrushedBumpTexture());

  // Calibrated satin gunmetal & anodized alloy palette (no flat pitch-black slabs)
  const anodizedReceiverMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isRail ? 0x3b4858 : isSmg ? 0x3a404a : 0x353d49,
      metalness: 0.72,
      roughness: 0.36,
      clearcoat: 0.35,
      clearcoatRoughness: 0.38,
      bumpMap: brushedBump,
      bumpScale: 0.0018,
    }),
  );

  const machinedAlloyMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isRail ? 0xcfd8e3 : isSmg ? 0x9aa4b2 : 0xaeb7c4,
      metalness: 0.88,
      roughness: 0.24,
      clearcoat: 0.25,
      clearcoatRoughness: 0.3,
      bumpMap: brushedBump,
      bumpScale: 0.0012,
    }),
  );

  const polymerMat = track(
    new THREE.MeshStandardMaterial({
      color: isRail ? 0x4b5563 : isSmg ? 0x525b66 : 0x4a525e,
      metalness: 0.12,
      roughness: 0.68,
    }),
  );

  const tanAccentMat = track(
    new THREE.MeshStandardMaterial({
      color: isRail ? 0x0ea5e9 : isSmg ? 0x38bdf8 : 0x94a3b8,
      metalness: 0.62,
      roughness: 0.34,
    }),
  );

  const cobaltTrimMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isRail ? 0x0284c7 : isSmg ? 0x2563eb : 0x3b82f6,
      metalness: 0.55,
      roughness: 0.28,
      clearcoat: 0.7,
    }),
  );

  const darkBarrelMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x272f3a,
      metalness: 0.86,
      roughness: 0.28,
    }),
  );

  const rubberMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x2c333d,
      metalness: 0.05,
      roughness: 0.88,
    }),
  );

  const railGlowMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.4,
      roughness: 0.2,
    }),
  );

  const opticGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.38,
      roughness: 0.06,
      metalness: 0.25,
      clearcoat: 1.0,
      side: THREE.DoubleSide,
    }),
  );

  const sleeveMat = track(
    new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.82, metalness: 0.08}),
  );
  const gloveMat = track(
    new THREE.MeshStandardMaterial({color: 0x252c36, roughness: 0.68, metalness: 0.14}),
  );

  const recLen = isSmg ? 0.31 : isRail ? 0.46 : 0.39;
  const shroudLen = isSmg ? 0.19 : isRail ? 0.42 : 0.29;
  const barrelLen = isSmg ? 0.15 : isRail ? 0.54 : 0.36;

  // --- Lower Receiver (machined chamfered profile) ---
  const lowerRec = createExtrudedBlock(
    0.056,
    0.054,
    recLen * 0.92,
    0.004,
    0.009,
    polymerMat,
    track,
  );
  lowerRec.position.set(0, -0.012, 0.02);
  root.add(lowerRec);

  // Trigger guard loop
  const guardBottom = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.018, 0.007, 0.062)),
    polymerMat,
  );
  guardBottom.position.set(0, -0.056, 0.062);
  root.add(guardBottom);
  const guardFront = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.018, 0.028, 0.008)),
    polymerMat,
  );
  guardFront.position.set(0, -0.044, 0.032);
  guardFront.rotation.x = -0.2;
  root.add(guardFront);
  const trigger = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.008, 0.026, 0.008)),
    machinedAlloyMat,
  );
  trigger.position.set(0, -0.04, 0.068);
  trigger.rotation.x = 0.25;
  root.add(trigger);

  // --- Upper Receiver (chamfered satin anodized alloy) ---
  const upperRec = createExtrudedBlock(
    0.062,
    0.056,
    recLen,
    0.005,
    0.012,
    anodizedReceiverMat,
    track,
  );
  upperRec.position.set(0, 0.028, 0.0);
  root.add(upperRec);

  // Top satin silver beveled dust cover / sleek chamfered ridge
  const topRidge = createExtrudedBlock(
    0.042,
    0.016,
    recLen * 0.96,
    0.003,
    0.006,
    machinedAlloyMat,
    track,
  );
  topRidge.position.set(0, 0.056, -0.01);
  root.add(topRidge);

  // Brass deflector & ejection port cutout on right side
  const ejectionPort = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.008, 0.022, 0.068)),
    darkBarrelMat,
  );
  ejectionPort.position.set(0.031, 0.034, 0.005);
  root.add(ejectionPort);

  const boltCarrier = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.006, 0.016, 0.058)),
    machinedAlloyMat,
  );
  boltCarrier.position.set(0.032, 0.034, 0.006);
  root.add(boltCarrier);

  const deflector = createExtrudedBlock(0.016, 0.024, 0.022, 0.003, 0.004, anodizedReceiverMat, track);
  deflector.position.set(0.034, 0.033, 0.058);
  root.add(deflector);

  // Magwell flare collar
  const magwell = createExtrudedBlock(0.052, 0.036, 0.088, 0.004, 0.008, anodizedReceiverMat, track);
  magwell.position.set(0, -0.034, -0.045);
  root.add(magwell);

  // Subtle side accent strip (tasteful cobalt/slate highlight, not giant blocks)
  for (const side of [-1, 1]) {
    const accent = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.004, 0.01, recLen * 0.62)),
      cobaltTrimMat,
    );
    accent.position.set(side * 0.032, 0.016, -0.01);
    root.add(accent);

    // Takedown receiver pins
    for (const pz of [-0.07, 0.095]) {
      const pin = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0055, 0.0055, 0.064, 10)),
        machinedAlloyMat,
      );
      pin.rotation.z = Math.PI / 2;
      pin.position.set(0, -0.005, pz);
      root.add(pin);
    }
  }

  // --- Full-length Picatinny Top Rail with actual machined teeth ---
  const railSpan = recLen * 0.88 + shroudLen * 0.88;
  const railCenterZ = -shroudLen * 0.42;
  const railBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.028, 0.008, railSpan)),
    darkBarrelMat,
  );
  railBase.position.set(0, 0.066, railCenterZ);
  root.add(railBase);

  const toothCount = isSmg ? 16 : isRail ? 28 : 22;
  const toothGeo = track(new THREE.BoxGeometry(0.03, 0.005, railSpan / (toothCount * 1.9)));
  for (let i = 0; i < toothCount; i++) {
    const tooth = new THREE.Mesh(toothGeo, machinedAlloyMat);
    const t = i / Math.max(1, toothCount - 1) - 0.5;
    tooth.position.set(0, 0.0715, railCenterZ + t * (railSpan - 0.02));
    root.add(tooth);
  }

  // --- Sculpted Handguard / M-LOK Ventilated Shroud ---
  const shroudZ = -recLen / 2 - shroudLen / 2 + 0.018;
  const shroud = createExtrudedBlock(
    isRail ? 0.056 : 0.052,
    isRail ? 0.058 : 0.054,
    shroudLen,
    0.005,
    0.013,
    isRail ? anodizedReceiverMat : machinedAlloyMat,
    track,
  );
  shroud.position.set(0, 0.024, shroudZ);
  root.add(shroud);

  // Side M-LOK cooling slots + subtle cobalt energy rails for Rail Rifle
  const slotCount = isSmg ? 3 : isRail ? 6 : 4;
  for (const side of [-1, 1]) {
    for (let i = 0; i < slotCount; i++) {
      const f = i / Math.max(1, slotCount - 1) - 0.5;
      const slot = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.005, 0.012, shroudLen / (slotCount * 1.75))),
        isRail ? railGlowMat : darkBarrelMat,
      );
      slot.position.set(side * (isRail ? 0.0285 : 0.0265), 0.024, shroudZ + f * (shroudLen * 0.72));
      root.add(slot);
    }
  }

  // Underbarrel rail strip
  const underRail = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.024, 0.008, shroudLen * 0.78)),
    darkBarrelMat,
  );
  underRail.position.set(0, -0.006, shroudZ);
  root.add(underRail);

  // --- Multi-Stage Fluted Barrel & Muzzle Attachment ---
  const barrelStartZ = -recLen / 2;
  const barrel = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(
        isRail ? 0.014 : 0.011,
        isRail ? 0.018 : 0.0135,
        barrelLen,
        16,
      ),
    ),
    darkBarrelMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.025, barrelStartZ - barrelLen / 2);
  barrel.castShadow = true;
  root.add(barrel);

  // Gas block collar / chrome ring
  const collar = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0185, 0.0185, 0.026, 16)),
    machinedAlloyMat,
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.025, -recLen / 2 - shroudLen + 0.005);
  root.add(collar);

  const muzzleZ = barrelStartZ - barrelLen;
  if (isSmg) {
    // Integrated cylindrical suppressor with knurled end-cap
    const suppressor = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.022, 0.022, 0.145, 20)),
      anodizedReceiverMat,
    );
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.025, muzzleZ - 0.04);
    suppressor.castShadow = true;
    root.add(suppressor);

    const supRing = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.023, 0.023, 0.016, 20)),
      cobaltTrimMat,
    );
    supRing.rotation.x = Math.PI / 2;
    supRing.position.set(0, 0.025, muzzleZ - 0.095);
    root.add(supRing);
  } else if (isRail) {
    // Twin electromagnetic rail fins flanking barrel + slotted compensator
    for (const side of [-1, 1]) {
      const fin = createExtrudedBlock(0.01, 0.028, barrelLen * 0.68, 0.002, 0.003, tanAccentMat, track);
      fin.position.set(side * 0.022, 0.025, barrelStartZ - barrelLen * 0.45);
      root.add(fin);
    }
    const muzzleBrake = createExtrudedBlock(0.036, 0.032, 0.08, 0.003, 0.005, anodizedReceiverMat, track);
    muzzleBrake.position.set(0, 0.025, muzzleZ - 0.028);
    root.add(muzzleBrake);

    // Folded precision bipod legs underneath
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.0055, 0.006, 0.17, 10)),
        machinedAlloyMat,
      );
      leg.rotation.x = Math.PI / 2;
      leg.position.set(side * 0.026, -0.02, shroudZ - shroudLen * 0.25);
      root.add(leg);
    }
  } else {
    // Tactical 3-port muzzle brake compensator
    const brake = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.0175, 0.0165, 0.068, 12)),
      machinedAlloyMat,
    );
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, 0.025, muzzleZ - 0.025);
    root.add(brake);
    for (let p = 0; p < 2; p++) {
      const vent = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.038, 0.009, 0.01)),
        darkBarrelMat,
      );
      vent.position.set(0, 0.025, muzzleZ - 0.014 - p * 0.024);
      root.add(vent);
    }
  }

  // --- Machined Buffer Tube & Adjustable Skeletal Buttstock ---
  const stockStartZ = recLen / 2;
  const bufferTube = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.0165, 0.0165, isSmg ? 0.14 : 0.21, 14)),
    machinedAlloyMat,
  );
  bufferTube.rotation.x = Math.PI / 2;
  bufferTube.position.set(0, 0.028, stockStartZ + (isSmg ? 0.065 : 0.1));
  root.add(bufferTube);

  const castleNut = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.021, 0.021, 0.022, 8)),
    darkBarrelMat,
  );
  castleNut.rotation.x = Math.PI / 2;
  castleNut.position.set(0, 0.028, stockStartZ + 0.012);
  root.add(castleNut);

  const stockLen = isSmg ? 0.11 : 0.17;
  const stockCenterZ = stockStartZ + (isSmg ? 0.14 : 0.205);
  const stockShape = new THREE.Shape();
  stockShape.moveTo(0, 0.044);
  stockShape.lineTo(stockLen, 0.048);
  stockShape.lineTo(stockLen, -0.072);
  stockShape.lineTo(stockLen * 0.8, -0.072);
  stockShape.lineTo(stockLen * 0.18, -0.005);
  stockShape.lineTo(0, 0.004);
  stockShape.closePath();

  const stockGeo = track(
    new THREE.ExtrudeGeometry(stockShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    }),
  );
  stockGeo.translate(0, 0, -0.016);
  stockGeo.rotateY(-Math.PI / 2);
  const stockMesh = new THREE.Mesh(stockGeo, anodizedReceiverMat);
  stockMesh.position.set(0, 0.002, stockCenterZ - stockLen * 0.5);
  stockMesh.castShadow = true;
  root.add(stockMesh);

  // Cheek riser pad for rail rifle
  if (isRail) {
    const cheek = createExtrudedBlock(0.044, 0.018, 0.11, 0.004, 0.006, polymerMat, track);
    cheek.position.set(0, 0.056, stockCenterZ - 0.01);
    root.add(cheek);
  }

  // Rubberized contoured recoil buttpad
  const buttpad = createExtrudedBlock(0.044, 0.128, 0.022, 0.004, 0.008, rubberMat, track);
  buttpad.position.set(0, -0.008, stockCenterZ + stockLen * 0.51);
  root.add(buttpad);

  // Subtle cobalt rear trim accent on buttpad
  const buttTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.046, 0.024, 0.01)),
    cobaltTrimMat,
  );
  buttTrim.position.set(0, 0.03, stockCenterZ + stockLen * 0.5);
  root.add(buttTrim);

  // --- Sculpted Ergonomic Pistol Grip & Foregrip ---
  const gripShape = new THREE.Shape();
  gripShape.moveTo(-0.022, 0.0);
  gripShape.lineTo(0.022, 0.0);
  gripShape.quadraticCurveTo(0.038, -0.045, 0.042, -0.1);
  gripShape.lineTo(-0.005, -0.106);
  gripShape.quadraticCurveTo(-0.016, -0.05, -0.022, 0.0);
  const gripGeo = track(
    new THREE.ExtrudeGeometry(gripShape, {
      depth: 0.028,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    }),
  );
  gripGeo.translate(0, 0, -0.014);
  gripGeo.rotateY(-Math.PI / 2);
  const grip = new THREE.Mesh(gripGeo, rubberMat);
  grip.position.set(0, -0.026, 0.105);
  grip.castShadow = true;
  root.add(grip);

  // Foregrip (angled for AR, vertical stubby for SMG)
  if (!isRail) {
    const fg = createExtrudedBlock(
      0.028,
      isSmg ? 0.088 : 0.068,
      0.036,
      0.004,
      0.008,
      polymerMat,
      track,
    );
    fg.position.set(0, isSmg ? -0.048 : -0.036, shroudZ - (isSmg ? 0.015 : 0.03));
    fg.rotation.x = isSmg ? 0.06 : -0.34;
    root.add(fg);
  }

  // --- Curved STANAG / SMG / Marksman Magazine ---
  let magMesh: THREE.Mesh;
  if (isSmg) {
    magMesh = createExtrudedBlock(0.028, 0.165, 0.038, 0.003, 0.006, polymerMat, track);
    magMesh.position.set(0, -0.105, -0.046);
    magMesh.rotation.x = -0.08;
  } else if (isRail) {
    magMesh = createExtrudedBlock(0.036, 0.092, 0.072, 0.003, 0.006, anodizedReceiverMat, track);
    magMesh.position.set(0, -0.072, -0.046);
    magMesh.rotation.x = -0.04;
  } else {
    // Authentic curved banana/STANAG 30-rd rifle magazine profile
    const magShape = new THREE.Shape();
    magShape.moveTo(-0.028, 0.0);
    magShape.lineTo(0.028, 0.0);
    magShape.quadraticCurveTo(0.024, -0.072, 0.002, -0.132);
    magShape.lineTo(-0.052, -0.118);
    magShape.quadraticCurveTo(-0.034, -0.068, -0.028, 0.0);
    const magGeo = track(
      new THREE.ExtrudeGeometry(magShape, {
        depth: 0.028,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.003,
        bevelSegments: 2,
      }),
    );
    magGeo.translate(0, 0, -0.014);
    magGeo.rotateY(-Math.PI / 2);
    magMesh = new THREE.Mesh(magGeo, machinedAlloyMat);
    magMesh.position.set(0, -0.026, -0.048);
    magMesh.castShadow = true;
  }
  root.add(magMesh);

  // Magazine baseplate cobalt indicator
  const magPlate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.034, 0.01, isSmg ? 0.04 : isRail ? 0.076 : 0.058)),
    cobaltTrimMat,
  );
  magPlate.position.set(
    0,
    isSmg ? -0.186 : isRail ? -0.118 : -0.148,
    isSmg ? -0.053 : isRail ? -0.048 : -0.022,
  );
  magPlate.rotation.x = isSmg ? -0.08 : isRail ? -0.04 : -0.25;
  root.add(magPlate);

  // --- Bolt / Charging Handle (animated on reload) ---
  const boltHandle = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.007, 0.007, 0.038, 10)),
    machinedAlloyMat,
  );
  boltHandle.rotation.z = Math.PI / 2;
  boltHandle.position.set(0.042, 0.038, 0.02);
  root.add(boltHandle);

  // --- High-Detail Optics ---
  const opticAnchorY = 0.106;
  const opticBase = createExtrudedBlock(
    0.04,
    0.018,
    isRail ? 0.15 : 0.072,
    0.002,
    0.004,
    darkBarrelMat,
    track,
  );
  opticBase.position.set(0, 0.082, 0.01);
  root.add(opticBase);

  if (isRail) {
    // Precision magnified sniper scope with twin mount rings, turret dials & flared objective bell
    for (const mz of [-0.042, 0.058]) {
      const mount = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.038, 0.032, 0.018)),
        machinedAlloyMat,
      );
      mount.position.set(0, 0.1, mz);
      root.add(mount);
    }
    const tube = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.019, 0.019, 0.175, 20)),
      anodizedReceiverMat,
    );
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, opticAnchorY + 0.01, 0.006);
    root.add(tube);

    const objBell = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.027, 0.02, 0.055, 20)),
      anodizedReceiverMat,
    );
    objBell.rotation.x = Math.PI / 2;
    objBell.position.set(0, opticAnchorY + 0.01, -0.095);
    root.add(objBell);

    const eyeBell = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.023, 0.021, 0.04, 20)),
      anodizedReceiverMat,
    );
    eyeBell.rotation.x = Math.PI / 2;
    eyeBell.position.set(0, opticAnchorY + 0.01, 0.098);
    root.add(eyeBell);

    // Elevation & windage turret knobs
    const topTurret = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 12)),
      cobaltTrimMat,
    );
    topTurret.position.set(0, opticAnchorY + 0.032, 0.008);
    root.add(topTurret);

    const sideTurret = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.01, 0.01, 0.016, 12)),
      machinedAlloyMat,
    );
    sideTurret.rotation.z = Math.PI / 2;
    sideTurret.position.set(0.024, opticAnchorY + 0.01, 0.008);
    root.add(sideTurret);
  } else {
    // Sleek armored holographic reflex sight hood (EOTech / Vortex style)
    const sideWallGeo = track(new THREE.BoxGeometry(0.007, 0.036, 0.052));
    const lw = new THREE.Mesh(sideWallGeo, anodizedReceiverMat);
    lw.position.set(-0.02, opticAnchorY + 0.002, 0.01);
    root.add(lw);
    const rw = new THREE.Mesh(sideWallGeo, anodizedReceiverMat);
    rw.position.set(0.02, opticAnchorY + 0.002, 0.01);
    root.add(rw);
    const hoodTop = createExtrudedBlock(0.048, 0.008, 0.054, 0.002, 0.003, machinedAlloyMat, track);
    hoodTop.position.set(0, opticAnchorY + 0.022, 0.01);
    root.add(hoodTop);
  }

  const reticleLens = new THREE.Mesh(
    track(isRail ? new THREE.CircleGeometry(0.023, 20) : new THREE.PlaneGeometry(0.034, 0.032)),
    opticGlassMat,
  );
  reticleLens.position.set(0, isRail ? opticAnchorY + 0.01 : opticAnchorY + 0.002, isRail ? -0.123 : 0.01);
  root.add(reticleLens);

  const holoDot = new THREE.Mesh(track(new THREE.SphereGeometry(0.0028, 8, 8)), railGlowMat);
  holoDot.position.set(0, opticAnchorY + (isRail ? 0.01 : 0.002), 0.012);
  root.add(holoDot);

  // Flip-up iron sight front post near muzzle end of handguard
  const frontSight = createExtrudedBlock(0.02, 0.024, 0.014, 0.002, 0.003, machinedAlloyMat, track);
  frontSight.position.set(0, 0.082, -recLen / 2 - shroudLen * 0.78);
  root.add(frontSight);

  // --- First-Person Gloved Operator Hands & Sleeves ---
  if (includeHands) {
    const rightHand = createExtrudedBlock(0.056, 0.062, 0.086, 0.008, 0.016, gloveMat, track);
    rightHand.position.set(0.01, -0.072, 0.112);
    rightHand.rotation.x = 0.24;
    root.add(rightHand);

    const rightKnuckle = createExtrudedBlock(0.06, 0.02, 0.04, 0.004, 0.006, anodizedReceiverMat, track);
    rightKnuckle.position.set(0.012, -0.054, 0.095);
    root.add(rightKnuckle);

    const rightForearm = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.036, 0.044, 0.34, 14)),
      sleeveMat,
    );
    rightForearm.rotation.x = Math.PI / 2 + 0.28;
    rightForearm.rotation.z = -0.3;
    rightForearm.position.set(0.088, -0.142, 0.26);
    root.add(rightForearm);

    const rightCuff = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.041, 0.042, 0.032, 14)),
      cobaltTrimMat,
    );
    rightCuff.rotation.x = Math.PI / 2 + 0.28;
    rightCuff.rotation.z = -0.3;
    rightCuff.position.set(0.048, -0.108, 0.168);
    root.add(rightCuff);

    const leftHand = createExtrudedBlock(0.058, 0.054, 0.088, 0.008, 0.016, gloveMat, track);
    leftHand.position.set(-0.014, -0.028, shroudZ - 0.015);
    root.add(leftHand);

    const leftKnuckle = createExtrudedBlock(0.062, 0.018, 0.042, 0.004, 0.006, anodizedReceiverMat, track);
    leftKnuckle.position.set(-0.024, -0.02, shroudZ - 0.015);
    root.add(leftKnuckle);

    const leftForearm = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.036, 0.045, 0.38, 14)),
      sleeveMat,
    );
    leftForearm.rotation.x = Math.PI / 2 + 0.22;
    leftForearm.rotation.z = 0.44;
    leftForearm.position.set(-0.138, -0.122, 0.035);
    root.add(leftForearm);

    const leftCuff = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.042, 0.042, 0.032, 14)),
      cobaltTrimMat,
    );
    leftCuff.rotation.x = Math.PI / 2 + 0.22;
    leftCuff.rotation.z = 0.44;
    leftCuff.position.set(-0.072, -0.07, -recLen / 2 + 0.02);
    root.add(leftCuff);
  }

  // --- Multi-Cone Starburst Muzzle Flash ---
  const muzzleFlash = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.055, 1)),
    track(new THREE.MeshBasicMaterial({color: 0xfde047})),
  );
  muzzleFlash.scale.set(0.75, 0.75, 1.8);
  muzzleFlash.position.set(0, 0.025, muzzleZ - 0.09);
  muzzleFlash.visible = false;
  root.add(muzzleFlash);

  return {root, magMesh, boltHandle, muzzleFlash, opticAnchorY};
}
