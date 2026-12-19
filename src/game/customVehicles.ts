import * as THREE from 'three';
import type {CarModelId, CarStyle} from './types';

export interface CustomVehicleInstance {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  nitroFlames: THREE.Mesh[];
  dispose: () => void;
}

export type CustomProceduralCarId = 'formula' | 'buggy' | 'rally' | 'keke' | 'keke-turbo';

export function isCustomProceduralCar(modelId: CarModelId): modelId is CustomProceduralCarId {
  return (
    modelId === 'formula' ||
    modelId === 'buggy' ||
    modelId === 'rally' ||
    modelId === 'keke' ||
    modelId === 'keke-turbo'
  );
}

let cachedTireTreadTex: THREE.CanvasTexture | null = null;
function getTireTreadTexture(): THREE.CanvasTexture {
  if (cachedTireTreadTex) return cachedTireTreadTex;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#181a1f';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0e1014';
  for (let x = 0; x < 256; x += 24) {
    ctx.fillRect(x, 0, 6, 48);
    ctx.fillRect((x + 12) % 256, 80, 6, 48);
    ctx.fillRect(x + 4, 54, 14, 20);
  }
  ctx.strokeStyle = '#2b303a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 50);
  ctx.lineTo(256, 50);
  ctx.moveTo(0, 78);
  ctx.lineTo(256, 78);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedTireTreadTex = tex;
  return tex;
}

function createPaintMat(hex: string, roughness = 0.14, metalness = 0.55): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(hex),
    metalness,
    roughness,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0,
  });
}

function createGlassMat(opacity = 0.62): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: 0x0b172a,
    metalness: 0.15,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity,
  });
}

function createChromeMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xe5e7eb,
    metalness: 0.96,
    roughness: 0.14,
  });
}

function createDarkTrimMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x161920,
    metalness: 0.25,
    roughness: 0.72,
  });
}

function createCarbonMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x1b2029,
    metalness: 0.45,
    roughness: 0.36,
  });
}

interface WheelOptions {
  radius: number;
  width: number;
  rimColor?: string;
  caliperColor?: string;
  spokes?: number;
  stripeColor?: string;
  knobby?: boolean;
}

/**
 * Multi-part realistic wheel: treaded rubber tire, curved sidewall,
 * multi-spoke metallic alloy rim, center lock nut, brake rotor & painted caliper.
 * Outer spin group rotates around X when driving forward (+Z / -Z).
 */
function buildDetailedWheel(opts: WheelOptions): {assembly: THREE.Group; spin: THREE.Group} {
  const {
    radius,
    width,
    rimColor = '#d4d8e2',
    caliperColor = '#ef4444',
    spokes = 6,
    stripeColor,
    knobby = false,
  } = opts;

  const assembly = new THREE.Group();
  const spin = new THREE.Group();
  assembly.add(spin);

  const treadMat = new THREE.MeshStandardMaterial({
    color: 0x1b1d22,
    map: getTireTreadTexture(),
    roughness: 0.88,
    metalness: 0.05,
  });
  const sidewallMat = new THREE.MeshStandardMaterial({
    color: 0x17191e,
    roughness: 0.78,
    metalness: 0.06,
  });
  const rimMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(rimColor),
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.7,
    clearcoatRoughness: 0.12,
  });

  // Main tire cylinder oriented along X axis
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 28, 1);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, [treadMat, sidewallMat, sidewallMat]);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spin.add(tire);

  // Rounded shoulder bevel rings (both sides)
  const shoulderGeo = new THREE.TorusGeometry(radius * 0.86, width * 0.16, 10, 28);
  shoulderGeo.rotateY(Math.PI / 2);
  const shoulderL = new THREE.Mesh(shoulderGeo, sidewallMat);
  shoulderL.position.x = -width * 0.36;
  const shoulderR = shoulderL.clone();
  shoulderR.position.x = width * 0.36;
  spin.add(shoulderL, shoulderR);

  // Optional tire racing stripe (e.g. Pirelli-style ring on Formula slicks)
  if (stripeColor) {
    const sGeo = new THREE.TorusGeometry(radius * 0.84, 0.014, 8, 28);
    sGeo.rotateY(Math.PI / 2);
    const sMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(stripeColor),
      roughness: 0.45,
      metalness: 0.1,
    });
    const sL = new THREE.Mesh(sGeo, sMat);
    sL.position.x = -width * 0.49;
    const sR = sL.clone();
    sR.position.x = width * 0.49;
    spin.add(sL, sR);
  }

  // Optional knobby off-road lugs for Beach Buggy
  if (knobby) {
    const lugGeo = new THREE.BoxGeometry(width * 0.86, 0.045, 0.09);
    const lugCount = 14;
    for (let i = 0; i < lugCount; i++) {
      const a = (i / lugCount) * Math.PI * 2;
      const lug = new THREE.Mesh(lugGeo, sidewallMat);
      lug.position.set(0, Math.cos(a) * radius, Math.sin(a) * radius);
      lug.rotation.x = a;
      spin.add(lug);
    }
  }

  // Outer metallic rim barrel
  const rimRadius = radius * 0.62;
  const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width * 0.86, 22);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, new THREE.MeshStandardMaterial({
    color: 0x20242c,
    metalness: 0.6,
    roughness: 0.4,
  }));
  spin.add(barrel);

  // Outer rim lip ring on both faces
  const lipGeo = new THREE.TorusGeometry(rimRadius, radius * 0.055, 10, 24);
  lipGeo.rotateY(Math.PI / 2);
  for (const side of [-1, 1]) {
    const lip = new THREE.Mesh(lipGeo, rimMat);
    lip.position.x = side * (width * 0.41);
    spin.add(lip);

    // Multi-spoke alloy blades
    const spokeGeo = new THREE.BoxGeometry(width * 0.06, rimRadius * 1.85, radius * 0.095);
    const halfSpokes = Math.ceil(spokes / 2);
    for (let s = 0; s < halfSpokes; s++) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.x = side * (width * 0.41);
      spoke.rotation.x = (s / halfSpokes) * Math.PI;
      spin.add(spoke);
    }

    // Center lock hub nut
    const hubGeo = new THREE.CylinderGeometry(radius * 0.14, radius * 0.17, width * 0.12, 12);
    hubGeo.rotateZ(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, rimMat);
    hub.position.x = side * (width * 0.44);
    spin.add(hub);
  }

  // Non-rotating brake rotor + painted brake caliper inside wheel
  const rotorGeo = new THREE.CylinderGeometry(rimRadius * 0.72, rimRadius * 0.72, width * 0.14, 18);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotorMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    metalness: 0.85,
    roughness: 0.35,
  });
  assembly.add(new THREE.Mesh(rotorGeo, rotorMat));

  const caliperGeo = new THREE.BoxGeometry(width * 0.34, radius * 0.34, radius * 0.24);
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(caliperColor),
    metalness: 0.35,
    roughness: 0.25,
    clearcoat: 0.9,
  });
  const caliper = new THREE.Mesh(caliperGeo, caliperMat);
  caliper.position.set(0, radius * 0.16, -rimRadius * 0.56);
  assembly.add(caliper);

  return {assembly, spin};
}

function addNitroFlame(parent: THREE.Group, pos: THREE.Vector3, radius = 0.14, length = 0.95): THREE.Mesh {
  const geo = new THREE.ConeGeometry(radius, length, 10);
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0, length * 0.5);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(pos);
  mesh.visible = false;
  parent.add(mesh);
  return mesh;
}

function buildDispose(root: THREE.Group): () => void {
  return () => {
    const seenGeo = new Set<THREE.BufferGeometry>();
    const seenMat = new Set<THREE.Material>();
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.geometry && !seenGeo.has(m.geometry)) {
          seenGeo.add(m.geometry);
          m.geometry.dispose();
        }
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        for (const mat of mats) {
          if (mat && !seenMat.has(mat)) {
            seenMat.add(mat);
            mat.dispose();
          }
        }
      }
    });
  };
}

/**
 * Forward direction is -Z (matches all GLTF vehicles in this codebase after alignment).
 */
function buildFormulaCar(style: CarStyle): CustomVehicleInstance {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const nitroFlames: THREE.Mesh[] = [];

  const paintMat = createPaintMat(style.bodyColor, 0.12, 0.62);
  const accentMat = createPaintMat(style.accentColor, 0.16, 0.45);
  const carbonMat = createCarbonMat();
  const chromeMat = createChromeMat();
  const glassMat = createGlassMat(0.82);

  // Underfloor / plank diffuser
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.08, 3.65), carbonMat);
  floor.position.set(0, 0.22, 0.18);
  floor.castShadow = true;
  floor.receiveShadow = true;
  root.add(floor);

  // Rear diffuser strakes
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.55), carbonMat);
    fin.position.set(i * 0.26, 0.28, 1.88);
    root.add(fin);
  }

  // Sculpted side-profile monocoque fuselage via ExtrudeGeometry
  const monoShape = new THREE.Shape();
  monoShape.moveTo(-2.35, 0.24); // nose tip
  monoShape.quadraticCurveTo(-1.8, 0.42, -1.0, 0.58); // sloping nose
  monoShape.lineTo(-0.35, 0.62); // front cockpit edge
  monoShape.lineTo(0.28, 0.64); // rear cockpit edge
  monoShape.lineTo(0.55, 1.02); // airbox roll hoop
  monoShape.lineTo(1.15, 0.98); // engine cover crest
  monoShape.quadraticCurveTo(1.8, 0.86, 2.02, 0.44); // rear taper
  monoShape.lineTo(1.9, 0.24);
  monoShape.closePath();

  const monoGeo = new THREE.ExtrudeGeometry(monoShape, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.06,
    bevelSegments: 4,
  });
  monoGeo.rotateY(Math.PI / 2);
  monoGeo.translate(-0.31, 0, 0);
  const monocoque = new THREE.Mesh(monoGeo, paintMat);
  monocoque.castShadow = true;
  monocoque.receiveShadow = true;
  root.add(monocoque);

  // Accent livery stripe along nose cone and engine cover
  const stripeNose = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 2.0), accentMat);
  stripeNose.position.set(0, 0.55, -1.15);
  stripeNose.rotation.x = 0.14;
  root.add(stripeNose);

  // Shark fin stabilizer
  const finShape = new THREE.Shape();
  finShape.moveTo(0.55, 0.98);
  finShape.lineTo(1.85, 0.82);
  finShape.lineTo(1.95, 0.48);
  finShape.lineTo(0.55, 0.58);
  finShape.closePath();
  const finGeo = new THREE.ExtrudeGeometry(finShape, {depth: 0.05, bevelEnabled: false});
  finGeo.rotateY(Math.PI / 2);
  finGeo.translate(-0.025, 0, 0);
  root.add(new THREE.Mesh(finGeo, accentMat));

  // Aerodynamic sidepods + cooling intakes
  for (const side of [-1, 1]) {
    const podShape = new THREE.Shape();
    podShape.moveTo(-0.55, 0.26);
    podShape.lineTo(-0.52, 0.62);
    podShape.quadraticCurveTo(0.25, 0.66, 1.35, 0.44);
    podShape.lineTo(1.42, 0.26);
    podShape.closePath();
    const podGeo = new THREE.ExtrudeGeometry(podShape, {
      depth: 0.42,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 3,
    });
    podGeo.rotateY(Math.PI / 2);
    const pod = new THREE.Mesh(podGeo, paintMat);
    pod.position.x = side * 0.54 - 0.21;
    pod.castShadow = true;
    root.add(pod);

    // Dark sidepod radiator intake cavity
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.24, 0.12), new THREE.MeshStandardMaterial({
      color: 0x090c12,
      roughness: 0.9,
    }));
    intake.position.set(side * 0.56, 0.44, -0.56);
    root.add(intake);

    // Mirror stalk + pod
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.14), paintMat);
    mirror.position.set(side * 0.56, 0.72, -0.35);
    root.add(mirror);
  }

  // Driver cockpit opening + helmet + visor
  const cockpitRecess = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.78), new THREE.MeshStandardMaterial({
    color: 0x111319,
    roughness: 0.8,
  }));
  cockpitRecess.position.set(0, 0.59, -0.02);
  root.add(cockpitRecess);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18, 20, 16), accentMat);
  helmet.position.set(0, 0.76, 0.08);
  helmet.castShadow = true;
  root.add(helmet);

  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.185, 16, 12, Math.PI * 0.72, Math.PI * 0.56, 0.55, 0.65), glassMat);
  visor.position.copy(helmet.position);
  visor.rotation.y = Math.PI;
  root.add(visor);

  // Halo cockpit protection bar
  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.27, 0.68, 0.34),
    new THREE.Vector3(-0.29, 0.88, -0.05),
    new THREE.Vector3(0, 0.91, -0.34),
    new THREE.Vector3(0.29, 0.88, -0.05),
    new THREE.Vector3(0.27, 0.68, 0.34),
  ]);
  const halo = new THREE.Mesh(new THREE.TubeGeometry(haloCurve, 24, 0.035, 10, false), carbonMat);
  halo.castShadow = true;
  root.add(halo);
  const haloPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.28, 10), carbonMat);
  haloPillar.position.set(0, 0.77, -0.37);
  haloPillar.rotation.x = 0.26;
  root.add(haloPillar);

  // Multi-element Front Wing + endplates
  const fwMain = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.06, 0.42), carbonMat);
  fwMain.position.set(0, 0.17, -2.35);
  fwMain.castShadow = true;
  root.add(fwMain);
  const fwFlap = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.045, 0.24), accentMat);
  fwFlap.position.set(0, 0.24, -2.23);
  fwFlap.rotation.x = 0.22;
  root.add(fwFlap);
  for (const side of [-1, 1]) {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.56), paintMat);
    ep.position.set(side * 1.1, 0.26, -2.32);
    ep.castShadow = true;
    root.add(ep);
  }

  // DRS Rear Wing + swan-neck pylons
  const rwPylonL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.28), carbonMat);
  rwPylonL.position.set(-0.22, 0.68, 2.02);
  const rwPylonR = rwPylonL.clone();
  rwPylonR.position.x = 0.22;
  root.add(rwPylonL, rwPylonR);
  const rwMain = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.07, 0.36), paintMat);
  rwMain.position.set(0, 0.98, 2.12);
  rwMain.rotation.x = -0.14;
  rwMain.castShadow = true;
  root.add(rwMain);
  const rwTop = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.22), accentMat);
  rwTop.position.set(0, 1.14, 2.24);
  rwTop.rotation.x = -0.28;
  root.add(rwTop);
  for (const side of [-1, 1]) {
    const rep = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.54), carbonMat);
    rep.position.set(side * 0.9, 1.0, 2.12);
    rep.castShadow = true;
    root.add(rep);
  }

  // Rear rain light LED strip
  const rainLight = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.16, 0.06),
    new THREE.MeshBasicMaterial({color: 0xff2233})
  );
  rainLight.position.set(0, 0.36, 2.12);
  root.add(rainLight);

  // Exhaust pipe + nitro flame
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.34, 14), chromeMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0, 0.46, 2.08);
  root.add(exhaust);
  nitroFlames.push(addNitroFlame(root, new THREE.Vector3(0, 0.46, 2.2), 0.14, 1.2));

  // Exposed double-wishbone suspension arms
  const armMat = carbonMat;
  const wheelCoords: Array<{x: number; z: number; r: number; w: number; stripe: string}> = [
    {x: -1.04, z: -1.48, r: 0.39, w: 0.38, stripe: '#ef4444'},
    {x: 1.04, z: -1.48, r: 0.39, w: 0.38, stripe: '#ef4444'},
    {x: -1.08, z: 1.44, r: 0.43, w: 0.48, stripe: '#f59e0b'},
    {x: 1.08, z: 1.44, r: 0.43, w: 0.48, stripe: '#f59e0b'},
  ];

  for (const wc of wheelCoords) {
    const {assembly, spin} = buildDetailedWheel({
      radius: wc.r,
      width: wc.w,
      rimColor: '#e2e8f0',
      caliperColor: style.accentColor === '#ef4444' ? '#facc15' : '#ef4444',
      spokes: 8,
      stripeColor: wc.stripe,
    });
    assembly.position.set(wc.x, wc.r, wc.z);
    root.add(assembly);
    wheels.push(spin);

    // Upper & lower wishbone struts to chassis
    const dir = Math.sign(wc.x);
    for (const dy of [-0.08, 0.11]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(wc.x) * 0.72, 0.032, 0.06), armMat);
      arm.position.set(dir * Math.abs(wc.x) * 0.56, wc.r + dy, wc.z - 0.05);
      arm.rotation.z = dir * dy * -0.45;
      root.add(arm);
    }
  }

  return {root, wheels, nitroFlames, dispose: buildDispose(root)};
}

function buildBeachBuggy(style: CarStyle): CustomVehicleInstance {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const nitroFlames: THREE.Mesh[] = [];

  const paintMat = createPaintMat(style.bodyColor, 0.18, 0.35);
  const accentMat = createPaintMat(style.accentColor, 0.2, 0.4);
  const cageMat = new THREE.MeshStandardMaterial({color: 0x1e2430, metalness: 0.72, roughness: 0.32});
  const chromeMat = createChromeMat();
  const darkMat = createDarkTrimMat();
  const glassMat = createGlassMat(0.55);

  // Skid plate & chassis tub
  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.34, 3.05), darkMat);
  tub.position.set(0, 0.54, 0.05);
  tub.castShadow = true;
  root.add(tub);

  // Sculpted fiberglass dune buggy shell
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-1.75, 0.48);
  bodyShape.quadraticCurveTo(-1.45, 0.88, -0.78, 0.94);
  bodyShape.lineTo(-0.2, 0.9);
  bodyShape.lineTo(0.85, 0.92);
  bodyShape.quadraticCurveTo(1.55, 0.86, 1.65, 0.52);
  bodyShape.lineTo(-1.75, 0.48);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.38,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 4,
  });
  bodyGeo.rotateY(Math.PI / 2);
  bodyGeo.translate(-0.69, 0, 0);
  const shell = new THREE.Mesh(bodyGeo, paintMat);
  shell.castShadow = true;
  shell.receiveShadow = true;
  root.add(shell);

  // Flared desert fenders
  for (const side of [-1, 1]) {
    const fFront = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.92), accentMat);
    fFront.position.set(side * 0.9, 0.92, -1.25);
    fFront.rotation.z = side * -0.18;
    root.add(fFront);

    const fRear = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 1.05), accentMat);
    fRear.position.set(side * 0.94, 0.98, 1.15);
    fRear.rotation.z = side * -0.15;
    root.add(fRear);
  }

  // Open cockpit seats
  for (const sx of [-0.34, 0.34]) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.16), darkMat);
    seat.position.set(sx, 1.08, 0.25);
    seat.rotation.x = -0.22;
    root.add(seat);
  }

  // Tubular Roll Cage
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.58, 0.88, -0.78),
      new THREE.Vector3(side * 0.52, 1.56, -0.32),
      new THREE.Vector3(side * 0.52, 1.58, 0.62),
      new THREE.Vector3(side * 0.6, 0.92, 1.38),
    ]);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.045, 8, false), cageMat);
    tube.castShadow = true;
    root.add(tube);
  }
  const crossFront = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.08, 8), cageMat);
  crossFront.rotation.z = Math.PI / 2;
  crossFront.position.set(0, 1.56, -0.32);
  const crossRear = crossFront.clone();
  crossRear.position.set(0, 1.58, 0.62);
  root.add(crossFront, crossRear);

  // Tinted short windshield
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.42, 0.05), glassMat);
  windshield.position.set(0, 1.18, -0.58);
  windshield.rotation.x = -0.52;
  root.add(windshield);

  // Roof lightbar (4 round dune floodlights)
  for (const lx of [-0.36, -0.12, 0.12, 0.36]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.12, 12), chromeMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(lx, 1.66, -0.32);
    root.add(lamp);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.075, 12),
      new THREE.MeshBasicMaterial({color: 0xfef08a})
    );
    lens.position.set(lx, 1.66, -0.382);
    lens.rotation.y = Math.PI;
    root.add(lens);
  }

  // Front chrome bullbar + round headlights
  const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.38, 10), chromeMat);
  bumper.rotation.z = Math.PI / 2;
  bumper.position.set(0, 0.62, -1.9);
  root.add(bumper);
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 12, 10),
      new THREE.MeshBasicMaterial({color: 0xfff7cc})
    );
    hl.position.set(side * 0.46, 0.78, -1.78);
    root.add(hl);
    // Tail lights
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.1, 0.06),
      new THREE.MeshBasicMaterial({color: 0xff2b38})
    );
    tl.position.set(side * 0.48, 0.78, 1.69);
    root.add(tl);
  }

  // Exposed rear engine & twin chrome pipes
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.36, 0.64), chromeMat);
  engineBlock.position.set(0, 0.96, 1.25);
  root.add(engineBlock);
  for (const side of [-1, 1]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.68, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2 - 0.16;
    pipe.position.set(side * 0.28, 1.06, 1.72);
    root.add(pipe);
    nitroFlames.push(addNitroFlame(root, new THREE.Vector3(side * 0.28, 1.1, 2.02), 0.12, 0.95));
  }

  // Beach whip antenna with orange pennant
  const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 1.35, 6), cageMat);
  whip.position.set(-0.62, 1.6, 1.36);
  whip.rotation.x = -0.18;
  root.add(whip);
  const flag = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.32, 3),
    new THREE.MeshStandardMaterial({color: 0xff5a1f, roughness: 0.6})
  );
  flag.rotation.z = -Math.PI / 2;
  flag.position.set(-0.48, 2.22, 1.48);
  root.add(flag);

  // Rear wing
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.07, 0.34), paintMat);
  wing.position.set(0, 1.46, 1.62);
  wing.rotation.x = -0.14;
  wing.castShadow = true;
  root.add(wing);

  // Chunky knobby dune wheels
  const wheelSpec = [
    {x: -1.04, z: -1.26, r: 0.44, w: 0.38},
    {x: 1.04, z: -1.26, r: 0.44, w: 0.38},
    {x: -1.12, z: 1.18, r: 0.52, w: 0.48},
    {x: 1.12, z: 1.18, r: 0.52, w: 0.48},
  ];
  for (const ws of wheelSpec) {
    const {assembly, spin} = buildDetailedWheel({
      radius: ws.r,
      width: ws.w,
      rimColor: '#fbbf24',
      caliperColor: '#ef4444',
      spokes: 5,
      knobby: true,
    });
    assembly.position.set(ws.x, ws.r, ws.z);
    root.add(assembly);
    wheels.push(spin);

    // Suspension coil-over strut
    const dir = Math.sign(ws.x);
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.56, 8), accentMat);
    strut.position.set(dir * 0.72, ws.r + 0.25, ws.z);
    strut.rotation.z = dir * 0.42;
    root.add(strut);
  }

  return {root, wheels, nitroFlames, dispose: buildDispose(root)};
}

function buildRallyCoupe(style: CarStyle): CustomVehicleInstance {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const nitroFlames: THREE.Mesh[] = [];

  const paintMat = createPaintMat(style.bodyColor, 0.14, 0.58);
  const accentMat = createPaintMat(style.accentColor, 0.18, 0.4);
  const carbonMat = createCarbonMat();
  const glassMat = createGlassMat(0.72);
  const chromeMat = createChromeMat();

  // Widebody coupe profile via ExtrudeGeometry
  const prof = new THREE.Shape();
  prof.moveTo(-2.15, 0.3);
  prof.lineTo(-2.18, 0.56);
  prof.quadraticCurveTo(-1.82, 0.82, -0.95, 0.88);
  prof.lineTo(-0.32, 1.38); // windshield
  prof.lineTo(0.88, 1.38); // roofline
  prof.quadraticCurveTo(1.52, 1.24, 1.98, 0.94); // fastback
  prof.lineTo(2.08, 0.58);
  prof.lineTo(2.02, 0.3);
  prof.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(prof, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.07,
    bevelSegments: 4,
  });
  bodyGeo.rotateY(Math.PI / 2);
  bodyGeo.translate(-0.86, 0, 0);
  const body = new THREE.Mesh(bodyGeo, paintMat);
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);

  // Dark greenhouse wraparound glass
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.42, 1.62), glassMat);
  cabinGlass.position.set(0, 1.15, 0.24);
  root.add(cabinGlass);

  // Front splitter & racing stripe
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.08, 0.36), carbonMat);
  splitter.position.set(0, 0.26, -2.14);
  root.add(splitter);

  const hoodScoop = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.56), accentMat);
  hoodScoop.position.set(0, 0.93, -1.35);
  root.add(hoodScoop);

  const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.46), carbonMat);
  roofScoop.position.set(0, 1.5, 0.08);
  root.add(roofScoop);

  // Widebody fender flares & mudflaps
  for (const side of [-1, 1]) {
    for (const z of [-1.28, 1.24]) {
      const flare = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.96), paintMat);
      flare.position.set(side * 0.96, 0.56, z);
      flare.castShadow = true;
      root.add(flare);
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.26, 0.04), accentMat);
      flap.position.set(side * 0.92, 0.26, z + 0.48);
      root.add(flap);
    }
    // Side stripe decal
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 2.2), accentMat);
    stripe.position.set(side * 0.96, 0.62, 0);
    root.add(stripe);
  }

  // Front grille + Rally 4-lamp LED pod
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.22, 0.08), new THREE.MeshStandardMaterial({
    color: 0x0b0e14,
    roughness: 0.9,
  }));
  grille.position.set(0, 0.52, -2.23);
  root.add(grille);

  for (const lx of [-0.42, -0.14, 0.14, 0.42]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.14, 12), chromeMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(lx, 0.78, -2.14);
    root.add(pod);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.08, 12),
      new THREE.MeshBasicMaterial({color: 0xe0f2fe})
    );
    lens.position.set(lx, 0.78, -2.215);
    lens.rotation.y = Math.PI;
    root.add(lens);
  }

  // Headlights & Taillights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(
      new THREE.BoxGeometry(0.34, 0.12, 0.06),
      new THREE.MeshBasicMaterial({color: 0xffffff})
    );
    hl.position.set(side * 0.68, 0.72, -2.21);
    root.add(hl);
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.06),
      new THREE.MeshBasicMaterial({color: 0xff2233})
    );
    tl.position.set(side * 0.62, 0.78, 2.13);
    root.add(tl);
  }

  // Twin-plane WRC Rear Wing
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.34), paintMat);
    strut.position.set(side * 0.62, 1.24, 1.88);
    root.add(strut);
  }
  const wingTop = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.07, 0.34), paintMat);
  wingTop.position.set(0, 1.48, 1.94);
  wingTop.rotation.x = -0.1;
  wingTop.castShadow = true;
  root.add(wingTop);
  const wingMid = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.055, 0.24), accentMat);
  wingMid.position.set(0, 1.28, 1.98);
  root.add(wingMid);

  // Twin exhaust + nitro flames
  for (const side of [-1, 1]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.26, 12), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(side * 0.46, 0.36, 2.12);
    root.add(ex);
    nitroFlames.push(addNitroFlame(root, new THREE.Vector3(side * 0.46, 0.36, 2.24), 0.12, 1.0));
  }

  // OZ-style multi-spoke rally wheels (gold/silver)
  for (const wc of [
    {x: -0.94, z: -1.28},
    {x: 0.94, z: -1.28},
    {x: -0.96, z: 1.24},
    {x: 0.96, z: 1.24},
  ]) {
    const {assembly, spin} = buildDetailedWheel({
      radius: 0.39,
      width: 0.31,
      rimColor: '#facc15',
      caliperColor: '#ef4444',
      spokes: 10,
    });
    assembly.position.set(wc.x, 0.39, wc.z);
    root.add(assembly);
    wheels.push(spin);
  }

  return {root, wheels, nitroFlames, dispose: buildDispose(root)};
}

/**
 * Iconic 3-Wheel Keke (Auto-Rickshaw / Tuk-Tuk) — Classic Yellow/Green or Turbo Street edition.
 */
function buildKekeCar(style: CarStyle, isTurbo: boolean): CustomVehicleInstance {
  const root = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const nitroFlames: THREE.Mesh[] = [];

  const paintMat = createPaintMat(style.bodyColor, 0.18, 0.28);
  const accentMat = createPaintMat(style.accentColor, 0.22, 0.3);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: isTurbo ? 0x0f172a : 0x15803d,
    roughness: 0.65,
    metalness: 0.12,
  });
  const trimMat = createDarkTrimMat();
  const chromeMat = createChromeMat();
  const glassMat = createGlassMat(0.42);
  const seatMat = new THREE.MeshStandardMaterial({color: 0x3b2f2f, roughness: 0.82, metalness: 0.05});

  // Flat steel floorboard chassis
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 2.55), trimMat);
  floor.position.set(0, 0.36, 0.08);
  floor.castShadow = true;
  root.add(floor);

  // Curved iconic front apron / fairing
  const apronShape = new THREE.Shape();
  apronShape.moveTo(-1.38, 0.38);
  apronShape.quadraticCurveTo(-1.5, 0.72, -1.24, 1.18);
  apronShape.lineTo(-0.78, 1.18);
  apronShape.lineTo(-0.84, 0.38);
  apronShape.closePath();
  const apronGeo = new THREE.ExtrudeGeometry(apronShape, {
    depth: 1.24,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 4,
  });
  apronGeo.rotateY(Math.PI / 2);
  apronGeo.translate(-0.62, 0, 0);
  const apron = new THREE.Mesh(apronGeo, paintMat);
  apron.castShadow = true;
  apron.receiveShadow = true;
  root.add(apron);

  // Lower rear passenger tub & engine bay
  const rearTub = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.68, 1.38), paintMat);
  rearTub.position.set(0, 0.72, 0.68);
  rearTub.castShadow = true;
  rearTub.receiveShadow = true;
  root.add(rearTub);

  // Classic green/accent waist stripe wrap
  const waistStripe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 1.4), accentMat);
  waistStripe.position.set(0, 0.94, 0.68);
  root.add(waistStripe);

  // Rear curved mudguards over rear wheels
  for (const side of [-1, 1]) {
    const guard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.28, 16, 1, false, 0, Math.PI),
      accentMat
    );
    guard.rotation.z = Math.PI / 2;
    guard.position.set(side * 0.78, 0.34, 0.88);
    root.add(guard);
  }

  // Front wheel fork + curved fender
  const frontFender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.28, 16, 1, false, 0, Math.PI),
    accentMat
  );
  frontFender.rotation.z = Math.PI / 2;
  frontFender.position.set(0, 0.34, -1.24);
  root.add(frontFender);

  const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.65, 10), chromeMat);
  fork.position.set(0, 0.58, -1.2);
  fork.rotation.x = 0.18;
  root.add(fork);

  // Driver seat + handlebar
  const drvSeat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.42), seatMat);
  drvSeat.position.set(0, 0.78, -0.34);
  root.add(drvSeat);
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.66, 8), chromeMat);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.08, -0.78);
  root.add(handlebar);

  // Passenger cushioned bench + backrest
  const benchBase = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.2, 0.54), seatMat);
  benchBase.position.set(0, 0.86, 0.68);
  const benchBack = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.56, 0.16), seatMat);
  benchBack.position.set(0, 1.18, 0.96);
  root.add(benchBase, benchBack);

  // Panoramic front windshield + single wiper arm
  const wsFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.74, 0.07), trimMat);
  wsFrame.position.set(0, 1.48, -1.0);
  wsFrame.rotation.x = -0.2;
  root.add(wsFrame);
  const wsGlass = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.62, 0.08), glassMat);
  wsGlass.position.set(0, 1.48, -1.0);
  wsGlass.rotation.x = -0.2;
  root.add(wsGlass);
  const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.42, 0.03), chromeMat);
  wiper.position.set(0.06, 1.42, -1.06);
  wiper.rotation.set(-0.2, 0, -0.45);
  root.add(wiper);

  // Side canopy tubular rails
  for (const side of [-1, 1]) {
    const pillarF = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.88, 8), chromeMat);
    pillarF.position.set(side * 0.64, 1.48, -0.25);
    const pillarR = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.92, 8), chromeMat);
    pillarR.position.set(side * 0.66, 1.48, 1.16);
    root.add(pillarF, pillarR);
  }

  // Curved arched fabric/hardtop Keke canopy roof
  const roofCurve = new THREE.Shape();
  roofCurve.moveTo(-1.02, 1.84);
  roofCurve.quadraticCurveTo(0.12, 2.08, 1.28, 1.9);
  roofCurve.lineTo(1.28, 1.78);
  roofCurve.quadraticCurveTo(0.12, 1.94, -0.96, 1.74);
  roofCurve.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofCurve, {
    depth: 1.42,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 3,
  });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-0.71, 0, 0);
  const roof = new THREE.Mesh(roofGeo, canopyMat);
  roof.castShadow = true;
  root.add(roof);

  // Iconic twin circular headlights + amber blinkers
  for (const side of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.14, 14), chromeMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(side * 0.42, 0.86, -1.42);
    root.add(bezel);
    const lens = new THREE.Mesh(
      new THREE.CircleGeometry(0.105, 14),
      new THREE.MeshBasicMaterial({color: 0xfff8cc})
    );
    lens.position.set(side * 0.42, 0.86, -1.495);
    lens.rotation.y = Math.PI;
    root.add(lens);

    const blinker = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.07, 0.08),
      new THREE.MeshBasicMaterial({color: 0xf59e0b})
    );
    blinker.position.set(side * 0.62, 0.86, -1.35);
    root.add(blinker);

    // Rear taillights
    const tl = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.1, 0.07),
      new THREE.MeshBasicMaterial({color: 0xff2233})
    );
    tl.position.set(side * 0.52, 0.72, 1.38);
    root.add(tl);
  }

  // Front chrome bumper bar
  const bumper = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 1.34, 10), chromeMat);
  bumper.rotation.z = Math.PI / 2;
  bumper.position.set(0, 0.42, -1.52);
  root.add(bumper);

  // Turbo Street Keke extras: rear wing + dual chrome exhausts + glowing under-strip
  if (isTurbo) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.06, 0.3), accentMat);
    wing.position.set(0, 2.02, 1.32);
    wing.rotation.x = -0.14;
    wing.castShadow = true;
    root.add(wing);
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.2), chromeMat);
      pylon.position.set(side * 0.48, 1.9, 1.24);
      root.add(pylon);
      const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.38, 12), chromeMat);
      ex.rotation.x = Math.PI / 2;
      ex.position.set(side * 0.42, 0.42, 1.48);
      root.add(ex);
      nitroFlames.push(addNitroFlame(root, new THREE.Vector3(side * 0.42, 0.42, 1.66), 0.12, 1.05));
    }
    const hoodScoop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.3), accentMat);
    hoodScoop.position.set(0, 1.99, -0.15);
    root.add(hoodScoop);
  } else {
    // Classic single exhaust
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.32, 10), chromeMat);
    ex.rotation.x = Math.PI / 2;
    ex.position.set(0.38, 0.34, 1.44);
    root.add(ex);
    nitroFlames.push(addNitroFlame(root, new THREE.Vector3(0.38, 0.34, 1.6), 0.09, 0.72));
  }

  // 3-Wheel Delta Layout: 1 Front + 2 Rear
  const frontW = buildDetailedWheel({
    radius: 0.28,
    width: 0.18,
    rimColor: isTurbo ? '#38bdf8' : '#e5e7eb',
    caliperColor: '#ef4444',
    spokes: 6,
  });
  frontW.assembly.position.set(0, 0.28, -1.24);
  root.add(frontW.assembly);
  wheels.push(frontW.spin);

  for (const side of [-1, 1]) {
    const rw = buildDetailedWheel({
      radius: 0.31,
      width: 0.22,
      rimColor: isTurbo ? '#38bdf8' : '#e5e7eb',
      caliperColor: isTurbo ? '#0ea5e9' : '#16a34a',
      spokes: 6,
    });
    rw.assembly.position.set(side * 0.78, 0.31, 0.88);
    root.add(rw.assembly);
    wheels.push(rw.spin);
  }

  return {root, wheels, nitroFlames, dispose: buildDispose(root)};
}

export function createCustomVehicle(style: CarStyle): CustomVehicleInstance {
  switch (style.modelId) {
    case 'formula':
      return buildFormulaCar(style);
    case 'buggy':
      return buildBeachBuggy(style);
    case 'rally':
      return buildRallyCoupe(style);
    case 'keke':
      return buildKekeCar(style, false);
    case 'keke-turbo':
      return buildKekeCar(style, true);
    default:
      return buildFormulaCar(style);
  }
}
