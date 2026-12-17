import * as THREE from 'three';
import type {WeaponId} from './types';

export interface WeaponViewModelRig {
  root: THREE.Group;
  magMesh: THREE.Mesh;
  boltHandle: THREE.Mesh;
  muzzleFlash: THREE.Mesh;
  opticAnchorY: number;
}

export function buildWeaponViewModel(
  weaponId: WeaponId,
  track: <T extends {dispose: () => void}>(item: T) => T,
  includeHands = true,
): WeaponViewModelRig {
  const root = new THREE.Group();

  const gunMetalMat = track(
    new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.3, metalness: 0.85}),
  );
  const whiteShroudMat = track(
    new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.24, metalness: 0.45}),
  );
  const cobaltMat = track(
    new THREE.MeshStandardMaterial({color: 0x2563eb, roughness: 0.3, metalness: 0.65}),
  );
  const blueGlowMat = track(new THREE.MeshBasicMaterial({color: 0x38bdf8}));
  const opticGlassMat = track(
    new THREE.MeshBasicMaterial({color: 0x93c5fd, transparent: true, opacity: 0.3}),
  );
  const sleeveMat = track(
    new THREE.MeshStandardMaterial({color: 0x1e293b, roughness: 0.78, metalness: 0.15}),
  );
  const gloveMat = track(
    new THREE.MeshStandardMaterial({color: 0x090d16, roughness: 0.55, metalness: 0.35}),
  );

  const isSmg = weaponId === 'vx9-smg';
  const isRail = weaponId === 'lr50-rail';

  const recLen = isSmg ? 0.34 : isRail ? 0.52 : 0.44;
  const barrelLen = isSmg ? 0.18 : isRail ? 0.58 : 0.36;

  // Main upper & lower receiver
  const receiver = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.068, 0.092, recLen)),
    gunMetalMat,
  );
  root.add(receiver);

  const upperShroud = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.056, 0.036, recLen * 0.94)),
    whiteShroudMat,
  );
  upperShroud.position.set(0, 0.052, -0.02);
  root.add(upperShroud);

  // Stock
  const stock = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.05, 0.1, isSmg ? 0.16 : 0.24)),
    gunMetalMat,
  );
  stock.position.set(0, -0.005, recLen / 2 + (isSmg ? 0.07 : 0.11));
  root.add(stock);

  const stockPad = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.052, 0.11, 0.026)),
    cobaltMat,
  );
  stockPad.position.set(0, -0.006, recLen / 2 + (isSmg ? 0.155 : 0.235));
  root.add(stockPad);

  // Picatinny rail teeth on top
  const railBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.032, 0.012, recLen * 0.88)),
    gunMetalMat,
  );
  railBase.position.set(0, 0.074, -0.02);
  root.add(railBase);

  // Handguard + Barrel + Suppressor / Rail Coils
  const handguard = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.058, 0.065, barrelLen * 0.58)),
    cobaltMat,
  );
  handguard.position.set(0, 0.015, -recLen / 2 - barrelLen * 0.25);
  root.add(handguard);

  const barrel = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(
        isRail ? 0.017 : 0.013,
        isRail ? 0.02 : 0.015,
        barrelLen,
        12,
      ),
    ),
    gunMetalMat,
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.016, -recLen / 2 - barrelLen / 2 + 0.03);
  root.add(barrel);

  const coilStrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.052, 0.012, barrelLen * 0.65)),
    blueGlowMat,
  );
  coilStrip.position.set(0, 0.032, -recLen / 2 - barrelLen * 0.35);
  root.add(coilStrip);

  // Charging / Bolt Handle on right side
  const boltHandle = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.035, 0.016, 0.026)),
    whiteShroudMat,
  );
  boltHandle.position.set(0.044, 0.036, 0.03);
  root.add(boltHandle);

  // Pistol Grip & Angled Foregrip
  const grip = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.11, 0.05)), gunMetalMat);
  grip.position.set(0, -0.082, 0.105);
  grip.rotation.x = 0.28;
  root.add(grip);

  const foreGrip = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.036, 0.075, 0.038)),
    gunMetalMat,
  );
  foreGrip.position.set(0, -0.052, -recLen / 2 - 0.07);
  foreGrip.rotation.x = -0.18;
  root.add(foreGrip);

  // Detachable Magazine
  const magH = isSmg ? 0.165 : isRail ? 0.095 : 0.135;
  const magMesh = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.036, magH, isSmg ? 0.038 : 0.062)),
    whiteShroudMat,
  );
  magMesh.position.set(0, -0.092, -0.035);
  magMesh.rotation.x = isSmg ? 0 : -0.16;
  root.add(magMesh);

  // Open Reflex Holographic Sight / Long-Range Optic Frame
  const opticAnchorY = 0.106;
  const opticBase = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.048, 0.018, isRail ? 0.16 : 0.08)),
    gunMetalMat,
  );
  opticBase.position.set(0, 0.084, 0.015);
  root.add(opticBase);

  if (isRail) {
    const scopeTube = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.022, 0.024, 0.19, 12)),
      gunMetalMat,
    );
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, opticAnchorY, 0.01);
    root.add(scopeTube);
  } else {
    const postGeo = track(new THREE.BoxGeometry(0.008, 0.038, 0.044));
    const leftPost = new THREE.Mesh(postGeo, gunMetalMat);
    leftPost.position.set(-0.021, opticAnchorY, 0.015);
    root.add(leftPost);
    const rightPost = new THREE.Mesh(postGeo, gunMetalMat);
    rightPost.position.set(0.021, opticAnchorY, 0.015);
    root.add(rightPost);
    const topArch = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.05, 0.008, 0.044)),
      whiteShroudMat,
    );
    topArch.position.set(0, opticAnchorY + 0.021, 0.015);
    root.add(topArch);
  }

  const reticleLens = new THREE.Mesh(track(new THREE.PlaneGeometry(0.036, 0.034)), opticGlassMat);
  reticleLens.position.set(0, opticAnchorY, 0.015);
  root.add(reticleLens);

  const holoDot = new THREE.Mesh(track(new THREE.SphereGeometry(0.0028, 8, 8)), blueGlowMat);
  holoDot.position.set(0, opticAnchorY, 0.015);
  root.add(holoDot);

  if (includeHands) {
    const rightHand = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.062, 0.068, 0.09)),
      gloveMat,
    );
    rightHand.position.set(0.014, -0.078, 0.11);
    rightHand.rotation.x = 0.25;
    root.add(rightHand);

    const rightKnuckle = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.066, 0.022, 0.045)),
      whiteShroudMat,
    );
    rightKnuckle.position.set(0.016, -0.056, 0.095);
    root.add(rightKnuckle);

    const rightForearm = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.076, 0.078, 0.34)),
      sleeveMat,
    );
    rightForearm.position.set(0.09, -0.145, 0.26);
    rightForearm.rotation.set(0.28, -0.32, 0.12);
    root.add(rightForearm);

    const rightCuff = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.082, 0.082, 0.035)),
      cobaltMat,
    );
    rightCuff.position.set(0.05, -0.11, 0.17);
    rightCuff.rotation.set(0.28, -0.32, 0.12);
    root.add(rightCuff);

    const leftHand = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.064, 0.062, 0.095)),
      gloveMat,
    );
    leftHand.position.set(-0.012, -0.035, -recLen / 2 - 0.06);
    root.add(leftHand);

    const leftKnuckle = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.068, 0.02, 0.05)),
      whiteShroudMat,
    );
    leftKnuckle.position.set(-0.024, -0.025, -recLen / 2 - 0.06);
    root.add(leftKnuckle);

    const leftForearm = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.078, 0.078, 0.38)),
      sleeveMat,
    );
    leftForearm.position.set(-0.14, -0.125, 0.04);
    leftForearm.rotation.set(0.22, 0.44, -0.14);
    root.add(leftForearm);

    const leftCuff = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.084, 0.084, 0.035)),
      cobaltMat,
    );
    leftCuff.position.set(-0.07, -0.075, -recLen / 2 + 0.02);
    leftCuff.rotation.set(0.22, 0.44, -0.14);
    root.add(leftCuff);
  }

  const muzzleFlash = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.055, 0)),
    track(new THREE.MeshBasicMaterial({color: 0x93c5fd})),
  );
  muzzleFlash.position.set(0, 0.016, -recLen / 2 - barrelLen - 0.04);
  muzzleFlash.visible = false;
  root.add(muzzleFlash);

  return {root, magMesh, boltHandle, muzzleFlash, opticAnchorY};
}
