import * as THREE from 'three';

export type TrackLocationId = 'barcelona' | 'nevada' | 'cobalt-city';

export interface TrackLocationMeta {
  id: TrackLocationId;
  name: string;
  subtitle: string;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fogHex: number;
}

export const TRACK_LOCATIONS: TrackLocationMeta[] = [
  {
    id: 'barcelona',
    name: 'BARCELONA',
    subtitle: 'Mediterranean Coast · Azure Highway',
    skyTop: '#0369a1',
    skyMid: '#38bdf8',
    skyBottom: '#e0f2fe',
    fogHex: 0xbae6fd,
  },
  {
    id: 'nevada',
    name: 'NEVADA',
    subtitle: 'Red Canyon Gorge · Sunlit Asphalt',
    skyTop: '#1d4ed8',
    skyMid: '#60a5fa',
    skyBottom: '#fef3c7',
    fogHex: 0xfde68a,
  },
  {
    id: 'cobalt-city',
    name: 'COBALT CITY',
    subtitle: 'Metropolitan Skyline · Express Viaduct',
    skyTop: '#0f172a',
    skyMid: '#1d4ed8',
    skyBottom: '#93c5fd',
    fogHex: 0x1e3a8a,
  },
];

export function createSkyDomeTexture(
  topHex: string,
  midHex: string,
  bottomHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, topHex);
  grad.addColorStop(0.42, midHex);
  grad.addColorStop(0.62, bottomHex);
  grad.addColorStop(1.0, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp stylized atmospheric cloud bands
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  for (let i = 0; i < 18; i++) {
    const cx = ((i * 89) % 440) + 36;
    const cy = 120 + ((i * 43) % 130);
    const rx = 44 + (i % 4) * 18;
    const ry = 8 + (i % 3) * 4;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSkyDome(
  topHex: string,
  midHex: string,
  bottomHex: string,
  track: <T extends {dispose: () => void}>(item: T) => T,
  radius = 320,
): THREE.Mesh {
  const tex = track(createSkyDomeTexture(topHex, midHex, bottomHex));
  const geo = track(new THREE.SphereGeometry(radius, 24, 16));
  const mat = track(
    new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  const mesh = new THREE.Mesh(geo, mat);
  return mesh;
}

/**
 * Builds the Asphalt 8-inspired coastal glass showroom stage (bright white/slate floor,
 * panoramic bay window overlooking azure water & distant mountains, studio overhead lights).
 */
export function buildShowroomStage(
  scene: THREE.Scene,
  track: <T extends {dispose: () => void}>(item: T) => T,
  accentHex = 0x06b6d4,
): void {
  const sky = createSkyDome('#0369a1', '#38bdf8', '#f0f9ff', track, 180);
  scene.add(sky);

  // Glossy Light Showroom Floor (White-grey architectural slabs)
  const floorCanvas = document.createElement('canvas');
  floorCanvas.width = 512;
  floorCanvas.height = 512;
  const fctx = floorCanvas.getContext('2d')!;
  fctx.fillStyle = '#e2e8f0';
  fctx.fillRect(0, 0, 512, 512);
  fctx.strokeStyle = '#cbd5e1';
  fctx.lineWidth = 4;
  for (let i = 0; i <= 512; i += 64) {
    fctx.beginPath();
    fctx.moveTo(i, 0);
    fctx.lineTo(i, 512);
    fctx.stroke();
    fctx.beginPath();
    fctx.moveTo(0, i);
    fctx.lineTo(512, i);
    fctx.stroke();
  }
  const floorTex = track(new THREE.CanvasTexture(floorCanvas));
  floorTex.colorSpace = THREE.SRGBColorSpace;
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(6, 6);

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: 0.16,
      metalness: 0.25,
    }),
  );
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(36, 26)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Blue Ocean Bay visible outside showroom windows
  const oceanMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.15,
      metalness: 0.45,
    }),
  );
  const ocean = new THREE.Mesh(track(new THREE.PlaneGeometry(240, 120)), oceanMat);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.set(0, -1.2, -72);
  scene.add(ocean);

  // Distant coastal mountains
  const hillMat = track(new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.85}));
  for (const [hx, hz, rad, ht] of [
    [-42, -98, 22, 16],
    [-12, -108, 28, 20],
    [28, -102, 24, 15],
  ] as Array<[number, number, number, number]>) {
    const hill = new THREE.Mesh(track(new THREE.ConeGeometry(rad, ht, 7)), hillMat);
    hill.position.set(hx, ht * 0.4 - 1.5, hz);
    scene.add(hill);
  }

  // Showroom Rear Glass Curtain Wall + Steel Columns
  const steelMat = track(
    new THREE.MeshStandardMaterial({color: 0x1e293b, metalness: 0.72, roughness: 0.28}),
  );
  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.18,
      roughness: 0.05,
      metalness: 0.1,
    }),
  );
  const glassPane = new THREE.Mesh(track(new THREE.PlaneGeometry(34, 9)), glassMat);
  glassPane.position.set(0, 4.5, -8.2);
  scene.add(glassPane);

  for (let x = -15; x <= 15; x += 5) {
    const mullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 9.2, 0.35)), steelMat);
    mullion.position.set(x, 4.5, -8.2);
    scene.add(mullion);
  }
  const topHeader = new THREE.Mesh(track(new THREE.BoxGeometry(36, 0.7, 1.2)), steelMat);
  topHeader.position.set(0, 9.1, -8.2);
  scene.add(topHeader);

  // Side accent wall with bright accent band
  const sideWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.6, 9, 22)),
    track(new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.4, metalness: 0.1})),
  );
  sideWall.position.set(12.5, 4.5, -1);
  scene.add(sideWall);

  const cobaltBand = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.7, 0.45, 22)),
    track(new THREE.MeshBasicMaterial({color: accentHex})),
  );
  cobaltBand.position.set(12.45, 1.4, -1);
  scene.add(cobaltBand);

  // Subtle floor turntable platform
  const turntable = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.55, 2.75, 0.1, 44)),
    track(new THREE.MeshStandardMaterial({color: 0x1e293b, metalness: 0.65, roughness: 0.25})),
  );
  turntable.position.y = 0.05;
  scene.add(turntable);

  const ring = new THREE.Mesh(
    track(new THREE.RingGeometry(2.38, 2.52, 44)),
    track(new THREE.MeshBasicMaterial({color: accentHex, side: THREE.DoubleSide})),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.11;
  scene.add(ring);
}

/**
 * Helper to create a procedural 3D Palm Tree for Barcelona Coast biome.
 */
export function buildPalmTree(
  track: <T extends {dispose: () => void}>(item: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = track(new THREE.MeshStandardMaterial({color: 0x78350f, roughness: 0.85}));
  const leafMat = track(new THREE.MeshStandardMaterial({color: 0x15803d, roughness: 0.65}));

  const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.3, 5.2, 7)), trunkMat);
  trunk.position.y = 2.6;
  trunk.rotation.z = 0.07;
  g.add(trunk);

  const frondGeo = track(new THREE.BoxGeometry(0.55, 0.1, 2.8));
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.Mesh(frondGeo, leafMat);
    frond.position.set(0, 5.2, 0);
    const angle = (i / 6) * Math.PI * 2;
    frond.rotation.y = angle;
    frond.rotation.x = 0.32;
    frond.translateZ(1.1);
    g.add(frond);
  }
  return g;
}
