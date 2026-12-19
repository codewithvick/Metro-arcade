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
    skyTop: '#0c6ba8',
    skyMid: '#58b4e3',
    skyBottom: '#fde6bc',
    fogHex: 0xf4dec1,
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
  goldenHour = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  if (goldenHour) {
    grad.addColorStop(0.0, '#1c6ea4');
    grad.addColorStop(0.28, '#4ba3d9');
    grad.addColorStop(0.47, '#a8daf0');
    grad.addColorStop(0.56, '#fde2b8');
    grad.addColorStop(0.64, '#f9be83');
    grad.addColorStop(1.0, '#f3d2a6');
  } else {
    grad.addColorStop(0.0, topHex);
    grad.addColorStop(0.42, midHex);
    grad.addColorStop(0.62, bottomHex);
    grad.addColorStop(1.0, bottomHex);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (goldenHour) {
    // Soft sun halo on the horizon
    const sunX = 720;
    const sunY = 262;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
    sunGlow.addColorStop(0.0, 'rgba(255, 252, 232, 0.96)');
    sunGlow.addColorStop(0.18, 'rgba(255, 224, 160, 0.72)');
    sunGlow.addColorStop(0.5, 'rgba(255, 190, 120, 0.25)');
    sunGlow.addColorStop(1.0, 'rgba(255, 180, 100, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 190, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft wispy clouds catching golden sunlight
  for (let i = 0; i < 24; i++) {
    const cx = ((i * 117) % 940) + 42;
    const cy = 110 + ((i * 53) % 145);
    const rx = 56 + (i % 5) * 26;
    const ry = 9 + (i % 3) * 6;
    ctx.fillStyle = goldenHour ? 'rgba(255, 246, 226, 0.42)' : 'rgba(255, 255, 255, 0.24)';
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
  goldenHour = false,
): THREE.Mesh {
  const tex = track(createSkyDomeTexture(topHex, midHex, bottomHex, goldenHour));
  const geo = track(new THREE.SphereGeometry(radius, 32, 20));
  const mat = track(
    new THREE.MeshBasicMaterial({
      map: tex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    }),
  );
  return new THREE.Mesh(geo, mat);
}

/** Procedural textured dark tarmac asphalt with subtle grain, tire skid marks & center dashes. */
export function createCoastalAsphaltTexture(
  track: <T extends {dispose: () => void}>(item: T) => T,
  withSkids = true,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#2d323b';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle aggregate grain
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 197 + Math.floor(i / 7) * 19) % 512;
    const shade = 34 + (i % 24);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle tire rubber skid marks in both wheel tracks
  if (withSkids) {
    ctx.fillStyle = 'rgba(15, 17, 22, 0.28)';
    ctx.fillRect(148, 0, 26, 512);
    ctx.fillRect(338, 0, 26, 512);
    ctx.fillStyle = 'rgba(18, 20, 25, 0.16)';
    ctx.fillRect(190, 0, 14, 512);
    ctx.fillRect(306, 0, 14, 512);
  }

  // Crisp white edge lines
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.fillRect(16, 0, 10, 512);
  ctx.fillRect(486, 0, 10, 512);

  // Dashed sunlit center line
  ctx.fillStyle = 'rgba(255, 245, 200, 0.88)';
  for (let y = 24; y < 512; y += 96) {
    ctx.fillRect(250, y, 12, 52);
  }

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 5);
  return tex;
}

/** Painted red-and-white racing curb texture. */
export function createCurbTexture(
  track: <T extends {dispose: () => void}>(item: T) => T,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const stripes = 8;
  const h = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
    ctx.fillRect(0, i * h, 64, h);
  }
  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 6);
  return tex;
}

/** Warm sunlit sand texture with subtle wind ripples. */
export function createSandTexture(
  track: <T extends {dispose: () => void}>(item: T) => T,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#efd29a';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(222, 182, 114, 0.32)' : 'rgba(255, 244, 214, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 512; x += 64) {
      ctx.quadraticCurveTo(x + 32, y + 6, x + 64, y);
    }
    ctx.lineTo(512, y + 8);
    ctx.lineTo(0, y + 8);
    ctx.closePath();
    ctx.fill();
  }

  for (let i = 0; i < 4200; i++) {
    const x = (i * 89) % 512;
    const y = (i * 151) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(184, 140, 74, 0.22)' : 'rgba(255, 250, 232, 0.28)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

/** High-detail lush palm tree with curved segmented trunk, coconuts & arched fronds. */
export function buildPalmTree(
  track: <T extends {dispose: () => void}>(item: T) => T,
  height = 6.2,
  lean = 0.75,
): THREE.Group {
  const g = new THREE.Group();
  const trunkMat = track(new THREE.MeshStandardMaterial({color: 0x8b5a2b, roughness: 0.9}));
  const leafMat = track(new THREE.MeshStandardMaterial({
    color: 0x1e8f3e,
    roughness: 0.62,
    side: THREE.DoubleSide,
  }));
  const leafTipMat = track(new THREE.MeshStandardMaterial({
    color: 0x34b252,
    roughness: 0.58,
    side: THREE.DoubleSide,
  }));
  const coconutMat = track(new THREE.MeshStandardMaterial({color: 0x5c3a1a, roughness: 0.85}));

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 0.35, height * 0.36, 0.1),
    new THREE.Vector3(lean * 0.82, height * 0.72, -0.06),
    new THREE.Vector3(lean, height, 0),
  ]);
  const trunk = new THREE.Mesh(track(new THREE.TubeGeometry(curve, 12, 0.2, 8, false)), trunkMat);
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const crown = new THREE.Group();
  crown.position.set(lean, height, 0);
  crown.name = 'palmCrown';
  g.add(crown);

  // Cluster of coconuts under the crown
  const cocoGeo = track(new THREE.SphereGeometry(0.16, 8, 8));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const coco = new THREE.Mesh(cocoGeo, coconutMat);
    coco.position.set(Math.cos(a) * 0.24, -0.18, Math.sin(a) * 0.24);
    crown.add(coco);
  }

  // Graceful arched fronds
  const frondShape = new THREE.Shape();
  frondShape.moveTo(0, 0);
  frondShape.quadraticCurveTo(0.42, 0.9, 0.04, 2.85);
  frondShape.quadraticCurveTo(-0.42, 0.9, 0, 0);
  const frondGeo = track(new THREE.ShapeGeometry(frondShape, 6));
  // Arch the frond vertices downward like real palm leaves
  const pos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const t = py / 2.85;
    pos.setZ(i, -t * t * 1.15);
  }
  frondGeo.computeVertexNormals();

  const frondCount = 9;
  for (let i = 0; i < frondCount; i++) {
    const frond = new THREE.Mesh(frondGeo, i % 2 === 0 ? leafMat : leafTipMat);
    const angle = (i / frondCount) * Math.PI * 2;
    const row = i % 2 === 0 ? 0.1 : -0.16;
    frond.rotation.order = 'YXZ';
    frond.rotation.y = angle;
    frond.rotation.x = Math.PI * 0.42 + row;
    frond.castShadow = true;
    crown.add(frond);
  }

  return g;
}

export interface CoastalStageController {
  update: (elapsed: number, dt: number) => void;
  sunDirection: THREE.Vector3;
}

/**
 * Builds the vibrant sunlit golden-hour Coastal Paradise track stage (Beach Buggy Racing style).
 * Replaces the gray architectural void with textured coastal asphalt, red/white curbs,
 * sandy beach shoulders, wooden guardrails, fluttering race flags, swaying palm trees,
 * sparkling turquoise ocean waves, rocky cliffs, umbrellas, and drifting golden dust motes.
 */
export function buildCoastalParadiseStage(
  scene: THREE.Scene,
  track: <T extends {dispose: () => void}>(item: T) => T,
  accentHex = 0x06b6d4,
): CoastalStageController {
  // Golden-hour sky dome
  const sky = createSkyDome('#1c6ea4', '#4ba3d9', '#fde2b8', track, 220, true);
  scene.add(sky);

  // Subtle warm coastal horizon haze
  scene.fog = new THREE.FogExp2(0xf5dfc2, 0.0082);

  // Main Sandy Beach Ground
  const sandTex = createSandTexture(track);
  const sandMat = track(
    new THREE.MeshStandardMaterial({
      map: sandTex,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const beach = new THREE.Mesh(track(new THREE.PlaneGeometry(140, 120)), sandMat);
  beach.rotation.x = -Math.PI / 2;
  beach.position.set(0, -0.06, 18);
  beach.receiveShadow = true;
  scene.add(beach);

  // Sparkling Turquoise Ocean stretching to the horizon behind the track
  const oceanGeo = track(new THREE.PlaneGeometry(260, 160, 44, 28));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanBaseY = new Float32Array(oceanGeo.attributes.position.count);
  const oPos = oceanGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < oPos.count; i++) {
    oceanBaseY[i] = oPos.getY(i);
  }
  const oceanMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0891b2,
      emissive: 0x064e63,
      emissiveIntensity: 0.14,
      roughness: 0.16,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0.92,
    }),
  );
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, -0.35, -88);
  ocean.receiveShadow = true;
  scene.add(ocean);

  // White shoreline foam strip
  const foamMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  const foam = new THREE.Mesh(track(new THREE.PlaneGeometry(180, 4.2)), foamMat);
  foam.rotation.x = -Math.PI / 2;
  foam.position.set(0, -0.02, -13.5);
  scene.add(foam);

  // Coastal Asphalt Race Track Section running through the hero showcase
  const trackGroup = new THREE.Group();
  trackGroup.rotation.y = 0.08;
  scene.add(trackGroup);

  const asphaltTex = createCoastalAsphaltTexture(track, true);
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: asphaltTex,
      roughness: 0.68,
      metalness: 0.08,
    }),
  );
  const road = new THREE.Mesh(track(new THREE.PlaneGeometry(10.8, 56)), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = Math.PI / 2;
  road.position.set(0, 0.0, 0);
  road.receiveShadow = true;
  trackGroup.add(road);

  // Subtle glossy display reflection ring directly beneath hero car (keeps focus clean)
  const accentRing = new THREE.Mesh(
    track(new THREE.RingGeometry(2.5, 2.66, 56)),
    track(
      new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: 0.62,
        side: THREE.DoubleSide,
      }),
    ),
  );
  accentRing.rotation.x = -Math.PI / 2;
  accentRing.position.set(0, 0.015, 0);
  trackGroup.add(accentRing);

  // Painted red-and-white racing curbs on both edges of the asphalt
  const curbTex = createCurbTexture(track);
  const curbMat = track(new THREE.MeshStandardMaterial({map: curbTex, roughness: 0.55}));
  const curbGeo = track(new THREE.BoxGeometry(0.68, 0.14, 56));
  for (const side of [-1, 1]) {
    const curb = new THREE.Mesh(curbGeo, curbMat);
    curb.rotation.y = Math.PI / 2;
    curb.position.set(0, 0.04, side * 5.7);
    curb.receiveShadow = true;
    curb.castShadow = true;
    trackGroup.add(curb);
  }

  // Wooden coastal guardrails along the far beach edge of the track
  const woodMat = track(new THREE.MeshStandardMaterial({color: 0xa1622a, roughness: 0.88}));
  const postGeo = track(new THREE.BoxGeometry(0.22, 1.05, 0.22));
  const railGeo = track(new THREE.BoxGeometry(36, 0.16, 0.12));
  for (const rz of [-6.85]) {
    const railTop = new THREE.Mesh(railGeo, woodMat);
    railTop.position.set(0, 0.82, rz);
    railTop.castShadow = true;
    const railMid = new THREE.Mesh(railGeo, woodMat);
    railMid.position.set(0, 0.45, rz);
    trackGroup.add(railTop, railMid);
    for (let x = -16; x <= 16; x += 3.2) {
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(x, 0.5, rz);
      post.castShadow = true;
      trackGroup.add(post);
    }
  }

  // Fluttering Colorful Beachside Race Banners / Flags
  const animatedFlags: THREE.Mesh[] = [];
  const flagColors = [0xff5a1f, 0x0ea5e9, 0xfacc15, 0xec4899, 0x10b981, 0x3b82f6];
  const poleMat = track(new THREE.MeshStandardMaterial({color: 0xf8fafc, metalness: 0.5, roughness: 0.35}));
  for (let i = 0; i < 6; i++) {
    const fx = -14 + i * 5.6;
    const fz = -7.65;
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.07, 4.6, 8)), poleMat);
    pole.position.set(fx, 2.3, fz);
    pole.castShadow = true;
    trackGroup.add(pole);

    const bannerGeo = track(new THREE.PlaneGeometry(1.15, 2.45, 4, 6));
    const bannerMat = track(
      new THREE.MeshStandardMaterial({
        color: flagColors[i % flagColors.length],
        roughness: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    const banner = new THREE.Mesh(bannerGeo, bannerMat);
    banner.position.set(fx + 0.62, 3.1, fz);
    banner.userData.phase = i * 1.1;
    banner.castShadow = true;
    trackGroup.add(banner);
    animatedFlags.push(banner);
  }

  // Swaying Lush Palm Trees framing the coastal paradise (never blocking the center view)
  const swayingCrowns: Array<{crown: THREE.Object3D; phase: number}> = [];
  const palmPositions: Array<[number, number, number, number, number]> = [
    [-11.5, -8.8, 7.2, 0.9, 0.1],
    [-8.6, -10.5, 5.8, -0.7, 1.4],
    [8.2, -9.2, 7.6, -0.85, 2.1],
    [12.4, -11.4, 6.2, 0.7, 3.2],
    [14.8, -6.5, 6.8, -1.0, 0.8],
    [-15.2, -6.2, 6.5, 1.05, 2.6],
    [10.8, 7.6, 6.0, -0.65, 1.9],
    [-12.2, 7.4, 5.6, 0.6, 4.1],
  ];
  for (const [px, pz, ht, lean, phase] of palmPositions) {
    const palm = buildPalmTree(track, ht, lean);
    palm.position.set(px, -0.04, pz);
    palm.rotation.y = phase;
    scene.add(palm);
    const crown = palm.getObjectByName('palmCrown');
    if (crown) swayingCrowns.push({crown, phase});
  }

  // Colorful Beach Umbrellas on the sand
  const umbCoords: Array<[number, number, number]> = [
    [-6.8, -9.8, 0xff5a1f],
    [6.2, -10.8, 0x0ea5e9],
    [11.4, -9.5, 0xfacc15],
  ];
  for (const [ux, uz, col] of umbCoords) {
    const uPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8)), poleMat);
    uPole.position.set(ux, 1.25, uz);
    uPole.rotation.z = 0.12;
    scene.add(uPole);
    const canopy = new THREE.Mesh(
      track(new THREE.ConeGeometry(1.75, 0.75, 10)),
      track(new THREE.MeshStandardMaterial({color: col, roughness: 0.62})),
    );
    canopy.position.set(ux - 0.14, 2.45, uz);
    canopy.rotation.z = 0.12;
    canopy.castShadow = true;
    scene.add(canopy);
  }

  // Sculpted Layered Coastal Cliffs framing the turquoise bay
  const rockMat = track(
    new THREE.MeshStandardMaterial({color: 0xa68966, roughness: 0.92, metalness: 0.04, flatShading: true}),
  );
  const lushMat = track(
    new THREE.MeshStandardMaterial({color: 0x3b8f4c, roughness: 0.85, flatShading: true}),
  );
  const cliffSpecs: Array<[number, number, number, number, number]> = [
    [-58, -56, 22, 18, 0.4],
    [-34, -78, 28, 22, 1.2],
    [42, -72, 26, 19, 0.8],
    [66, -48, 20, 16, 2.1],
  ];
  for (const [cx, cz, rad, ht, ry] of cliffSpecs) {
    const rock = new THREE.Mesh(track(new THREE.DodecahedronGeometry(rad, 1)), rockMat);
    rock.scale.set(1.3, ht / rad, 0.85);
    rock.position.set(cx, ht * 0.25 - 1.5, cz);
    rock.rotation.y = ry;
    scene.add(rock);

    const cap = new THREE.Mesh(track(new THREE.DodecahedronGeometry(rad * 0.72, 1)), lushMat);
    cap.scale.set(1.2, 0.32, 0.8);
    cap.position.set(cx, ht * 0.62, cz);
    scene.add(cap);
  }

  // Drifting Golden-Hour Sun Dust / Sand Motes
  const particleCount = 120;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 34;
    pPos[i * 3 + 1] = 0.4 + Math.random() * 7.5;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 20 - 2;
  }
  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const dustMat = track(
    new THREE.PointsMaterial({
      color: 0xffe8a3,
      size: 0.14,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  scene.add(dustPoints);

  const sunDirection = new THREE.Vector3(24, 18, 16).normalize();

  return {
    sunDirection,
    update: (elapsed: number, dt: number) => {
      // Gently animated turquoise ocean ripples
      for (let i = 0; i < oPos.count; i++) {
        const ox = oPos.getX(i);
        const oz = oPos.getZ(i);
        const wave =
          Math.sin(ox * 0.14 + elapsed * 1.45) * 0.16 +
          Math.cos(oz * 0.18 + elapsed * 1.15) * 0.12;
        oPos.setY(i, oceanBaseY[i] + wave);
      }
      oPos.needsUpdate = true;

      // Shoreline foam breath
      foam.position.z = -13.5 + Math.sin(elapsed * 1.1) * 0.9;
      foamMat.opacity = 0.46 + Math.sin(elapsed * 1.6) * 0.16;

      // Fluttering beach flags
      for (const flag of animatedFlags) {
        const ph = flag.userData.phase as number;
        flag.rotation.y = Math.sin(elapsed * 3.4 + ph) * 0.22;
      }

      // Gently swaying palm crowns
      for (const item of swayingCrowns) {
        item.crown.rotation.z = Math.sin(elapsed * 1.35 + item.phase) * 0.045;
        item.crown.rotation.x = Math.cos(elapsed * 1.05 + item.phase) * 0.03;
      }

      // Drifting golden sunlit dust motes
      const dAttr = dustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let dx = dAttr.getX(i) + dt * (0.35 + (i % 4) * 0.12);
        let dy = dAttr.getY(i) + Math.sin(elapsed * 0.8 + i) * dt * 0.14;
        if (dx > 17) dx = -17;
        if (dy < 0.3) dy = 7.5;
        dAttr.setX(i, dx);
        dAttr.setY(i, dy);
      }
      dAttr.needsUpdate = true;
    },
  };
}

/** Backward-compatible entry point used by Armory or other views. */
export function buildShowroomStage(
  scene: THREE.Scene,
  track: <T extends {dispose: () => void}>(item: T) => T,
  accentHex = 0x06b6d4,
): CoastalStageController {
  return buildCoastalParadiseStage(scene, track, accentHex);
}
