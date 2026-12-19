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
    // Crisp coastal sky gradient with subtle warm horizon glow (no muddy beige wash)
    grad.addColorStop(0.0, '#0c4a8a');
    grad.addColorStop(0.26, '#1d7ec4');
    grad.addColorStop(0.45, '#5bb5e8');
    grad.addColorStop(0.54, '#cbe9fa');
    grad.addColorStop(0.60, '#fbe6c4');
    grad.addColorStop(1.0, '#e8eef5');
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
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 175);
    sunGlow.addColorStop(0.0, 'rgba(255, 252, 238, 0.96)');
    sunGlow.addColorStop(0.18, 'rgba(255, 228, 172, 0.62)');
    sunGlow.addColorStop(0.48, 'rgba(255, 198, 130, 0.18)');
    sunGlow.addColorStop(1.0, 'rgba(255, 185, 110, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 175, 0, Math.PI * 2);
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

export interface AsphaltPBRTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates paired procedural PBR canvas textures (`map` + `bumpMap` + `roughnessMap`)
 * for rich, grainy dark asphalt tarmac with subtle rubber tire tracks and painted lane lines.
 */
export function createCoastalAsphaltPBRTextures(
  track: <T extends {dispose: () => void}>(item: T) => T,
  maxAnisotropy = 4,
  withSkids = true,
): AsphaltPBRTextures {
  const size = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base dark tarmac tones
  cCtx.fillStyle = '#1e232b';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = 'rgb(118,118,118)';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(218,218,218)'; // ~0.85 base matte asphalt roughness
  rCtx.fillRect(0, 0, size, size);

  // Subtle broad tonal patches so tarmac reads weathered and natural
  for (let i = 0; i < 42; i++) {
    const px = (i * 137) % size;
    const py = (i * 223) % size;
    const rad = 28 + (i % 5) * 18;
    const grad = cCtx.createRadialGradient(px, py, 2, px, py, rad);
    const bright = i % 2 === 0;
    grad.addColorStop(0, bright ? 'rgba(46, 52, 62, 0.22)' : 'rgba(16, 19, 24, 0.24)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);

    const rGrad = rCtx.createRadialGradient(px, py, 2, px, py, rad);
    rGrad.addColorStop(0, bright ? 'rgba(240,240,240,0.22)' : 'rgba(165,165,165,0.22)');
    rGrad.addColorStop(1, 'rgba(218,218,218,0)');
    rCtx.fillStyle = rGrad;
    rCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // Deterministic pseudo-random mineral aggregate stone grain across all 3 PBR maps
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 24000; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const w = rand() > 0.78 ? 2 : 1;
    const h = rand() > 0.78 ? 2 : 1;
    const n = rand();

    // Rich dark mineral chips (dark basalt + occasional pale quartz fleck)
    const lum = n > 0.94 ? 76 + Math.floor(rand() * 34) : 18 + Math.floor(n * 38);
    cCtx.fillStyle = `rgb(${lum},${lum + 2},${lum + 6})`;
    cCtx.fillRect(x, y, w, h);

    // Matching height field for bumpMap
    const bVal = Math.floor(42 + n * 195);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(x, y, w, h);

    // Matching micro-roughness variation (quartz chips glint subtly)
    const rVal = n > 0.94 ? 148 : 196 + Math.floor((1 - n) * 52);
    rCtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
    rCtx.fillRect(x, y, w, h);
  }

  // Subtle dark rubber tire tracks (smoother roughness so grazing sunlight catches realistic sheen)
  if (withSkids) {
    const bands: Array<[number, number, number]> = [
      [142, 34, 0.34],
      [190, 18, 0.2],
      [304, 18, 0.2],
      [338, 34, 0.34],
    ];
    for (const [bx, bw, alpha] of bands) {
      cCtx.fillStyle = `rgba(10, 12, 16, ${alpha})`;
      cCtx.fillRect(bx, 0, bw, size);
      rCtx.fillStyle = `rgba(128, 128, 128, ${alpha * 1.4})`;
      rCtx.fillRect(bx, 0, bw, size);
    }
  }

  // Subtle hairline expansion seam
  cCtx.fillStyle = 'rgba(10, 12, 16, 0.45)';
  cCtx.fillRect(0, 255, size, 2);
  bCtx.fillStyle = 'rgb(28,28,28)';
  bCtx.fillRect(0, 255, size, 2);

  // Crisp white edge lines (slightly painted-glossy roughness)
  cCtx.fillStyle = 'rgba(248, 250, 252, 0.88)';
  cCtx.fillRect(16, 0, 11, size);
  cCtx.fillRect(485, 0, 11, size);
  rCtx.fillStyle = 'rgb(142,142,142)';
  rCtx.fillRect(16, 0, 11, size);
  rCtx.fillRect(485, 0, 11, size);

  // Warm sunlit dashed center line
  cCtx.fillStyle = 'rgba(255, 232, 152, 0.92)';
  for (let y = 24; y < size; y += 96) {
    cCtx.fillRect(250, y, 12, 52);
    rCtx.fillRect(250, y, 12, 52);
  }

  const configure = (tex: THREE.CanvasTexture, isColor: boolean) => {
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 5);
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.needsUpdate = true;
    return track(tex);
  };

  return {
    map: configure(new THREE.CanvasTexture(colorCanvas), true),
    bumpMap: configure(new THREE.CanvasTexture(bumpCanvas), false),
    roughnessMap: configure(new THREE.CanvasTexture(roughCanvas), false),
  };
}

/** Procedural textured dark tarmac asphalt with subtle grain, tire skid marks & center dashes. */
export function createCoastalAsphaltTexture(
  track: <T extends {dispose: () => void}>(item: T) => T,
  withSkids = true,
): THREE.CanvasTexture {
  return createCoastalAsphaltPBRTextures(track, 4, withSkids).map;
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
  const trunkMat = track(new THREE.MeshStandardMaterial({color: 0x7c4a1e, roughness: 0.9}));
  const leafMat = track(new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.56,
    side: THREE.DoubleSide,
  }));
  const leafTipMat = track(new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    roughness: 0.52,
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

export type StageVariant = 'circuit' | 'highway' | 'urban' | 'tactical' | 'forensic';

export interface CoastalStageController {
  update: (elapsed: number, dt: number) => void;
  sunDirection: THREE.Vector3;
}

/** Procedural clean dark multi-lane coastal highway asphalt texture with crisp white dashed lane lines. */
function createHighwayAsphaltPBRTextures(
  track: <T extends {dispose: () => void}>(item: T) => T,
  maxAnisotropy = 4,
): AsphaltPBRTextures {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181c22';
  ctx.fillRect(0, 0, size, size);

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;
  bCtx.fillStyle = 'rgb(112,112,112)';
  bCtx.fillRect(0, 0, size, size);

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rCtx = r.getContext('2d')!;
  rCtx.fillStyle = 'rgb(206,206,206)';
  rCtx.fillRect(0, 0, size, size);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 20000; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const n = rand();
    const lum = 14 + Math.floor(n * 30);
    ctx.fillStyle = `rgb(${lum},${lum + 2},${lum + 5})`;
    ctx.fillRect(x, y, 2, 1);
    const bv = Math.floor(60 + n * 160);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 1);
    const rv = Math.floor(175 + (1 - n) * 60);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, y, 2, 1);
  }

  // Solid edge shoulder lines
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillRect(14, 0, 10, size);
  ctx.fillRect(488, 0, 10, size);

  // Two crisp white dashed multi-lane dividers (3-lane highway feel)
  for (const lx of [174, 330]) {
    for (let y = 18; y < size; y += 92) {
      ctx.fillRect(lx, y, 9, 48);
      rCtx.fillStyle = 'rgb(138,138,138)';
      rCtx.fillRect(lx, y, 9, 48);
    }
  }

  const cfg = (tex: THREE.CanvasTexture, srgb: boolean) => {
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 5);
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.needsUpdate = true;
    return track(tex);
  };
  return {
    map: cfg(new THREE.CanvasTexture(c), true),
    bumpMap: cfg(new THREE.CanvasTexture(b), false),
    roughnessMap: cfg(new THREE.CanvasTexture(r), false),
  };
}

/** Procedural sunlit urban concrete boulevard texture with expansion joints and crisp lane stripes. */
function createUrbanConcretePBRTextures(
  track: <T extends {dispose: () => void}>(item: T) => T,
  maxAnisotropy = 4,
): AsphaltPBRTextures {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#6f7782';
  ctx.fillRect(0, 0, size, size);

  const b = document.createElement('canvas');
  b.width = size;
  b.height = size;
  const bCtx = b.getContext('2d')!;
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, size, size);

  const r = document.createElement('canvas');
  r.width = size;
  r.height = size;
  const rCtx = r.getContext('2d')!;
  rCtx.fillStyle = 'rgb(225,225,225)';
  rCtx.fillRect(0, 0, size, size);

  let seed = 8811;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 16000; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const n = rand();
    const lum = 88 + Math.floor(n * 38);
    ctx.fillStyle = `rgb(${lum},${lum + 2},${lum + 4})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = Math.floor(90 + n * 100);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Concrete slab expansion joints
  ctx.fillStyle = 'rgba(42,46,54,0.45)';
  bCtx.fillStyle = 'rgb(30,30,30)';
  for (let y = 0; y < size; y += 128) {
    ctx.fillRect(0, y, size, 3);
    bCtx.fillRect(0, y, size, 3);
  }
  ctx.fillRect(255, 0, 2, size);
  bCtx.fillRect(255, 0, 2, size);

  // Subtle boulevard white lane ticks & edge trim
  ctx.fillStyle = 'rgba(248,250,252,0.85)';
  ctx.fillRect(16, 0, 10, size);
  ctx.fillRect(486, 0, 10, size);
  for (let y = 24; y < size; y += 110) {
    ctx.fillRect(251, y, 10, 44);
  }

  const cfg = (tex: THREE.CanvasTexture, srgb: boolean) => {
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 5);
    tex.anisotropy = Math.max(1, maxAnisotropy);
    tex.needsUpdate = true;
    return track(tex);
  };
  return {
    map: cfg(new THREE.CanvasTexture(c), true),
    bumpMap: cfg(new THREE.CanvasTexture(b), false),
    roughnessMap: cfg(new THREE.CanvasTexture(r), false),
  };
}

/**
 * Builds the vibrant sunlit Coastal Paradise stage supporting dynamic roads per hub mode:
 * - `'circuit'`: Coastal asphalt race track, red/white curbs, sandy beach, turquoise ocean, wood/steel guardrails, palms & flags.
 * - `'highway'`: Clean dark multi-lane coastal highway with crisp white dashed lane lines & galvanized metal guardrails.
 * - `'urban'`: Urban concrete boulevard strip with stone street curbs, streetlamps & modern city skyline horizon.
 * - `'tactical'` / `'forensic'`: Tailored slate/tarmac showcase aprons matching Strike Protocol & Casefile Zero.
 */
export function buildCoastalParadiseStage(
  scene: THREE.Scene,
  track: <T extends {dispose: () => void}>(item: T) => T,
  accentHex = 0xfacc15,
  maxAnisotropy = 4,
  variant: StageVariant = 'circuit',
): CoastalStageController {
  // Crisp sunlit coastal sky dome
  const isForensic = variant === 'forensic';
  const sky = isForensic
    ? createSkyDome('#0b1120', '#1e293b', '#334155', track, 240, false)
    : variant === 'urban'
      ? createSkyDome('#0e4d92', '#3b8ec9', '#d8ecfa', track, 240, true)
      : createSkyDome('#0c4a8a', '#1d7ec4', '#cbe9fa', track, 240, true);
  scene.add(sky);

  // Nearly eliminated fog so asphalt, ocean, cliffs, and skyline stay crisp and high-contrast
  scene.fog = new THREE.FogExp2(isForensic ? 0x162032 : 0xbfdff5, isForensic ? 0.004 : 0.00095);

  // Ground surrounding the road differs per mode (sand/ocean for coastal circuit & highway, plaza for urban/forensic)
  const sandTex = createSandTexture(track);
  sandTex.anisotropy = Math.max(1, maxAnisotropy);
  const groundMat = track(
    variant === 'urban'
      ? new THREE.MeshStandardMaterial({color: 0x4b5563, roughness: 0.9, metalness: 0.04})
      : isForensic
        ? new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.72, metalness: 0.18})
        : new THREE.MeshStandardMaterial({
            map: sandTex,
            roughness: 0.92,
            metalness: 0.02,
          }),
  );
  const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(180, 140)), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.06, 18);
  ground.receiveShadow = true;
  scene.add(ground);

  // Sparkling Turquoise-Azure Ocean for coastal modes
  const showOcean = variant === 'circuit' || variant === 'highway' || variant === 'tactical';
  const oceanGeo = track(new THREE.PlaneGeometry(280, 170, 44, 28));
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanBaseY = new Float32Array(oceanGeo.attributes.position.count);
  const oPos = oceanGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < oPos.count; i++) {
    oceanBaseY[i] = oPos.getY(i);
  }
  const oceanMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.14,
      roughness: 0.12,
      metalness: 0.3,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.96,
    }),
  );
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, -0.35, -88);
  ocean.receiveShadow = true;
  ocean.visible = showOcean;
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
  foam.visible = showOcean;
  scene.add(foam);

  // Dynamic Road Surface Group running through the hero showcase
  const trackGroup = new THREE.Group();
  trackGroup.rotation.y = variant === 'highway' ? 0.04 : 0.08;
  scene.add(trackGroup);

  const roadPbr =
    variant === 'highway'
      ? createHighwayAsphaltPBRTextures(track, maxAnisotropy)
      : variant === 'urban'
        ? createUrbanConcretePBRTextures(track, maxAnisotropy)
        : createCoastalAsphaltPBRTextures(track, maxAnisotropy, variant === 'circuit');
  const roadWidth = variant === 'highway' ? 12.6 : 10.8;
  const roadMat = track(
    new THREE.MeshStandardMaterial({
      map: roadPbr.map,
      bumpMap: roadPbr.bumpMap,
      bumpScale: variant === 'urban' ? 0.032 : 0.048,
      roughnessMap: roadPbr.roughnessMap,
      roughness: 0.95,
      metalness: variant === 'highway' ? 0.16 : 0.12,
    }),
  );
  const road = new THREE.Mesh(track(new THREE.PlaneGeometry(roadWidth, 68)), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.rotation.z = Math.PI / 2;
  road.position.set(0, 0.0, 0);
  road.receiveShadow = true;
  trackGroup.add(road);

  // Subtle floor ring only on Forensic Evidence diorama (clean bare tarmac for all driving modes)
  if (variant === 'forensic') {
    const accentRing = new THREE.Mesh(
      track(new THREE.RingGeometry(2.35, 2.42, 64)),
      track(
        new THREE.MeshBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
        }),
      ),
    );
    accentRing.rotation.x = -Math.PI / 2;
    accentRing.position.set(0, 0.015, 0);
    trackGroup.add(accentRing);
  }

  const steelMat = track(
    new THREE.MeshStandardMaterial({color: 0xcbd5e1, metalness: 0.78, roughness: 0.34}),
  );
  const darkSteelMat = track(
    new THREE.MeshStandardMaterial({color: 0x334155, metalness: 0.7, roughness: 0.42}),
  );
  const poleMat = track(
    new THREE.MeshStandardMaterial({color: 0xf1f5f9, metalness: 0.55, roughness: 0.32}),
  );

  // Edge Curbs & Guardrails tailored per mode
  const animatedFlags: THREE.Mesh[] = [];
  if (variant === 'circuit') {
    // Painted red-and-white racing curbs on both edges of the asphalt
    const curbTex = createCurbTexture(track);
    curbTex.anisotropy = Math.max(1, maxAnisotropy);
    const curbMat = track(new THREE.MeshStandardMaterial({map: curbTex, roughness: 0.5}));
    const curbGeo = track(new THREE.BoxGeometry(0.68, 0.14, 68));
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.rotation.y = Math.PI / 2;
      curb.position.set(0, 0.04, side * (roadWidth / 2 + 0.3));
      curb.receiveShadow = true;
      curb.castShadow = true;
      trackGroup.add(curb);
    }

    // Coastal galvanized steel + timber rail along far track edge
    const railGeo = track(new THREE.BoxGeometry(48, 0.24, 0.14));
    const railTop = new THREE.Mesh(railGeo, steelMat);
    railTop.position.set(0, 0.72, -6.95);
    railTop.castShadow = true;
    const railLow = new THREE.Mesh(railGeo, darkSteelMat);
    railLow.position.set(0, 0.42, -6.95);
    trackGroup.add(railTop, railLow);
    const postGeo = track(new THREE.BoxGeometry(0.18, 0.96, 0.18));
    for (let x = -22; x <= 22; x += 3.0) {
      const post = new THREE.Mesh(postGeo, darkSteelMat);
      post.position.set(x, 0.48, -6.95);
      post.castShadow = true;
      trackGroup.add(post);
    }

    // Fluttering subtle beachside race banners
    const flagColors = [0xfacc15, 0x2563eb, 0xffffff, 0xef4444, 0x18181b, 0x0ea5e9];
    for (let i = 0; i < 6; i++) {
      const fx = -14 + i * 5.6;
      const fz = -7.8;
      const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.06, 4.4, 8)), poleMat);
      pole.position.set(fx, 2.2, fz);
      pole.castShadow = true;
      trackGroup.add(pole);

      const bannerGeo = track(new THREE.PlaneGeometry(0.95, 2.15, 4, 6));
      const bannerMat = track(
        new THREE.MeshStandardMaterial({
          color: flagColors[i % flagColors.length],
          roughness: 0.58,
          side: THREE.DoubleSide,
        }),
      );
      const banner = new THREE.Mesh(bannerGeo, bannerMat);
      banner.position.set(fx + 0.52, 3.0, fz);
      banner.userData.phase = i * 1.1;
      banner.castShadow = true;
      trackGroup.add(banner);
      animatedFlags.push(banner);
    }
  } else if (variant === 'highway') {
    // Sleek galvanized metal W-beam highway guardrails on both edges + overhead light masts
    const hRailGeo = track(new THREE.BoxGeometry(62, 0.28, 0.14));
    const hPostGeo = track(new THREE.BoxGeometry(0.14, 0.95, 0.14));
    for (const side of [-1, 1]) {
      const rz = side * (roadWidth / 2 + 0.45);
      const beam = new THREE.Mesh(hRailGeo, steelMat);
      beam.position.set(0, 0.68, rz);
      beam.castShadow = true;
      trackGroup.add(beam);
      for (let x = -28; x <= 28; x += 3.5) {
        const post = new THREE.Mesh(hPostGeo, darkSteelMat);
        post.position.set(x, 0.46, rz);
        post.castShadow = true;
        trackGroup.add(post);
      }
    }
    // Tall coastal highway light poles on the far shoulder
    for (let x = -21; x <= 21; x += 14) {
      const mast = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.09, 6.8, 8)), steelMat);
      mast.position.set(x, 3.4, -(roadWidth / 2 + 1.15));
      mast.castShadow = true;
      const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.09, 0.09, 2.2)), steelMat);
      arm.position.set(x, 6.75, -(roadWidth / 2 + 0.15));
      trackGroup.add(mast, arm);
    }
  } else if (variant === 'urban') {
    // Clean concrete street curbs + raised sidewalks + modern city skyline horizon
    const curbGeo = track(new THREE.BoxGeometry(68, 0.22, 0.48));
    const curbMat = track(new THREE.MeshStandardMaterial({color: 0xcbd5e1, roughness: 0.78}));
    const sidewalkMat = track(new THREE.MeshStandardMaterial({color: 0x94a3b8, roughness: 0.88}));
    for (const side of [-1, 1]) {
      const cz = side * (roadWidth / 2 + 0.22);
      const curb = new THREE.Mesh(curbGeo, curbMat);
      curb.position.set(0, 0.08, cz);
      curb.receiveShadow = true;
      trackGroup.add(curb);

      const walk = new THREE.Mesh(track(new THREE.BoxGeometry(68, 0.16, 4.6)), sidewalkMat);
      walk.position.set(0, 0.04, side * (roadWidth / 2 + 2.7));
      walk.receiveShadow = true;
      trackGroup.add(walk);
    }
    // Urban boulevard streetlamps
    for (let x = -18; x <= 18; x += 9) {
      const lampPost = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.075, 5.2, 8)), darkSteelMat);
      lampPost.position.set(x, 2.6, -(roadWidth / 2 + 1.4));
      lampPost.castShadow = true;
      const head = new THREE.Mesh(track(new THREE.BoxGeometry(0.6, 0.1, 0.25)), steelMat);
      head.position.set(x, 5.2, -(roadWidth / 2 + 0.85));
      trackGroup.add(lampPost, head);
    }
    // Crisp minimalist city skyline towers along the horizon
    const glassTowerMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x1e293b,
        metalness: 0.55,
        roughness: 0.22,
        clearcoat: 0.8,
      }),
    );
    const stoneTowerMat = track(
      new THREE.MeshStandardMaterial({color: 0x64748b, roughness: 0.65, metalness: 0.2}),
    );
    for (let i = 0; i < 18; i++) {
      const tx = -68 + i * 8.2 + ((i % 3) - 1) * 1.4;
      const tw = 4.2 + (i % 4) * 1.6;
      const td = 5 + (i % 3) * 2;
      const th = 14 + ((i * 7) % 26);
      const tower = new THREE.Mesh(
        track(new THREE.BoxGeometry(tw, th, td)),
        i % 2 === 0 ? glassTowerMat : stoneTowerMat,
      );
      tower.position.set(tx, th / 2 - 0.1, -34 - (i % 3) * 10);
      scene.add(tower);
    }
  } else if (variant === 'tactical') {
    // Low concrete jersey barriers framing the tactical firing bay
    const barrierMat = track(new THREE.MeshStandardMaterial({color: 0x94a3b8, roughness: 0.88}));
    for (let x = -12; x <= 12; x += 6) {
      const b = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 0.92, 0.65)), barrierMat);
      b.position.set(x, 0.44, -6.4);
      b.castShadow = true;
      b.receiveShadow = true;
      trackGroup.add(b);
    }
  }

  // Swaying Lush Palm Trees framing coastal modes
  const swayingCrowns: Array<{crown: THREE.Object3D; phase: number}> = [];
  if (showOcean) {
    const palmPositions: Array<[number, number, number, number, number]> = [
      [-11.8, -9.2, 7.6, 0.85, 0.1],
      [-8.4, -10.8, 6.2, -0.65, 1.4],
      [8.6, -9.4, 8.0, -0.82, 2.1],
      [12.8, -11.4, 6.5, 0.68, 3.2],
      [15.6, -6.8, 7.2, -0.95, 0.8],
      [-15.8, -6.8, 6.8, 0.98, 2.6],
      [11.2, 8.0, 6.2, -0.62, 1.9],
      [-12.6, 7.8, 5.8, 0.58, 4.1],
    ];
    for (const [px, pz, ht, lean, phase] of palmPositions) {
      const palm = buildPalmTree(track, ht, lean);
      palm.position.set(px, -0.04, pz);
      palm.rotation.y = phase;
      scene.add(palm);
      const crown = palm.getObjectByName('palmCrown');
      if (crown) swayingCrowns.push({crown, phase});
    }
  }

  // Sculpted Layered Coastal Cliffs framing the turquoise bay (coastal variants only)
  if (showOcean) {
    const rockMat = track(
      new THREE.MeshStandardMaterial({color: 0x8f7150, roughness: 0.9, metalness: 0.04, flatShading: true}),
    );
    const lushMat = track(
      new THREE.MeshStandardMaterial({color: 0x2e7d32, roughness: 0.82, flatShading: true}),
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
      // Gently animated turquoise ocean ripples (coastal variants only)
      if (showOcean) {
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
      }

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
  accentHex = 0xfacc15,
  maxAnisotropy = 4,
  variant: StageVariant = 'circuit',
): CoastalStageController {
  return buildCoastalParadiseStage(scene, track, accentHex, maxAnisotropy, variant);
}
