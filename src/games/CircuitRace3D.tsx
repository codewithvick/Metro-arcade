import {
  ArrowLeft,
  Coins,
  Flag,
  Flame,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Trophy,
} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {CountdownOverlay, PauseModal, useGameCountdown} from '../components/GameOverlayControls';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {
  createGltfCarInstance,
  createTrafficVehicleInstance,
  preloadOfflineModels,
  type GltfCarInstance,
  type TrafficModelId,
} from '../game/gltfAssets';
import {createCustomVehicle, isCustomProceduralCar} from '../game/customVehicles';
import {buildCyberCar, buildTankCar} from '../game/models';
import {
  TRACK_LOCATIONS,
  buildPalmTree,
  createCoastalAsphaltTexture,
  createCurbTexture,
  createSandTexture,
  createSkyDome,
  type TrackLocationId,
} from '../game/scenery';
import {CAR_STYLES} from '../game/skins';
import {soundFX} from '../game/sound';
import {createProceduralTextures} from '../game/textures';
import type {GameSettings} from '../game/types';

interface CircuitRace3DProps {
  bestScore: number;
  coins: number;
  unlockedCars: string[];
  selectedCarId: string;
  settings: GameSettings;
  onSelectOrBuyCar: (carId: string) => void;
  onFinishRun: (
    score: number,
    coinsEarned: number,
    distanceMeters: number,
    wonRace: boolean,
  ) => void;
  onExit: () => void;
}

const STRAIGHT_LEN = 88;
const CURVE_RADIUS = 34;
const TRACK_HALF_WIDTH = 9.0;
const HALF_PI_R = Math.PI * CURVE_RADIUS;
const LAP_LENGTH = STRAIGHT_LEN * 2 + HALF_PI_R * 2;
const TOTAL_LAPS = 3;

interface TrackSample {
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  normal: THREE.Vector3;
  isCurve: boolean;
}

function sampleOvalTrack(rawS: number): TrackSample {
  const s = ((rawS % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
  const xHalf = STRAIGHT_LEN * 0.5;

  if (s < STRAIGHT_LEN) {
    const x = -xHalf + s;
    return {
      pos: new THREE.Vector3(x, 0, CURVE_RADIUS),
      tangent: new THREE.Vector3(1, 0, 0),
      normal: new THREE.Vector3(0, 0, 1),
      isCurve: false,
    };
  }

  const s2 = s - STRAIGHT_LEN;
  if (s2 < HALF_PI_R) {
    const theta = Math.PI * 0.5 - s2 / CURVE_RADIUS;
    const x = xHalf + Math.cos(theta) * CURVE_RADIUS;
    const z = Math.sin(theta) * CURVE_RADIUS;
    return {
      pos: new THREE.Vector3(x, 0, z),
      tangent: new THREE.Vector3(Math.sin(theta), 0, -Math.cos(theta)),
      normal: new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta)),
      isCurve: true,
    };
  }

  const s3 = s2 - HALF_PI_R;
  if (s3 < STRAIGHT_LEN) {
    const x = xHalf - s3;
    return {
      pos: new THREE.Vector3(x, 0, -CURVE_RADIUS),
      tangent: new THREE.Vector3(-1, 0, 0),
      normal: new THREE.Vector3(0, 0, -1),
      isCurve: false,
    };
  }

  const s4 = s3 - STRAIGHT_LEN;
  const theta = -Math.PI * 0.5 - s4 / CURVE_RADIUS;
  const x = -xHalf + Math.cos(theta) * CURVE_RADIUS;
  const z = Math.sin(theta) * CURVE_RADIUS;
  return {
    pos: new THREE.Vector3(x, 0, z),
    tangent: new THREE.Vector3(Math.sin(theta), 0, -Math.cos(theta)),
    normal: new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta)),
    isCurve: true,
  };
}

function worldToMiniMap(x: number, z: number): {mx: number; my: number} {
  return {
    mx: 60 + (x / 92) * 52,
    my: 38 + (z / 54) * 28,
  };
}

function createRoadSignTexture(label: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#060a14';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 82);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createChevronTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#060912';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 14;
  ctx.strokeRect(4, 4, 120, 120);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(26, 22);
  ctx.lineTo(66, 64);
  ctx.lineTo(26, 106);
  ctx.lineTo(48, 106);
  ctx.lineTo(88, 64);
  ctx.lineTo(48, 22);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface RivalCar {
  s: number;
  laneOffset: number;
  targetOffset: number;
  baseSpeed: number;
  mesh: THREE.Group;
  wheels: THREE.Object3D[];
  instance: GltfCarInstance | null;
}

export function CircuitRace3D({
  bestScore,
  coins,
  unlockedCars,
  selectedCarId,
  settings,
  onSelectOrBuyCar,
  onFinishRun,
  onExit,
}: CircuitRace3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'countdown' | 'playing' | 'paused' | 'finished'>('menu');
  const [locationId, setLocationId] = useState<TrackLocationId>('barcelona');
  const phaseRef = useRef<'menu' | 'countdown' | 'playing' | 'paused' | 'finished'>('menu');
  const {countdownStep, startCountdown, cancelCountdown} = useGameCountdown();
  const [hud, setHud] = useState<{
    speedKmh: number;
    lap: number;
    position: number;
    score: number;
    nitro: number;
    nitroActive: boolean;
    lapTimeSec: number;
    earnedCoins: number;
    won: boolean;
    introBanner: boolean;
    playerDot: {mx: number; my: number};
    rivalDots: Array<{mx: number; my: number}>;
  }>({
    speedKmh: 0,
    lap: 1,
    position: 1,
    score: 0,
    nitro: 100,
    nitroActive: false,
    lapTimeSec: 0,
    earnedCoins: 0,
    won: false,
    introBanner: false,
    playerDot: {mx: 60, my: 56},
    rivalDots: [],
  });

  const keysRef = useRef({left: false, right: false, boost: false, brake: false});
  const startTriggerRef = useRef<(() => void) | null>(null);
  const goRaceRef = useRef<(() => void) | null>(null);
  const onFinishRunRef = useRef(onFinishRun);
  onFinishRunRef.current = onFinishRun;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  const activeCarStyle = CAR_STYLES.find((c) => c.id === selectedCarId) || CAR_STYLES[0];
  const activeLocation =
    TRACK_LOCATIONS.find((l) => l.id === locationId) || TRACK_LOCATIONS[2];

  useEffect(() => {
    preloadOfflineModels();
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const loc = TRACK_LOCATIONS.find((l) => l.id === locationId) || TRACK_LOCATIONS[2];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(loc.fogHex);
    scene.fog = new THREE.FogExp2(loc.fogHex, 0.0038);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const isCoastal = locationId === 'barcelona';
    const skyDome = createSkyDome(loc.skyTop, loc.skyMid, loc.skyBottom, track, 300, isCoastal);
    scene.add(skyDome);

    const camera = new THREE.PerspectiveCamera(
      settings.fov,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      440,
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: settings.graphicsQuality === 'high',
      powerPreference: 'high-performance',
    });
    const probeCanvas = renderer.domElement;
    const gl = renderer.getContext();
    let isSoftwareGl = false;
    try {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const str = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)).toLowerCase();
        isSoftwareGl = str.includes('swiftshader') || str.includes('llvmpipe');
      }
    } catch {
      isSoftwareGl = false;
    }

    renderer.setPixelRatio(
      isSoftwareGl
        ? 1
        : Math.min(window.devicePixelRatio || 1, settings.graphicsQuality === 'high' ? 1.75 : 1.1),
    );
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const hemiGround =
      locationId === 'nevada' ? 0xd97706 : locationId === 'barcelona' ? 0x0284c7 : 0x334155;
    scene.add(new THREE.HemisphereLight(0xf0f9ff, hemiGround, 1.25));
    const sun = new THREE.DirectionalLight(0xfffbeb, 2.35);
    sun.position.set(45, 70, 35);
    scene.add(sun);

    const textures = createProceduralTextures(
      Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    );

    // Biome Ground & Infield (golden-hour coastal turquoise ocean + sunlit sand beach)
    const groundColor =
      locationId === 'barcelona' ? 0x0891b2 : locationId === 'nevada' ? 0xd99b66 : 0x1e293b;
    const groundMat = track(
      new THREE.MeshPhysicalMaterial({
        color: groundColor,
        roughness: locationId === 'barcelona' ? 0.16 : 0.88,
        metalness: locationId === 'barcelona' ? 0.25 : 0.08,
        clearcoat: locationId === 'barcelona' ? 1.0 : 0,
      }),
    );
    const ground = new THREE.Mesh(track(new THREE.PlaneGeometry(460, 460)), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.06;
    scene.add(ground);

    const infieldMat = track(
      locationId === 'barcelona'
        ? new THREE.MeshStandardMaterial({
            map: createSandTexture(track),
            roughness: 0.92,
            metalness: 0.02,
          })
        : new THREE.MeshStandardMaterial({
            color: locationId === 'nevada' ? 0xc28550 : 0x0f172a,
            roughness: 0.82,
            metalness: 0.12,
          }),
    );
    const infield = new THREE.Mesh(
      track(
        new THREE.BoxGeometry(
          STRAIGHT_LEN + 24,
          0.22,
          (CURVE_RADIUS - TRACK_HALF_WIDTH - 2) * 2,
        ),
      ),
      infieldMat,
    );
    infield.position.y = 0.02;
    scene.add(infield);

    // Biome props around track
    if (locationId === 'barcelona') {
      for (let i = -3; i <= 3; i++) {
        const p = buildPalmTree(track, 6.2 + (Math.abs(i) % 2) * 1.4, i % 2 === 0 ? 0.8 : -0.8);
        p.position.set(i * 13, 0.1, (i % 2 === 0 ? -1 : 1) * 4.5);
        p.rotation.y = i * 1.1;
        scene.add(p);
      }
    } else if (locationId === 'nevada') {
      const mesaMat = track(new THREE.MeshStandardMaterial({color: 0xb45309, roughness: 0.9}));
      for (const [mx, mz, mw, mh] of [
        [-115, -75, 28, 22],
        [118, -72, 32, 26],
        [0, -95, 42, 20],
        [-118, 65, 26, 18],
        [116, 70, 30, 21],
      ] as Array<[number, number, number, number]>) {
        const m = new THREE.Mesh(track(new THREE.CylinderGeometry(mw * 0.65, mw, mh, 7)), mesaMat);
        m.position.set(mx, mh * 0.45, mz);
        scene.add(m);
      }
    }

    // Build closed asphalt track ribbon + curbs
    const STEPS = 180;
    const roadPositions: number[] = [];
    const roadUvs: number[] = [];
    const roadIndices: number[] = [];
    const innerCurbPositions: number[] = [];
    const outerCurbPositions: number[] = [];
    const curbIndices: number[] = [];

    for (let i = 0; i <= STEPS; i++) {
      const s = (i / STEPS) * LAP_LENGTH;
      const sample = sampleOvalTrack(s);
      const p = sample.pos;
      const n = sample.normal;

      const lPt = p.clone().addScaledVector(n, -TRACK_HALF_WIDTH);
      const rPt = p.clone().addScaledVector(n, TRACK_HALF_WIDTH);
      roadPositions.push(lPt.x, 0.02, lPt.z, rPt.x, 0.02, rPt.z);
      roadUvs.push(0, s * 0.14, 1, s * 0.14);

      const iIn = p.clone().addScaledVector(n, -TRACK_HALF_WIDTH - 0.8);
      const iOut = p.clone().addScaledVector(n, -TRACK_HALF_WIDTH);
      innerCurbPositions.push(iIn.x, 0.18, iIn.z, iOut.x, 0.05, iOut.z);

      const oIn = p.clone().addScaledVector(n, TRACK_HALF_WIDTH);
      const oOut = p.clone().addScaledVector(n, TRACK_HALF_WIDTH + 0.8);
      outerCurbPositions.push(oIn.x, 0.05, oIn.z, oOut.x, 0.18, oOut.z);

      if (i < STEPS) {
        const idx = i * 2;
        roadIndices.push(idx, idx + 2, idx + 1, idx + 1, idx + 2, idx + 3);
        curbIndices.push(idx, idx + 2, idx + 1, idx + 1, idx + 2, idx + 3);
      }
    }

    const roadGeo = track(new THREE.BufferGeometry());
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const roadTex = createCoastalAsphaltTexture(track, true);
    roadTex.repeat.set(1, 0.08);
    const roadMesh = new THREE.Mesh(
      roadGeo,
      track(
        new THREE.MeshStandardMaterial({
          map: roadTex,
          roughness: 0.68,
          metalness: 0.08,
        }),
      ),
    );
    scene.add(roadMesh);

    // Classic painted red-and-white racing curbs on inner & outer borders
    const curbUvs: number[] = [];
    for (let i = 0; i <= STEPS; i++) {
      const s = (i / STEPS) * LAP_LENGTH;
      curbUvs.push(0, s * 0.25, 1, s * 0.25);
    }
    const curbTex = createCurbTexture(track);
    curbTex.repeat.set(1, 1);
    const curbMat = track(
      new THREE.MeshStandardMaterial({
        map: curbTex,
        roughness: 0.55,
      }),
    );

    const innerCurbGeo = track(new THREE.BufferGeometry());
    innerCurbGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerCurbPositions, 3));
    innerCurbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
    innerCurbGeo.setIndex(curbIndices);
    innerCurbGeo.computeVertexNormals();
    scene.add(new THREE.Mesh(innerCurbGeo, curbMat));

    const outerCurbGeo = track(new THREE.BufferGeometry());
    outerCurbGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerCurbPositions, 3));
    outerCurbGeo.setAttribute('uv', new THREE.Float32BufferAttribute(curbUvs, 2));
    outerCurbGeo.setIndex(curbIndices);
    outerCurbGeo.computeVertexNormals();
    scene.add(new THREE.Mesh(outerCurbGeo, curbMat));

    // Start/Finish Gantry at s = 18
    const finishS = 18;
    const finishSample = sampleOvalTrack(finishS);
    const gantryGroup = new THREE.Group();
    gantryGroup.position.copy(finishSample.pos);
    gantryGroup.rotation.y = Math.atan2(finishSample.tangent.x, finishSample.tangent.z);

    const pillarMat = track(
      new THREE.MeshStandardMaterial({color: 0x0f172a, metalness: 0.8, roughness: 0.3}),
    );
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.9, 8.2, 0.9)), pillarMat);
      col.position.set(side * (TRACK_HALF_WIDTH + 0.6), 4.1, 0);
      gantryGroup.add(col);
    }
    const signBannerTex = track(
      createRoadSignTexture(`${loc.name} GP  ·  START / FINISH`, '#10b981'),
    );
    const headerBeam = new THREE.Mesh(
      track(new THREE.BoxGeometry(TRACK_HALF_WIDTH * 2 + 2.2, 2.3, 0.95)),
      track(
        new THREE.MeshStandardMaterial({
          map: signBannerTex,
          emissiveMap: signBannerTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.65,
        }),
      ),
    );
    headerBeam.position.set(0, 7.6, 0);
    gantryGroup.add(headerBeam);

    const checkLine = new THREE.Mesh(
      track(new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 1.92, 2.2)),
      track(new THREE.MeshBasicMaterial({color: 0xf8fafc})),
    );
    checkLine.rotation.x = -Math.PI / 2;
    checkLine.position.y = 0.035;
    gantryGroup.add(checkLine);
    scene.add(gantryGroup);

    // Tiered Spectator Grandstands along straightaways
    const buildGrandstand = (centerX: number, zPos: number, facingSign: number) => {
      const stand = new THREE.Group();
      stand.position.set(centerX, 0, zPos);
      if (facingSign < 0) stand.rotation.y = Math.PI;

      const baseMat = track(
        new THREE.MeshStandardMaterial({color: 0x0b1120, metalness: 0.45, roughness: 0.6}),
      );
      const seatBlueMat = track(
        new THREE.MeshStandardMaterial({color: 0x10b981, roughness: 0.45}),
      );
      const whiteTrimMat = track(
        new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.35}),
      );

      for (let tier = 0; tier < 5; tier++) {
        const step = new THREE.Mesh(
          track(new THREE.BoxGeometry(46, 0.9, 1.8)),
          tier % 2 === 0 ? seatBlueMat : baseMat,
        );
        step.position.set(0, 0.6 + tier * 0.9, tier * 1.5);
        stand.add(step);
      }
      const roof = new THREE.Mesh(
        track(new THREE.BoxGeometry(48, 0.45, 9.5)),
        whiteTrimMat,
      );
      roof.position.set(0, 8.8, 3.6);
      roof.rotation.x = 0.14;
      stand.add(roof);

      for (const sx of [-21, 0, 21]) {
        const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.55, 8.6, 0.55)), baseMat);
        post.position.set(sx, 4.3, 6.8);
        stand.add(post);

        const flood = new THREE.Mesh(
          track(new THREE.BoxGeometry(3.2, 0.7, 0.5)),
          track(new THREE.MeshBasicMaterial({color: 0xe0f2fe})),
        );
        flood.position.set(sx, 9.5, 0.6);
        stand.add(flood);
      }
      scene.add(stand);
    };

    buildGrandstand(0, CURVE_RADIUS + TRACK_HALF_WIDTH + 4.5, -1);
    buildGrandstand(0, -CURVE_RADIUS - TRACK_HALF_WIDTH - 4.5, 1);

    // Corner Chevron Road Signs
    const chevronTex = track(createChevronTexture());
    const chevronMat = track(
      new THREE.MeshStandardMaterial({
        map: chevronTex,
        emissiveMap: chevronTex,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      }),
    );
    const postMat = track(
      new THREE.MeshStandardMaterial({color: 0xe2e8f0, metalness: 0.7, roughness: 0.3}),
    );

    for (let i = 0; i < STEPS; i += 5) {
      const s = (i / STEPS) * LAP_LENGTH;
      const sample = sampleOvalTrack(s);
      if (!sample.isCurve) continue;
      const signGroup = new THREE.Group();
      const pos = sample.pos.clone().addScaledVector(sample.normal, TRACK_HALF_WIDTH + 1.8);
      signGroup.position.copy(pos);
      signGroup.lookAt(sample.pos.x, 1.4, sample.pos.z);

      const post = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6)),
        postMat,
      );
      post.position.y = 1.1;
      signGroup.add(post);

      const board = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 1.5, 0.14)), chevronMat);
      board.position.y = 2.2;
      signGroup.add(board);
      scene.add(signGroup);
    }

    const sectorSigns = [
      {s: 66, text: 'TURN 1  ·  APEX 200M', accent: '#38bdf8'},
      {s: STRAIGHT_LEN + HALF_PI_R + 40, text: 'BACK STRAIGHT  ·  DRIFT', accent: '#ffffff'},
    ];
    for (const ss of sectorSigns) {
      const sample = sampleOvalTrack(ss.s);
      const arch = new THREE.Group();
      arch.position.copy(sample.pos);
      arch.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z);
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.5, 6.2, 0.5)), pillarMat);
        leg.position.set(side * (TRACK_HALF_WIDTH + 0.6), 3.1, 0);
        arch.add(leg);
      }
      const tex = track(createRoadSignTexture(ss.text, ss.accent));
      const panel = new THREE.Mesh(
        track(new THREE.BoxGeometry(TRACK_HALF_WIDTH * 1.9, 1.75, 0.5)),
        track(
          new THREE.MeshStandardMaterial({
            map: tex,
            emissiveMap: tex,
            emissive: 0xffffff,
            emissiveIntensity: 0.45,
          }),
        ),
      );
      panel.position.y = 6.0;
      arch.add(panel);
      scene.add(arch);
    }

    // Turbo Drift Pads
    const padSList = [52, 195, 248, 360];
    for (const ps of padSList) {
      const sample = sampleOvalTrack(ps);
      const pad = new THREE.Mesh(
        track(new THREE.BoxGeometry(4.4, 0.08, 7.6)),
        track(new THREE.MeshBasicMaterial({color: 0x38bdf8})),
      );
      pad.position.copy(sample.pos);
      pad.position.y = 0.05;
      pad.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z);
      scene.add(pad);
    }

    // Player Vehicle (supports realistic GLTF cars, Tank, Formula, Beach Buggy, Rally & Kekes)
    const playerContainer = new THREE.Group();
    scene.add(playerContainer);
    let playerGltf: GltfCarInstance | null = null;
    const isCustom = isCustomProceduralCar(activeCarStyle.modelId);
    const fallbackPlayerRig = (() => {
      if (activeCarStyle.modelId === 'tank') return buildTankCar(activeCarStyle, track);
      if (isCustom) {
        const inst = createCustomVehicle(activeCarStyle);
        const flamesGroup = new THREE.Group();
        inst.nitroFlames.forEach((f) => {
          f.parent?.remove(f);
          flamesGroup.add(f);
        });
        inst.root.add(flamesGroup);
        return {root: inst.root, wheels: inst.wheels, nitroFlames: flamesGroup};
      }
      return buildCyberCar(activeCarStyle, track);
    })();
    const fallbackPlayer = fallbackPlayerRig.root;
    playerContainer.add(fallbackPlayer);

    // Live 3D Fire Nitro Particle Pool attached inside playerContainer local frame (+Z rear)
    const fireParticles: Array<{
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      life: number;
      maxLife: number;
    }> = [];
    const fGeo = track(new THREE.BoxGeometry(0.16, 0.16, 0.36));
    const fColors = [0x38bdf8, 0x0ea5e9, 0xf97316, 0xfacc15];
    for (let i = 0; i < 20; i++) {
      const mesh = new THREE.Mesh(
        fGeo,
        track(
          new THREE.MeshBasicMaterial({
            color: fColors[i % fColors.length],
            transparent: true,
            opacity: 0.86,
          }),
        ),
      );
      mesh.visible = false;
      playerContainer.add(mesh);
      fireParticles.push({mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.28});
    }
    let nextFireIdx = 0;
    let fireAccum = 0;

    let disposed = false;
    if (activeCarStyle.modelId !== 'tank' && !isCustom) {
      createGltfCarInstance(activeCarStyle)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          playerContainer.remove(fallbackPlayer);
          playerGltf = inst;
          playerContainer.add(inst.root);
        })
        .catch(() => {});
    }

    // 3 AI Rivals
    const rivalConfigs: Array<{
      kind: TrafficModelId | 'race' | 'future';
      color: string;
      offset: number;
      startS: number;
      speed: number;
    }> = [
      {kind: 'sports-sedan', color: '#dc2626', offset: -3.2, startS: 26, speed: 50},
      {kind: 'police', color: '#eab308', offset: 3.0, startS: 32, speed: 53},
      {kind: 'suv', color: '#10b981', offset: -0.4, startS: 38, speed: 55.5},
    ];
    const rivals: RivalCar[] = rivalConfigs.map((rc) => {
      const m = buildCyberCar(
        {...activeCarStyle, bodyColor: rc.color, accentColor: '#38bdf8'},
        track,
      ).root;
      scene.add(m);
      const r: RivalCar = {
        s: rc.startS,
        laneOffset: rc.offset,
        targetOffset: rc.offset,
        baseSpeed: rc.speed,
        mesh: m,
        wheels: [],
        instance: null,
      };
      createTrafficVehicleInstance(
        rc.kind === 'sports-sedan' || rc.kind === 'police' || rc.kind === 'suv'
          ? rc.kind
          : 'sports-sedan',
        rc.color,
      )
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          scene.remove(r.mesh);
          r.instance = inst;
          r.mesh = inst.root;
          r.wheels = inst.wheels;
          scene.add(r.mesh);
        })
        .catch(() => {});
      return r;
    });

    let playerS = 14;
    let playerLat = 1.6;
    let playerSpeed = 0;
    let nitro = 100;
    let totalDistance = 0;
    let raceElapsed = 0;
    let introTimer = 0;
    let hudTimer = 0;
    let driftAngle = 0;

    const resetRace = () => {
      playerS = 14;
      playerLat = 2.0;
      playerSpeed = 0;
      nitro = 100;
      totalDistance = 0;
      raceElapsed = 0;
      introTimer = 1.8;
      driftAngle = 0;
      keysRef.current = {left: false, right: false, boost: false, brake: false};
      rivals.forEach((r, idx) => {
        r.s = 22 + idx * 6;
        r.laneOffset = rivalConfigs[idx].offset;
      });
      setHud({
        speedKmh: 0,
        lap: 1,
        position: 4,
        score: 0,
        nitro: 100,
        nitroActive: false,
        lapTimeSec: 0,
        earnedCoins: 0,
        won: false,
        introBanner: false,
        playerDot: worldToMiniMap(playerContainer.position.x, playerContainer.position.z),
        rivalDots: rivals.map((r) => worldToMiniMap(r.mesh.position.x, r.mesh.position.z)),
      });
      phaseRef.current = 'countdown';
      setPhase('countdown');
      soundFX.playLaneSwitch();
    };
    const goRace = () => {
      playerSpeed = 24;
      phaseRef.current = 'playing';
      setPhase('playing');
      soundFX.playCarRev();
    };
    startTriggerRef.current = resetRace;
    goRaceRef.current = goRace;

    const syncVehicles = (dt: number) => {
      const pSample = sampleOvalTrack(playerS);
      const pPos = pSample.pos.clone().addScaledVector(pSample.normal, playerLat);
      playerContainer.position.copy(pPos);
      const yaw = Math.atan2(-pSample.tangent.x, -pSample.tangent.z);
      playerContainer.rotation.set(0, yaw + driftAngle, 0);

      const isPlayingNow = phaseRef.current === 'playing';
      const activeRig = playerGltf || fallbackPlayerRig;
      for (const w of activeRig.wheels) {
        w.rotation.x -= playerSpeed * dt * 0.42;
      }
      const boostActiveNow = isPlayingNow && keysRef.current.boost && nitro > 2;
      activeRig.nitroFlames.visible = boostActiveNow;
      if (boostActiveNow) {
        activeRig.nitroFlames.scale.z = 0.92 + Math.sin(performance.now() * 0.045) * 0.34;
        fireAccum += dt;
        if (fireAccum >= 0.025) {
          fireAccum = 0;
          const p = fireParticles[nextFireIdx % fireParticles.length];
          nextFireIdx++;
          if (p) {
            const ex = nextFireIdx % 2 === 0 ? -0.45 : 0.45;
            p.mesh.visible = true;
            p.mesh.position.set(
              ex + (Math.random() - 0.5) * 0.16,
              0.46 + (Math.random() - 0.5) * 0.12,
              2.25,
            );
            p.mesh.scale.setScalar(1.2);
            p.vx = (Math.random() - 0.5) * 1.2;
            p.vy = 0.7 + Math.random() * 1.0;
            p.vz = 14 + Math.random() * 5;
            p.life = 0;
            p.maxLife = 0.28;
          }
        }
      }
      for (const p of fireParticles) {
        if (!p.mesh.visible) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.mesh.visible = false;
        } else {
          p.mesh.position.x += p.vx * dt;
          p.mesh.position.y += p.vy * dt;
          p.mesh.position.z += p.vz * dt;
          p.mesh.scale.setScalar(Math.max(0.1, (1 - p.life / p.maxLife) * 1.2));
        }
      }

      for (const r of rivals) {
        const rs = sampleOvalTrack(r.s);
        const rPos = rs.pos.clone().addScaledVector(rs.normal, r.laneOffset);
        r.mesh.position.copy(rPos);
        r.mesh.rotation.set(0, Math.atan2(-rs.tangent.x, -rs.tangent.z), 0);
        for (const w of r.wheels) {
          w.rotation.x -= r.baseSpeed * dt * 0.42;
        }
      }

      const camBack = pSample.tangent.clone().multiplyScalar(-9.8);
      const camTarget = pPos.clone().add(camBack).add(new THREE.Vector3(0, 4.1, 0));
      camera.position.lerp(camTarget, isPlayingNow ? 0.16 : 0.1);
      const lookPoint = pPos
        .clone()
        .addScaledVector(pSample.tangent, 12)
        .add(new THREE.Vector3(0, 1.1, 0));
      camera.lookAt(lookPoint);
    };

    const handleResize = () => {
      if (!container) return;
      camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (phaseRef.current === 'playing') {
        raceElapsed += dt;
        if (introTimer > 0) introTimer = Math.max(0, introTimer - dt);

        const steerInput = (keysRef.current.right ? 1 : 0) - (keysRef.current.left ? 1 : 0);
        const boostOn = keysRef.current.boost && nitro > 1;
        const brakeOn = keysRef.current.brake;

        const targetTopSpeed = boostOn ? 68 : brakeOn ? 24 : 52;
        playerSpeed += (targetTopSpeed - playerSpeed) * dt * (boostOn ? 3.2 : 1.6);

        if (boostOn) {
          nitro = Math.max(0, nitro - dt * 28);
        } else {
          nitro = Math.min(100, nitro + dt * 9);
        }

        const steerRate = 11.5 * settingsRef.current.touchSensitivity;
        playerLat += steerInput * steerRate * dt;
        const limit = TRACK_HALF_WIDTH - 1.45;
        if (Math.abs(playerLat) > limit) {
          playerLat = Math.sign(playerLat) * limit;
          playerSpeed *= 0.985;
        }
        driftAngle = THREE.MathUtils.lerp(driftAngle, -steerInput * 0.14, 0.18);

        const wrappedS = ((playerS % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
        for (const ps of padSList) {
          if (Math.abs(wrappedS - ps) < 4.2 && Math.abs(playerLat) < 2.8) {
            playerSpeed = Math.max(playerSpeed, 72);
            nitro = Math.min(100, nitro + 18 * dt);
          }
        }

        const dS = playerSpeed * dt;
        playerS += dS;
        totalDistance += dS;

        for (const r of rivals) {
          const rubberBand = Math.max(-5, Math.min(6, (playerS - r.s) * 0.08));
          r.s += (r.baseSpeed + rubberBand) * dt;
          if (Math.abs(r.s - playerS) < 5.5 && Math.abs(r.laneOffset - playerLat) < 2.1) {
            playerSpeed *= 0.96;
            r.laneOffset += r.laneOffset >= playerLat ? 0.8 * dt : -0.8 * dt;
          }
        }

        const targetFov = settingsRef.current.fov + (boostOn ? 9 : 0) + (playerSpeed / 68) * 5;
        camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 0.12);
        camera.updateProjectionMatrix();

        const currentLap = Math.min(TOTAL_LAPS, Math.floor(totalDistance / LAP_LENGTH) + 1);
        const rank = 1 + rivals.filter((r) => r.s > playerS).length;
        const liveScore = Math.round(totalDistance * 2.2 + (5 - rank) * 280);

        const pDot = worldToMiniMap(playerContainer.position.x, playerContainer.position.z);
        const rDots = rivals.map((r) => worldToMiniMap(r.mesh.position.x, r.mesh.position.z));

        if (totalDistance >= LAP_LENGTH * TOTAL_LAPS) {
          phaseRef.current = 'finished';
          const won = rank === 1;
          const finishBonus = (5 - rank) * 400;
          const finalScore = Math.round(
            totalDistance * 2.2 + finishBonus + Math.max(0, 120 - raceElapsed) * 8,
          );
          const earned = Math.max(30, Math.round(finalScore / 28) + (won ? 80 : 25));
          setHud({
            speedKmh: Math.round(playerSpeed * 4.6),
            lap: TOTAL_LAPS,
            position: rank,
            score: finalScore,
            nitro: Math.round(nitro),
            nitroActive: boostOn,
            lapTimeSec: raceElapsed,
            earnedCoins: earned,
            won,
            introBanner: false,
            playerDot: pDot,
            rivalDots: rDots,
          });
          setPhase('finished');
          onFinishRunRef.current(finalScore, earned, Math.round(totalDistance), won);
          soundFX.playUnlock();
        } else {
          hudTimer += dt;
          if (hudTimer > 0.08) {
            hudTimer = 0;
            setHud({
              speedKmh: Math.round(playerSpeed * 4.6),
              lap: currentLap,
              position: rank,
              score: liveScore,
              nitro: Math.round(nitro),
              nitroActive: boostOn,
              lapTimeSec: raceElapsed,
              earnedCoins: 0,
              won: false,
              introBanner: introTimer > 0,
              playerDot: pDot,
              rivalDots: rDots,
            });
          }
        }
      } else if (phaseRef.current === 'menu') {
        playerS += 6 * dt;
        for (const r of rivals) r.s += 6 * dt;
      }

      if (phaseRef.current !== 'paused') {
        syncVehicles(phaseRef.current === 'countdown' ? 0 : dt);
      }
      renderer.render(scene, camera);
    };

    syncVehicles(0.016);
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      if (playerGltf) playerGltf.dispose();
      rivals.forEach((r) => r.instance?.dispose());
      disposables.forEach((d) => d.dispose());
      textures.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (probeCanvas.parentNode === container) {
        container.removeChild(probeCanvas);
      }
    };
  }, [activeCarStyle, settings.graphicsQuality, settings.fov, locationId]);

  const handleStartWithCountdown = useCallback(() => {
    startCountdown(
      () => {
        goRaceRef.current?.();
      },
      {
        onStart: () => {
          startTriggerRef.current?.();
        },
      },
    );
  }, [startCountdown]);

  const handlePause = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    keysRef.current = {left: false, right: false, boost: false, brake: false};
    phaseRef.current = 'paused';
    setPhase('paused');
  }, []);

  const handleResume = useCallback(() => {
    if (phaseRef.current !== 'paused') return;
    phaseRef.current = 'playing';
    setPhase('playing');
  }, []);

  const handleReturnMenu = useCallback(() => {
    cancelCountdown();
    keysRef.current = {left: false, right: false, boost: false, brake: false};
    phaseRef.current = 'menu';
    setPhase('menu');
  }, [cancelCountdown]);

  const handleExit = useCallback(() => {
    cancelCountdown();
    onExit();
  }, [cancelCountdown, onExit]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) {
        if (phaseRef.current === 'playing') handlePause();
        else if (phaseRef.current === 'paused') handleResume();
        return;
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = true;
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        keysRef.current.boost = true;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keysRef.current.brake = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = false;
      if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        keysRef.current.boost = false;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keysRef.current.brake = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handlePause, handleResume]);

  const speedPct = Math.min(1, Math.max(0, hud.speedKmh / 360));
  const arcLen = 172;
  const arcOffset = arcLen * (1 - speedPct);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#93c5fd] text-white select-none">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Sleek Glassmorphic HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 safe-pt safe-px sm:p-5 [@media(max-height:500px)]:py-2">
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExit}
              className="flex items-center gap-1.5 rounded-full bg-slate-950/45 hover:bg-slate-900/70 backdrop-blur-md border border-white/25 px-3 sm:px-4 py-2 text-xs font-semibold text-white shadow-lg transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden xs:inline sm:inline">Hub</span>
            </button>
            {(phase === 'playing' || phase === 'paused') && (
              <button
                type="button"
                onClick={phase === 'playing' ? handlePause : handleResume}
                aria-label="Pause race"
                className="flex items-center justify-center w-9 h-9 rounded-full bg-slate-950/45 hover:bg-slate-900/70 backdrop-blur-md border border-white/25 text-white shadow-lg transition cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Top-Left Live Oval Circuit Minimap */}
          {phase === 'playing' && (
            <div className="w-24 h-16 sm:w-36 sm:h-24 [@media(max-height:500px)]:w-20 [@media(max-height:500px)]:h-14 rounded-2xl bg-slate-950/48 backdrop-blur-md border border-white/20 shadow-xl overflow-hidden p-1.5 sm:p-2">
              <svg viewBox="0 0 120 76" className="w-full h-full">
                <rect
                  x="16"
                  y="14"
                  width="88"
                  height="48"
                  rx="24"
                  fill="none"
                  stroke="rgba(255,255,255,0.28)"
                  strokeWidth="6"
                />
                {hud.rivalDots.map((dot, idx) => (
                  <circle key={idx} cx={dot.mx} cy={dot.my} r="3.4" fill="#fb923c" />
                ))}
                <circle
                  cx={hud.playerDot.mx}
                  cy={hud.playerDot.my}
                  r="4.5"
                  fill={hud.nitroActive ? '#38bdf8' : '#ffffff'}
                  stroke="#0ea5e9"
                  strokeWidth="1.5"
                />
              </svg>
            </div>
          )}
        </div>

        {/* Center Curved Speedometer Arc */}
        {phase === 'playing' && (
          <div className="relative flex flex-col items-center shrink-0">
            <div className="relative w-28 sm:w-48 h-12 sm:h-20 [@media(max-height:500px)]:w-32 [@media(max-height:500px)]:h-12 flex flex-col items-center justify-end pb-0.5 sm:pb-1">
              <svg viewBox="0 0 180 76" className="absolute inset-0 w-full h-full overflow-visible">
                <path
                  d="M 18 64 A 82 82 0 0 1 162 64"
                  fill="none"
                  stroke="rgba(15,23,42,0.55)"
                  strokeWidth="11"
                  strokeLinecap="round"
                />
                <path
                  d="M 18 64 A 82 82 0 0 1 162 64"
                  fill="none"
                  stroke={hud.nitroActive ? '#38bdf8' : '#22d3ee'}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={arcLen}
                  strokeDashoffset={arcOffset}
                />
              </svg>
              <div className="relative flex items-baseline gap-1 rounded-full bg-slate-950/55 backdrop-blur-md border border-white/20 px-3 py-0.5 shadow-lg">
                <span className="text-xl sm:text-2xl font-extrabold text-white tabular-nums leading-none">
                  {hud.speedKmh}
                </span>
                <span className="text-[10px] font-semibold text-sky-300">KM/H</span>
              </div>
            </div>
            <div className="w-28 sm:w-36 h-2 rounded-full bg-slate-950/55 backdrop-blur-sm border border-white/20 overflow-hidden mt-1">
              <div
                className={`h-full rounded-full transition-all ${
                  hud.nitroActive
                    ? 'bg-gradient-to-r from-sky-300 to-cyan-200'
                    : 'bg-gradient-to-r from-cyan-400 to-blue-500'
                }`}
                style={{width: `${hud.nitro}%`}}
              />
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2.5 sm:gap-3.5 rounded-full bg-slate-950/45 backdrop-blur-md border border-white/25 px-4 py-2 text-xs font-semibold tabular-nums shadow-lg">
          <span className="flex items-center gap-1.5 text-sky-200">
            <Flag className="w-3.5 h-3.5 text-cyan-300" />
            Lap {hud.lap}/{TOTAL_LAPS}
          </span>
          <span className="text-white/25">|</span>
          <span className="text-amber-300 font-bold">P{hud.position}/4</span>
          <span className="hidden sm:inline text-white/25">|</span>
          <span className="hidden sm:flex items-center gap-1 text-white">
            <Trophy className="w-3.5 h-3.5 text-amber-300" />
            {bestScore.toLocaleString()}
          </span>
        </div>
      </header>

      {/* Stage Intro Banner */}
      {phase === 'playing' && hud.introBanner && (
        <div className="pointer-events-none fixed top-24 sm:top-28 left-1/2 -translate-x-1/2 z-20 rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/25 px-6 py-2.5 text-center shadow-2xl">
          <div className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
            {activeLocation.name} GP
          </div>
          <div className="text-[11px] font-medium text-sky-200">{activeLocation.subtitle}</div>
        </div>
      )}

      {/* Sleek Glassmorphic Touch Controls */}
      {phase === 'playing' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between gap-2 safe-px safe-pb sm:p-6 [@media(max-height:500px)]:py-2.5">
          <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5">
            <button
              type="button"
              onPointerDown={() => (keysRef.current.left = true)}
              onPointerUp={() => (keysRef.current.left = false)}
              onPointerLeave={() => (keysRef.current.left = false)}
              className="w-12 h-12 sm:w-14 sm:h-14 [@media(max-height:500px)]:w-11 [@media(max-height:500px)]:h-11 rounded-full bg-slate-950/48 hover:bg-slate-900/70 backdrop-blur-md border border-white/25 shadow-lg text-lg font-bold text-white active:scale-95 transition cursor-pointer"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.right = true)}
              onPointerUp={() => (keysRef.current.right = false)}
              onPointerLeave={() => (keysRef.current.right = false)}
              className="w-12 h-12 sm:w-14 sm:h-14 [@media(max-height:500px)]:w-11 [@media(max-height:500px)]:h-11 rounded-full bg-slate-950/48 hover:bg-slate-900/70 backdrop-blur-md border border-white/25 shadow-lg text-lg font-bold text-white active:scale-95 transition cursor-pointer"
            >
              ▶
            </button>
          </div>

          <button
            type="button"
            onPointerDown={() => (keysRef.current.boost = true)}
            onPointerUp={() => (keysRef.current.boost = false)}
            onPointerLeave={() => (keysRef.current.boost = false)}
            className={`pointer-events-auto flex items-center gap-2 rounded-full px-5 sm:px-6 h-12 sm:h-14 [@media(max-height:500px)]:h-11 font-bold text-xs sm:text-sm tracking-wide shadow-xl transition active:scale-95 cursor-pointer ${
              hud.nitroActive
                ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 shadow-orange-500/35'
                : 'bg-gradient-to-r from-cyan-400 to-blue-600 text-white shadow-sky-500/35'
            }`}
          >
            <Flame className="w-4 h-4" />
            NITRO ({hud.nitro}%)
          </button>
        </div>
      )}

      {/* Pre-Race Sleek Glassmorphic Garage & Circuit Selector */}
      {phase === 'menu' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/35 backdrop-blur-sm safe-p sm:p-5">
          <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col rounded-3xl bg-slate-900/78 backdrop-blur-xl border border-white/20 shadow-[0_24px_80px_rgba(2,6,23,0.55)] p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div>
                <div className="text-[11px] font-semibold text-sky-300">
                  Coastal Circuit Championship · 3 Laps
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  Cobalt GP 3D
                </h1>
              </div>
              <div className="flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3.5 py-1.5 text-xs font-bold text-white tabular-nums">
                <Coins className="w-3.5 h-3.5 text-amber-300" />
                {coins.toLocaleString()}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 shrink-0">
              {TRACK_LOCATIONS.map((locItem) => {
                const selected = locationId === locItem.id;
                return (
                  <button
                    key={locItem.id}
                    type="button"
                    onClick={() => setLocationId(locItem.id)}
                    className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-left border transition cursor-pointer ${
                      selected
                        ? 'bg-sky-500/85 text-white border-sky-300 shadow-lg shadow-sky-500/20'
                        : 'bg-white/[0.06] border-white/10 text-slate-200 hover:bg-white/[0.12]'
                    }`}
                  >
                    <MapPin
                      className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-white' : 'text-sky-300'}`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{locItem.name}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 flex-1 min-h-0 overflow-y-auto pr-1">
              <div className="text-xs font-semibold text-slate-300 mb-2">
                Select Race Vehicle ({CAR_STYLES.length} Available)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {CAR_STYLES.map((car) => {
                  const unlocked = unlockedCars.includes(car.id);
                  const active = selectedCarId === car.id;
                  return (
                    <button
                      key={car.id}
                      type="button"
                      onClick={() => onSelectOrBuyCar(car.id)}
                      className={`rounded-2xl p-3 text-left border transition cursor-pointer ${
                        active
                          ? 'bg-white/[0.16] border-sky-400/70 text-white shadow-md'
                          : 'bg-white/[0.05] border-white/10 text-white hover:bg-white/[0.1]'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{car.name}</div>
                      <div
                        className={`mt-0.5 text-[11px] font-medium ${
                          active ? 'text-sky-300' : unlocked ? 'text-slate-300' : 'text-amber-300'
                        }`}
                      >
                        {active ? 'Selected' : unlocked ? car.category : `${car.cost} Coins`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="text-xs text-slate-300 hidden sm:block">
                Steer: A/D or Arrows · Nitro: Space/Shift · Brake: S
              </div>
              <button
                type="button"
                onClick={handleStartWithCountdown}
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-cyan-400 via-sky-500 to-blue-600 px-7 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/30 hover:scale-[1.03] active:scale-[0.97] transition cursor-pointer ml-auto"
              >
                <Play className="w-4 h-4 fill-current" />
                Start 3-Lap Race
              </button>
            </div>
          </div>
        </div>
      )}

      <CountdownOverlay
        step={countdownStep}
        label="Lights Out In"
        accentGradient="from-cyan-400 via-sky-500 to-blue-600"
      />

      <PauseModal
        open={phase === 'paused'}
        title="Race Paused"
        subtitle={`${activeLocation.name} GP`}
        stats={[
          {label: 'Lap', value: `${hud.lap}/${TOTAL_LAPS}`},
          {label: 'Position', value: `P${hud.position}/4`},
          {label: 'Speed', value: `${hud.speedKmh} km/h`},
        ]}
        accentGradient="from-cyan-400 to-blue-600"
        menuLabel="Track & Garage"
        onResume={handleResume}
        onRestart={handleStartWithCountdown}
        onMenu={handleReturnMenu}
        onExit={handleExit}
      />

      {/* Podium Finish Overlay */}
      {phase === 'finished' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/55 backdrop-blur-md safe-p sm:p-4">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-900/85 backdrop-blur-xl border border-white/20 shadow-2xl p-5 sm:p-6 text-white">
            <div className="text-xs font-semibold text-amber-300">Checkered Flag</div>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
              Finished P{hud.position}/4 {hud.won ? '— Winner!' : ''}
            </h2>

            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-white/10 py-4 tabular-nums">
              <div>
                <div className="text-[11px] font-medium text-slate-400">Score</div>
                <div className="text-xl font-bold text-white">{hud.score.toLocaleString()}</div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Time</div>
                <div className="text-xl font-bold text-sky-300">{hud.lapTimeSec.toFixed(1)}s</div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Coins</div>
                <div className="text-xl font-bold text-amber-300">+{hud.earnedCoins}</div>
              </div>
            </div>

            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={handleStartWithCountdown}
                className="flex-1 flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-cyan-400 to-blue-600 py-3 text-sm font-bold text-white shadow-lg shadow-sky-500/25 hover:scale-[1.02] transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Race Again
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="flex-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 py-3 text-sm font-semibold text-white transition cursor-pointer"
              >
                Hub
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
