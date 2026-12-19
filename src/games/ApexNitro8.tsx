import {
  ArrowLeft,
  Coins,
  Flame,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Shield,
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
import {buildCyberCar, buildTankCar} from '../game/models';
import {
  TRACK_LOCATIONS,
  buildPalmTree,
  createSkyDome,
  type TrackLocationId,
} from '../game/scenery';
import {CAR_STYLES} from '../game/skins';
import {soundFX} from '../game/sound';
import {createProceduralTextures} from '../game/textures';
import type {GameSettings} from '../game/types';

interface ApexNitro8Props {
  bestScore: number;
  coins: number;
  unlockedCars: string[];
  selectedCarId: string;
  settings: GameSettings;
  onSelectOrBuyCar: (carId: string) => void;
  onFinishRun: (score: number, coinsEarned: number, distanceMeters: number, takedowns: number) => void;
  onExit: () => void;
}

interface TrafficCar {
  x: number;
  z: number;
  speed: number;
  halfLen: number;
  nearMissed: boolean;
  flying: boolean;
  vx: number;
  vy: number;
  rotSpeed: number;
  mesh: THREE.Group;
  wheels: THREE.Object3D[];
  instance: GltfCarInstance | null;
  disposed: boolean;
}

interface RoadObject {
  kind: 'ramp' | 'nitro' | 'coin';
  x: number;
  y: number;
  z: number;
  mesh: THREE.Group;
}

interface FireParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

// Twin Parallel 3-Lane Expressways separated by a median with open Crossover Off-Ramps
const WEST_LANES = [-9.4, -6.8, -4.2];
const EAST_LANES = [4.2, 6.8, 9.4];
const ALL_ROAD_LANES = [...WEST_LANES, ...EAST_LANES];
const ROAD_CENTER_OFFSET = 6.8;
const SINGLE_ROAD_WIDTH = 9.2;
const CROSSOVER_WIDTH = 4.6;

const TRAFFIC_KINDS: TrafficModelId[] = [
  'sedan',
  'sports-sedan',
  'suv',
  'taxi',
  'police',
  'truck',
];
const TRAFFIC_PAINTS: Array<string | null> = [
  '#dc2626',
  '#f59e0b',
  '#10b981',
  '#f8fafc',
  '#2563eb',
  '#ea580c',
];

function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 67) % 512;
    const y = (i * 193) % 512;
    const v = 32 + (i % 18);
    ctx.fillStyle = `rgb(${v}, ${v + 5}, ${v + 12})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Vibrant amber-gold outer edge stripes
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(10, 0, 10, 512);
  ctx.fillRect(492, 0, 10, 512);

  // Dashed white lane dividers for 3 lanes
  ctx.fillStyle = '#ffffff';
  for (let y = 14; y < 512; y += 64) {
    ctx.fillRect(170, y, 6, 34);
    ctx.fillRect(336, y, 6, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

function createCrossoverTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 256, 512);

  // Crisp amber-orange crossover markings guiding road switch
  ctx.fillStyle = '#f97316';
  for (let y = 64; y < 480; y += 128) {
    ctx.fillRect(44, y, 168, 12);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(72, y + 26, 112, 8);
    ctx.fillStyle = '#f97316';
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function createHighwaySignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 38px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 72);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(subtitle, 256, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function TopSpeedometerArc({
  kmh,
  nitro,
  boosting,
}: {
  kmh: number;
  nitro: number;
  boosting: boolean;
}) {
  const pct = Math.min(1, Math.max(0, kmh / 400));
  const arcLen = 172;
  const offset = arcLen * (1 - pct);
  return (
    <div className="relative flex flex-col items-center">
      <div className="relative w-36 sm:w-48 [@media(max-height:500px)]:w-32 h-14 sm:h-18 [@media(max-height:500px)]:h-12 flex flex-col items-center justify-end pb-1">
        <svg viewBox="0 0 180 76" className="absolute inset-0 w-full h-full overflow-visible drop-shadow">
          <path
            d="M 18 64 A 82 82 0 0 1 162 64"
            fill="none"
            stroke="rgba(15,23,42,0.55)"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path
            d="M 18 64 A 82 82 0 0 1 162 64"
            fill="none"
            stroke={boosting ? '#fb7185' : '#fb923c'}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={arcLen}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="relative flex items-baseline gap-1 rounded-full bg-slate-950/60 backdrop-blur-md border border-white/15 shadow-lg px-3 py-0.5">
          <span className="text-lg sm:text-2xl [@media(max-height:500px)]:text-base font-bold text-white tabular-nums leading-none tracking-tight">
            {kmh}
          </span>
          <span className="text-[10px] font-semibold text-amber-300">KM/H</span>
        </div>
      </div>
      <div className="w-28 sm:w-36 h-1.5 rounded-full bg-slate-950/55 border border-white/15 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${boosting ? 'bg-gradient-to-r from-orange-400 to-rose-500' : 'bg-gradient-to-r from-amber-300 to-orange-500'}`}
          style={{width: `${nitro}%`}}
        />
      </div>
    </div>
  );
}

export function ApexNitro8({
  bestScore,
  coins,
  unlockedCars,
  selectedCarId,
  settings,
  onSelectOrBuyCar,
  onFinishRun,
  onExit,
}: ApexNitro8Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'countdown' | 'playing' | 'paused' | 'gameover'>('menu');
  const [locationId, setLocationId] = useState<TrackLocationId>('barcelona');
  const {countdownStep, startCountdown, cancelCountdown} = useGameCountdown();
  const [hud, setHud] = useState<{
    kmh: number;
    nitro: number;
    boosting: boolean;
    shields: number;
    score: number;
    distance: number;
    runCoins: number;
    takedowns: number;
    stunts: number;
    roadLabel: 'WEST EXPRESS' | 'COAST BYPASS';
    eventText: string;
    introBanner: boolean;
    playerNormX: number;
    trafficBlips: Array<{nx: number; nz: number}>;
  }>({
    kmh: 180,
    nitro: 100,
    boosting: false,
    shields: 3,
    score: 0,
    distance: 0,
    runCoins: 0,
    takedowns: 0,
    stunts: 0,
    roadLabel: 'WEST EXPRESS',
    eventText: '',
    introBanner: false,
    playerNormX: 25,
    trafficBlips: [],
  });

  const keysRef = useRef({left: false, right: false, nitro: false, brake: false});
  const phaseRef = useRef<'menu' | 'countdown' | 'playing' | 'paused' | 'gameover'>('menu');
  const selectedCarRef = useRef(selectedCarId);
  const settingsRef = useRef(settings);
  const startTriggerRef = useRef<(() => void) | null>(null);
  const goRunRef = useRef<(() => void) | null>(null);
  const rebuildCarRef = useRef<(() => void) | null>(null);

  const activeLocation =
    TRACK_LOCATIONS.find((t) => t.id === locationId) || TRACK_LOCATIONS[0];

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    selectedCarRef.current = selectedCarId;
    rebuildCarRef.current?.();
  }, [selectedCarId]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const handleStartWithCountdown = useCallback(() => {
    startCountdown(
      () => {
        goRunRef.current?.();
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
    keysRef.current = {left: false, right: false, nitro: false, brake: false};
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
    keysRef.current = {left: false, right: false, nitro: false, brake: false};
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
      if (
        e.code === 'Space' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'ArrowUp' ||
        e.code === 'KeyW'
      ) {
        keysRef.current.nitro = true;
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS') keysRef.current.brake = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keysRef.current.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keysRef.current.right = false;
      if (
        e.code === 'Space' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'ArrowUp' ||
        e.code === 'KeyW'
      ) {
        keysRef.current.nitro = false;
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

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    preloadOfflineModels();

    const isSoftwareGl = (() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.shadowMap.enabled = !isSoftwareGl;
    container.appendChild(renderer.domElement);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const loc = TRACK_LOCATIONS.find((t) => t.id === locationId) || TRACK_LOCATIONS[0];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(loc.fogHex);
    scene.fog = new THREE.FogExp2(loc.fogHex, 0.0042);

    const skyDome = createSkyDome(loc.skyTop, loc.skyMid, loc.skyBottom, track, 270);
    scene.add(skyDome);

    const camera = new THREE.PerspectiveCamera(64, width / height, 0.2, 270);
    camera.position.set(0, 3.3, 7.2);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemiGround =
      locationId === 'nevada' ? 0xd97706 : locationId === 'barcelona' ? 0x38bdf8 : 0x1e293b;
    scene.add(new THREE.HemisphereLight(0xf0f9ff, hemiGround, 1.2));
    const dirLight = new THREE.DirectionalLight(
      locationId === 'cobalt-city' ? 0xe0f2fe : 0xfffbeb,
      2.25,
    );
    dirLight.position.set(22, 36, 16);
    dirLight.castShadow = !isSoftwareGl;
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.95);
    rimLight.position.set(-16, 12, -22);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const roadTex = track(createRoadTexture(maxAniso));
    const crossTex = track(createCrossoverTexture(maxAniso));
    const procTextures = createProceduralTextures(maxAniso);

    // Biome Ground & Water backdrop pushed cleanly outside Twin Highway bounds
    if (locationId === 'barcelona') {
      const seaMat = track(
        new THREE.MeshStandardMaterial({color: 0x0284c7, roughness: 0.14, metalness: 0.45}),
      );
      const sea = new THREE.Mesh(track(new THREE.PlaneGeometry(240, 340)), seaMat);
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(136, -0.5, -100);
      scene.add(sea);

      const sand = new THREE.Mesh(
        track(new THREE.PlaneGeometry(34, 340)),
        track(new THREE.MeshStandardMaterial({color: 0xfde68a, roughness: 0.88})),
      );
      sand.rotation.x = -Math.PI / 2;
      sand.position.set(26, -0.15, -100);
      scene.add(sand);
    } else if (locationId === 'nevada') {
      const desert = new THREE.Mesh(
        track(new THREE.PlaneGeometry(340, 340)),
        track(new THREE.MeshStandardMaterial({color: 0xd99b66, roughness: 0.92})),
      );
      desert.rotation.x = -Math.PI / 2;
      desert.position.set(0, -0.2, -100);
      scene.add(desert);
    } else {
      const floor = new THREE.Mesh(
        track(new THREE.PlaneGeometry(340, 340)),
        track(new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.85})),
      );
      floor.rotation.x = -Math.PI / 2;
      floor.position.set(0, -0.2, -100);
      scene.add(floor);
    }

    // Twin Parallel Highway Segments (Road A West Express + Center Median/Crossover Apron + Road B Coast Bypass)
    const segLength = 28;
    const segCount = 8;
    const segments: Array<{group: THREE.Group; hasBarrierWall: boolean}> = [];

    const roadMat = track(
      new THREE.MeshStandardMaterial({map: roadTex, roughness: 0.45, metalness: 0.16}),
    );
    const crossoverMat = track(
      new THREE.MeshStandardMaterial({map: crossTex, roughness: 0.42, metalness: 0.2}),
    );
    const railMat = track(
      new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.35, metalness: 0.78}),
    );
    const medianWallMat = track(
      new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.4, metalness: 0.55}),
    );
    const medianGrassMat = track(
      new THREE.MeshStandardMaterial({
        color: locationId === 'nevada' ? 0xc28550 : 0x0f172a,
        roughness: 0.85,
      }),
    );
    const pylonGlowMat = track(new THREE.MeshBasicMaterial({color: 0xf8fafc}));
    const shoulderStripMat = track(new THREE.MeshBasicMaterial({color: 0xf59e0b}));
    const whiteTrimMat = track(new THREE.MeshBasicMaterial({color: 0xffffff}));

    const facadeMats = [
      track(new THREE.MeshStandardMaterial({map: procTextures.buildingFacadeA, roughness: 0.52})),
      track(new THREE.MeshStandardMaterial({map: procTextures.buildingFacadeB, roughness: 0.48})),
      track(new THREE.MeshStandardMaterial({map: procTextures.buildingFacadeC, roughness: 0.5})),
    ];
    const mesaMat = track(new THREE.MeshStandardMaterial({color: 0xb45309, roughness: 0.88}));
    const canyonTrimMat = track(new THREE.MeshStandardMaterial({color: 0x92400e, roughness: 0.85}));
    const coastVillaMat = track(
      new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.4, metalness: 0.15}),
    );

    const signTextures = [
      track(createHighwaySignTexture('← WEST EXPRESS | COAST BYPASS →', 'STEER ACROSS OPEN CROSSOVERS')),
      track(createHighwaySignTexture(`${loc.name} TWIN HWY`, 'FIRE NITRO TAKEDOWNS · RAMPS')),
    ];
    const signPanelMats = signTextures.map((tex) =>
      track(new THREE.MeshBasicMaterial({map: tex})),
    );
    const standStepMat = track(
      new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.45, metalness: 0.65}),
    );
    const standSeatMat = track(
      new THREE.MeshStandardMaterial({color: 0xdc2626, roughness: 0.35, metalness: 0.45}),
    );
    const whiteSteelMat = track(
      new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.3, metalness: 0.55}),
    );

    for (let i = 0; i < segCount; i++) {
      const seg = new THREE.Group();
      const hasBarrierWall = i % 2 === 1;

      // Left Road (West Express) & Right Road (Coast Bypass)
      for (const roadX of [-ROAD_CENTER_OFFSET, ROAD_CENTER_OFFSET]) {
        const asphalt = new THREE.Mesh(
          track(new THREE.PlaneGeometry(SINGLE_ROAD_WIDTH, segLength)),
          roadMat,
        );
        asphalt.rotation.x = -Math.PI / 2;
        asphalt.position.x = roadX;
        asphalt.receiveShadow = true;
        seg.add(asphalt);
      }

      // Center Divider OR Open Paved Crossover Apron ("off this road to this road")
      if (hasBarrierWall) {
        const medianFloor = new THREE.Mesh(
          track(new THREE.PlaneGeometry(CROSSOVER_WIDTH, segLength)),
          medianGrassMat,
        );
        medianFloor.rotation.x = -Math.PI / 2;
        medianFloor.position.y = 0.01;
        seg.add(medianFloor);

        const divider = new THREE.Mesh(
          track(new THREE.BoxGeometry(1.1, 0.9, segLength - 2)),
          medianWallMat,
        );
        divider.position.set(0, 0.45, 0);
        seg.add(divider);

        const divStripe = new THREE.Mesh(
          track(new THREE.BoxGeometry(1.16, 0.14, segLength - 2)),
          shoulderStripMat,
        );
        divStripe.position.set(0, 0.72, 0);
        seg.add(divStripe);

        // Raised Overhead Twin-Highway Gantry (high y = 7.4 so HUD text never overlaps!)
        for (const side of [-1, 1]) {
          const gCol = new THREE.Mesh(track(new THREE.BoxGeometry(0.4, 8.2, 0.4)), railMat);
          gCol.position.set(side * 12.2, 4.1, 0);
          seg.add(gCol);
        }
        const gBeam = new THREE.Mesh(track(new THREE.BoxGeometry(24.8, 0.34, 0.38)), railMat);
        gBeam.position.set(0, 7.9, 0);
        seg.add(gBeam);

        const signBacking = new THREE.Mesh(track(new THREE.BoxGeometry(11.6, 2.3, 0.2)), railMat);
        signBacking.position.set(0, 7.3, 0.05);
        seg.add(signBacking);

        const signFace = new THREE.Mesh(
          track(new THREE.PlaneGeometry(11.2, 2.05)),
          signPanelMats[i % signPanelMats.length],
        );
        signFace.position.set(0, 7.3, 0.18);
        seg.add(signFace);
      } else {
        // WIDE OPEN CROSSOVER OFF-RAMP APRON connecting Road A <-> Road B seamlessly!
        const crossover = new THREE.Mesh(
          track(new THREE.PlaneGeometry(CROSSOVER_WIDTH, segLength)),
          crossoverMat,
        );
        crossover.rotation.x = -Math.PI / 2;
        crossover.position.y = 0.015;
        crossover.receiveShadow = true;
        seg.add(crossover);

        for (const bx of [-2.15, 2.15]) {
          const marker = new THREE.Mesh(
            track(new THREE.BoxGeometry(0.18, 0.06, segLength * 0.85)),
            whiteTrimMat,
          );
          marker.position.set(bx, 0.03, 0);
          seg.add(marker);
        }
      }

      // Outer Guardrails, Light Pylons & Biome Scenery outside +-11.6
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.82, segLength)), railMat);
        rail.position.set(side * 11.7, 0.41, 0);
        seg.add(rail);

        const railAccent = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.1, 0.14, segLength)),
          shoulderStripMat,
        );
        railAccent.position.set(side * 11.48, 0.65, 0);
        seg.add(railAccent);

        const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 5.2, 0.2)), railMat);
        pylon.position.set(side * 12.1, 2.6, 0);
        seg.add(pylon);

        const lamp = new THREE.Mesh(track(new THREE.BoxGeometry(1.3, 0.12, 0.24)), pylonGlowMat);
        lamp.position.set(side * 11.4, 5.2, 0);
        seg.add(lamp);

        if (locationId === 'barcelona') {
          if (side === 1) {
            const palm = buildPalmTree(track);
            palm.position.set(14.2, 0, -4);
            seg.add(palm);
            const palm2 = buildPalmTree(track);
            palm2.position.set(14.8, 0, 10);
            seg.add(palm2);
          } else {
            const h = 12 + (i % 3) * 5;
            const villa = new THREE.Mesh(
              track(new THREE.BoxGeometry(8.5, h, segLength * 0.86)),
              i % 2 === 0 ? coastVillaMat : facadeMats[i % 3],
            );
            villa.position.set(-20.5, h / 2, 0);
            seg.add(villa);
          }
        } else if (locationId === 'nevada') {
          const cliffH = 11 + ((i + (side > 0 ? 2 : 0)) % 4) * 5.5;
          const cliff = new THREE.Mesh(
            track(new THREE.BoxGeometry(12, cliffH, segLength * 0.96)),
            i % 2 === 0 ? mesaMat : canyonTrimMat,
          );
          cliff.position.set(side * 21.5, cliffH / 2 - 0.5, 0);
          seg.add(cliff);

          const cap = new THREE.Mesh(
            track(new THREE.BoxGeometry(9.5, 3.4, segLength * 0.72)),
            canyonTrimMat,
          );
          cap.position.set(side * 22.5, cliffH + 1.2, 0);
          seg.add(cap);
        } else {
          if (i % 2 === 0) {
            const stand = new THREE.Group();
            stand.position.set(side * 15.8, 0, 0);
            for (let tier = 0; tier < 4; tier++) {
              const step = new THREE.Mesh(
                track(new THREE.BoxGeometry(1.2, 0.65, segLength * 0.72)),
                tier % 2 === 0 ? standStepMat : standSeatMat,
              );
              step.position.set(side * (tier * 0.95), 0.35 + tier * 0.65, 0);
              stand.add(step);
            }
            const roof = new THREE.Mesh(
              track(new THREE.BoxGeometry(4.4, 0.16, segLength * 0.76)),
              whiteSteelMat,
            );
            roof.position.set(side * 1.4, 4.2, 0);
            roof.rotation.z = side * 0.12;
            stand.add(roof);
            seg.add(stand);
          }
          const h = 16 + ((i + (side > 0 ? 3 : 0)) % 4) * 6;
          const bldg = new THREE.Mesh(
            track(new THREE.BoxGeometry(9, h, segLength * 0.9)),
            facadeMats[(i + (side > 0 ? 1 : 0)) % 3],
          );
          bldg.position.set(side * 23.5, h / 2, 0);
          seg.add(bldg);
        }
      }

      seg.position.z = 12 - i * segLength;
      scene.add(seg);
      segments.push({group: seg, hasBarrierWall});
    }

    // Player Car Rig (Supports Supercar GLTF + 3D Rhino Tank!)
    let playerCar: {root: THREE.Group; wheels: THREE.Object3D[]; nitroFlames: THREE.Group} | null =
      null;
    let gltfCar: GltfCarInstance | null = null;
    let carDisposables: Array<{dispose: () => void}> = [];
    let carBuildGen = 0;

    const buildPlayer = () => {
      const gen = ++carBuildGen;
      if (gltfCar) {
        scene.remove(gltfCar.root);
        gltfCar.dispose();
        gltfCar = null;
      }
      if (playerCar) {
        scene.remove(playerCar.root);
        carDisposables.forEach((d) => d.dispose());
        carDisposables = [];
      }
      const style = CAR_STYLES.find((c) => c.id === selectedCarRef.current) || CAR_STYLES[0];
      const trackCar = <T extends {dispose: () => void}>(item: T): T => {
        carDisposables.push(item);
        return item;
      };
      const isCustom =
        style.modelId === 'formula' ||
        style.modelId === 'buggy' ||
        style.modelId === 'rally' ||
        style.modelId === 'keke' ||
        style.modelId === 'keke-turbo';
      playerCar =
        style.modelId === 'tank'
          ? buildTankCar(style, trackCar)
          : buildCyberCar(style, trackCar);
      scene.add(playerCar.root);

      if (style.modelId !== 'tank' || isCustom) {
        if (style.modelId !== 'tank') {
          createGltfCarInstance(style)
            .then((inst) => {
              if (disposed || gen !== carBuildGen) {
                inst.dispose();
                return;
              }
              if (playerCar) {
                scene.remove(playerCar.root);
              }
              gltfCar = inst;
              playerCar = inst;
              scene.add(inst.root);
            })
            .catch(() => {});
        }
      }
    };
    buildPlayer();
    rebuildCarRef.current = buildPlayer;

    // Live 3D Fire Nitro Trail Particle Pool
    const fireParticles: FireParticle[] = [];
    const fireGeo = track(new THREE.BoxGeometry(0.18, 0.18, 0.42));
    const fireColors = [0xff3b00, 0xf97316, 0xfacc15, 0xffffff];
    for (let i = 0; i < 26; i++) {
      const fMat = track(
        new THREE.MeshBasicMaterial({
          color: fireColors[i % fireColors.length],
          transparent: true,
          opacity: 0.92,
        }),
      );
      const mesh = new THREE.Mesh(fireGeo, fMat);
      mesh.visible = false;
      scene.add(mesh);
      fireParticles.push({mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35});
    }
    let nextFireIdx = 0;
    let fireEmitAccum = 0;

    const rampDeckMat = track(
      new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.3, metalness: 0.8}),
    );
    const rampEdgeMat = track(new THREE.MeshBasicMaterial({color: 0x3b82f6}));
    const rampArrowMat = track(new THREE.MeshBasicMaterial({color: 0xf8fafc}));
    const nitroMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xff5500,
        emissiveIntensity: 0.75,
        roughness: 0.18,
      }),
    );
    const coinMat = track(
      new THREE.MeshStandardMaterial({color: 0xf8fafc, metalness: 0.9, roughness: 0.15}),
    );
    const coinRimMat = track(
      new THREE.MeshStandardMaterial({color: 0x3b82f6, metalness: 0.85, roughness: 0.2}),
    );

    let traffic: TrafficCar[] = [];
    let roadObjects: RoadObject[] = [];
    let nextSpawnZ = -48;

    let playerX = -ROAD_CENTER_OFFSET;
    let currentRoad: 'left' | 'right' = 'left';
    let lastValidRoadX = -ROAD_CENTER_OFFSET;
    let playerY = 0;
    let playerVy = 0;
    let barrelRollAngle = 0;
    let isAirborne = false;
    let speed = 52;
    let distanceMeters = 0;
    let nitro = 100;
    let shields = 3;
    let score = 0;
    let runCoins = 0;
    let takedowns = 0;
    let stunts = 0;
    let invuln = 0;
    let shake = 0;
    let eventText = '';
    let eventTimer = 0;
    let introTimer = 0;
    let hudTick = 0;

    const removeTrafficCar = (t: TrafficCar) => {
      t.disposed = true;
      scene.remove(t.mesh);
      t.instance?.dispose();
    };

    const clearEntities = () => {
      traffic.forEach(removeTrafficCar);
      roadObjects.forEach((o) => scene.remove(o.mesh));
      traffic = [];
      roadObjects = [];
    };

    const spawnRampAt = (x: number, z: number) => {
      const rampGroup = new THREE.Group();
      const deck = new THREE.Mesh(track(new THREE.BoxGeometry(2.3, 0.22, 5.4)), rampDeckMat);
      deck.rotation.x = 0.25;
      deck.position.y = 0.68;
      rampGroup.add(deck);

      const strip = new THREE.Mesh(track(new THREE.BoxGeometry(1.85, 0.08, 4.9)), rampEdgeMat);
      strip.rotation.x = 0.25;
      strip.position.y = 0.8;
      rampGroup.add(strip);

      const tip = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 0.09, 0.45)), rampArrowMat);
      tip.rotation.x = 0.25;
      tip.position.set(0, 1.38, -2.2);
      rampGroup.add(tip);

      rampGroup.position.set(x, 0, z);
      scene.add(rampGroup);
      roadObjects.push({kind: 'ramp', x, y: 0, z, mesh: rampGroup});
    };

    const spawnWave = () => {
      // Guarantee 1 open lane on WEST road and 1 open lane on EAST road!
      const openWest = Math.floor(Math.random() * 3);
      const openEast = 3 + Math.floor(Math.random() * 3);

      for (let laneIdx = 0; laneIdx < ALL_ROAD_LANES.length; laneIdx++) {
        const x = ALL_ROAD_LANES[laneIdx];
        if (laneIdx === openWest || laneIdx === openEast) {
          const r = Math.random();
          if (r < 0.34) {
            spawnRampAt(x, nextSpawnZ);
          } else if (r < 0.66) {
            const nGroup = new THREE.Group();
            const bottle = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.3, 0.3, 0.98, 14)),
              nitroMat,
            );
            bottle.position.y = 0.85;
            nGroup.add(bottle);

            const ring = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 14)),
              rampArrowMat,
            );
            ring.position.y = 0.95;
            nGroup.add(ring);

            nGroup.position.set(x, 0, nextSpawnZ);
            scene.add(nGroup);
            roadObjects.push({kind: 'nitro', x, y: 0.85, z: nextSpawnZ, mesh: nGroup});
          } else {
            const cGroup = new THREE.Group();
            const coin = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.44, 0.44, 0.14, 18)),
              coinRimMat,
            );
            coin.rotation.x = Math.PI / 2;
            coin.position.y = 0.85;
            cGroup.add(coin);

            const core = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 18)),
              coinMat,
            );
            core.rotation.x = Math.PI / 2;
            core.position.y = 0.85;
            cGroup.add(core);

            cGroup.position.set(x, 0, nextSpawnZ);
            scene.add(cGroup);
            roadObjects.push({kind: 'coin', x, y: 0.85, z: nextSpawnZ, mesh: cGroup});
          }
          continue;
        }

        if (Math.random() < 0.56) {
          const kind = TRAFFIC_KINDS[Math.floor(Math.random() * TRAFFIC_KINDS.length)];
          const paint =
            kind === 'police' || kind === 'taxi'
              ? null
              : TRAFFIC_PAINTS[Math.floor(Math.random() * TRAFFIC_PAINTS.length)];

          const tGroup = new THREE.Group();
          tGroup.position.set(x, 0, nextSpawnZ);
          scene.add(tGroup);

          const fallbackShadow = new THREE.Mesh(
            track(new THREE.BoxGeometry(1.9, 0.65, kind === 'truck' ? 4.9 : 3.9)),
            railMat,
          );
          fallbackShadow.position.y = 0.55;
          tGroup.add(fallbackShadow);

          const entry: TrafficCar = {
            x,
            z: nextSpawnZ,
            speed: kind === 'truck' ? 20 + Math.random() * 8 : 24 + Math.random() * 14,
            halfLen: kind === 'truck' ? 4.1 : 3.65,
            nearMissed: false,
            flying: false,
            vx: 0,
            vy: 0,
            rotSpeed: 0,
            mesh: tGroup,
            wheels: [],
            instance: null,
            disposed: false,
          };
          traffic.push(entry);

          createTrafficVehicleInstance(kind, paint)
            .then((inst) => {
              if (disposed || entry.disposed) {
                inst.dispose();
                return;
              }
              tGroup.remove(fallbackShadow);
              tGroup.add(inst.root);
              entry.wheels = inst.wheels;
              entry.instance = inst;
            })
            .catch(() => {});
        }
      }
      nextSpawnZ -= 33;
    };

    const startRun = () => {
      clearEntities();
      playerX = -ROAD_CENTER_OFFSET;
      currentRoad = 'left';
      lastValidRoadX = playerX;
      playerY = 0;
      playerVy = 0;
      barrelRollAngle = 0;
      isAirborne = false;
      speed = 50;
      distanceMeters = 0;
      nitro = 100;
      const isTank = selectedCarRef.current === 'cobalt-tank';
      shields = isTank ? 4 : 3;
      score = 0;
      runCoins = 0;
      takedowns = 0;
      stunts = 0;
      invuln = 0;
      shake = 0;
      nextSpawnZ = -48;
      eventText = '';
      introTimer = 2.0;
      keysRef.current = {left: false, right: false, nitro: false, brake: false};
      while (nextSpawnZ > -175) spawnWave();
      setHud({
        kmh: 0,
        nitro: 100,
        boosting: false,
        shields,
        score: 0,
        distance: 0,
        runCoins: 0,
        takedowns: 0,
        stunts: 0,
        roadLabel: 'WEST EXPRESS',
        eventText: '',
        introBanner: false,
        playerNormX: THREE.MathUtils.clamp(((playerX + 11.4) / 22.8) * 100, 8, 92),
        trafficBlips: [],
      });
      phaseRef.current = 'countdown';
      setPhase('countdown');
      soundFX.playLaneSwitch();
    };
    const goRun = () => {
      phaseRef.current = 'playing';
      setPhase('playing');
      soundFX.playCarRev();
    };
    startTriggerRef.current = startRun;
    goRunRef.current = goRun;

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const setEvent = (msg: string) => {
      eventText = msg;
      eventTimer = 1.5;
    };

    const isCenterBarrierAtZero = (): boolean => {
      for (const s of segments) {
        if (!s.hasBarrierWall) continue;
        if (Math.abs(s.group.position.z) < segLength * 0.46) {
          return true;
        }
      }
      return false;
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;

      if (phaseRef.current === 'menu') {
        if (playerCar) {
          playerCar.root.position.set(-ROAD_CENTER_OFFSET, 0, 0);
          playerCar.root.rotation.set(0, elapsed * 0.48, 0);
          playerCar.nitroFlames.visible = true;
          playerCar.nitroFlames.scale.z = 0.92 + Math.sin(elapsed * 42) * 0.28;
        }
        fireParticles.forEach((p) => (p.mesh.visible = false));
        camera.position.set(-ROAD_CENTER_OFFSET + 1.8, 2.35, 5.8);
        camera.fov = 52;
        camera.updateProjectionMatrix();
        camera.lookAt(-ROAD_CENTER_OFFSET, 0.85, 0);
      } else if (phaseRef.current === 'countdown' && playerCar) {
        playerCar.root.position.set(playerX, 0, 0);
        playerCar.root.rotation.set(0, 0, 0);
        playerCar.root.visible = true;
        playerCar.nitroFlames.visible = true;
        playerCar.nitroFlames.scale.z = 0.48 + Math.sin(elapsed * 26) * 0.14;
        camera.position.set(playerX * 0.86, 3.35, 7.2);
        camera.fov = settingsRef.current.fov || 75;
        camera.updateProjectionMatrix();
        camera.lookAt(playerX * 0.65, 0.95, -14);
      } else if (phaseRef.current === 'playing' && playerCar) {
        const k = keysRef.current;
        const isTank = selectedCarRef.current === 'cobalt-tank';
        const boosting = k.nitro && nitro > 2;
        if (boosting) {
          nitro = Math.max(0, nitro - delta * 25);
        } else {
          nitro = Math.min(100, nitro + delta * 6.5);
        }

        const targetSpeed = boosting ? 94 : k.brake ? 36 : Math.min(72, 50 + score * 0.0014);
        speed = THREE.MathUtils.damp(speed, targetSpeed, 4.5, delta);

        const steerInput = (k.right ? 1 : 0) - (k.left ? 1 : 0);
        const steerSpeed = 14.5 * (settingsRef.current.touchSensitivity || 1);
        const prevX = playerX;
        let nextX = THREE.MathUtils.clamp(playerX + steerInput * delta * steerSpeed, -9.9, 9.9);

        // Twin Parallel Highway Median Barrier vs Open Crossover / Jump-Over Physics
        if (Math.abs(nextX) < 1.3 && playerY < 0.75 && isCenterBarrierAtZero()) {
          // Gently deflect back to whichever road side the player came from + prompt crossover
          nextX = lastValidRoadX < 0 ? -1.45 : 1.45;
          if (!eventText) {
            setEvent('CROSS AT OPEN RAMP OR JUMP!');
            soundFX.playTone(220, 0.09, 'sawtooth');
          }
        } else if (Math.abs(nextX) >= 2.2) {
          lastValidRoadX = nextX;
        }
        playerX = nextX;
        const latVel = (playerX - prevX) / Math.max(delta, 0.001);

        // Detect Road Switch between West Express (left) and Coast Bypass (right)
        if (currentRoad === 'left' && playerX > 2.3) {
          currentRoad = 'right';
          score += 150;
          nitro = Math.min(100, nitro + 12);
          setEvent('COAST BYPASS SWITCH +150');
          soundFX.playPowerUp();
        } else if (currentRoad === 'right' && playerX < -2.3) {
          currentRoad = 'left';
          score += 150;
          nitro = Math.min(100, nitro + 12);
          setEvent('WEST EXPRESS SWITCH +150');
          soundFX.playPowerUp();
        }

        if (isAirborne) {
          playerVy -= 26 * delta;
          playerY += playerVy * delta;
          barrelRollAngle += delta * (isTank ? 6.2 : 9.5);
          if (playerY <= 0) {
            playerY = 0;
            playerVy = 0;
            isAirborne = false;
            barrelRollAngle = 0;
            shake = 0.3;
          }
        }

        if (invuln > 0) invuln = Math.max(0, invuln - delta);
        if (shake > 0) shake = Math.max(0, shake - delta * 2.5);
        if (introTimer > 0) introTimer = Math.max(0, introTimer - delta);
        if (eventTimer > 0) {
          eventTimer -= delta;
          if (eventTimer <= 0) eventText = '';
        }

        const dMove = speed * delta;
        distanceMeters += dMove * 0.85;
        score += dMove * (boosting ? 2.2 : 1.1);

        for (const seg of segments) {
          seg.group.position.z += dMove;
          if (seg.group.position.z > segLength + 4) {
            seg.group.position.z -= segCount * segLength;
          }
        }

        nextSpawnZ += dMove;
        while (nextSpawnZ > -175) spawnWave();

        for (let i = roadObjects.length - 1; i >= 0; i--) {
          const obj = roadObjects[i];
          obj.z += dMove;
          obj.mesh.position.z = obj.z;
          if (obj.kind !== 'ramp') obj.mesh.rotation.y += delta * 3;

          if (obj.z > 14) {
            scene.remove(obj.mesh);
            roadObjects.splice(i, 1);
            continue;
          }

          if (Math.abs(obj.x - playerX) < 1.65 && Math.abs(obj.z) < 2.3 && playerY < 1.6) {
            if (obj.kind === 'ramp' && !isAirborne) {
              isAirborne = true;
              playerVy = 13.0;
              stunts += 1;
              score += 400;
              nitro = Math.min(100, nitro + 25);
              setEvent('AIR STUNT +400');
              soundFX.playJump();
            } else if (obj.kind === 'nitro') {
              nitro = Math.min(100, nitro + 40);
              score += 120;
              setEvent('FIRE NITRO REFILL');
              soundFX.playPowerUp();
              scene.remove(obj.mesh);
              roadObjects.splice(i, 1);
            } else if (obj.kind === 'coin') {
              runCoins += 2;
              score += 50;
              soundFX.playCoin();
              scene.remove(obj.mesh);
              roadObjects.splice(i, 1);
            }
          }
        }

        for (let i = traffic.length - 1; i >= 0; i--) {
          const t = traffic[i];
          if (t.flying) {
            t.x += t.vx * delta;
            t.vy -= 28 * delta;
            t.mesh.position.x = t.x;
            t.mesh.position.y = Math.max(0, t.mesh.position.y + t.vy * delta);
            t.mesh.position.z += dMove * 0.4;
            t.mesh.rotation.x += t.rotSpeed * delta;
            t.mesh.rotation.z += t.rotSpeed * delta;
            if (t.mesh.position.z > 18) {
              removeTrafficCar(t);
              traffic.splice(i, 1);
            }
            continue;
          }

          t.z += (speed - t.speed) * delta;
          t.mesh.position.z = t.z;
          for (const w of t.wheels) {
            w.rotation.x -= delta * t.speed * 0.8;
          }

          if (t.z > 16) {
            removeTrafficCar(t);
            traffic.splice(i, 1);
            continue;
          }

          const dx = Math.abs(t.x - playerX);
          const dz = Math.abs(t.z);

          if (!t.nearMissed && dz < 2.2 && dx >= 1.85 && dx < 3.1 && playerY < 1.5) {
            t.nearMissed = true;
            score += 100;
            nitro = Math.min(100, nitro + 12);
            setEvent('NEAR MISS +100');
            soundFX.playTone(680, 0.1, 'triangle');
          }

          if (dx < 1.8 && dz < t.halfLen && playerY < 1.45) {
            // Boost OR Heavy Tank high-speed ram causes explosive Takedown!
            if (boosting || (isTank && speed > 58)) {
              t.flying = true;
              t.vx = (t.x >= playerX ? 1 : -1) * 16;
              t.vy = 15;
              t.rotSpeed = 7.5;
              takedowns += 1;
              score += 250;
              runCoins += 3;
              shake = 0.55;
              setEvent(isTank ? 'TANK TAKEDOWN +250' : 'FIRE NITRO TAKEDOWN +250');
              soundFX.playShieldBreak();
            } else if (invuln <= 0) {
              shields -= 1;
              invuln = 1.6;
              shake = 0.8;
              speed = Math.max(30, speed * 0.6);
              setEvent('HULL IMPACT');
              soundFX.playCrash();
              removeTrafficCar(t);
              traffic.splice(i, 1);
              if (shields <= 0) {
                phaseRef.current = 'gameover';
                setPhase('gameover');
                onFinishRun(
                  Math.floor(score),
                  runCoins,
                  Math.floor(distanceMeters),
                  takedowns,
                );
                break;
              }
            }
          }
        }

        playerCar.root.position.set(playerX, playerY, 0);
        playerCar.root.visible = invuln <= 0 || Math.floor(elapsed * 16) % 2 === 0;
        playerCar.root.rotation.z = isAirborne
          ? isTank
            ? 0
            : barrelRollAngle
          : THREE.MathUtils.clamp(-latVel * 0.018, -0.18, 0.18);
        playerCar.root.rotation.y = THREE.MathUtils.clamp(-latVel * 0.02, -0.22, 0.22);
        playerCar.nitroFlames.visible = boosting;
        if (boosting) {
          playerCar.nitroFlames.scale.z = 0.92 + Math.sin(elapsed * 48) * 0.36;
          fireEmitAccum += delta;
          if (fireEmitAccum >= 0.024) {
            fireEmitAccum = 0;
            const p = fireParticles[nextFireIdx % fireParticles.length];
            nextFireIdx++;
            if (p) {
              const ex = nextFireIdx % 2 === 0 ? -0.46 : 0.46;
              p.mesh.visible = true;
              p.mesh.position.set(
                playerX + ex + (Math.random() - 0.5) * 0.18,
                playerY + 0.45 + (Math.random() - 0.5) * 0.14,
                2.3,
              );
              p.mesh.scale.setScalar(1.25);
              p.vx = (Math.random() - 0.5) * 1.4;
              p.vy = 0.8 + Math.random() * 1.2;
              p.vz = 15 + Math.random() * 6;
              p.life = 0;
              p.maxLife = 0.3;
            }
          }
        }

        for (const p of fireParticles) {
          if (!p.mesh.visible) continue;
          p.life += delta;
          if (p.life >= p.maxLife) {
            p.mesh.visible = false;
          } else {
            p.mesh.position.x += p.vx * delta;
            p.mesh.position.y += p.vy * delta;
            p.mesh.position.z += p.vz * delta;
            p.mesh.scale.setScalar(Math.max(0.1, (1 - p.life / p.maxLife) * 1.25));
          }
        }

        for (const w of playerCar.wheels) {
          w.rotation.x -= delta * speed * 0.85;
        }

        const sX =
          settingsRef.current.cameraShake && shake > 0 ? (Math.random() - 0.5) * shake : 0;
        const sY =
          settingsRef.current.cameraShake && shake > 0 ? (Math.random() - 0.5) * shake : 0;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, playerX * 0.86 + sX, 9, delta);
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          3.35 + playerY * 0.65 + sY,
          8,
          delta,
        );
        camera.position.z = boosting ? 8.1 : 7.2;
        const baseFov = settingsRef.current.fov || 75;
        camera.fov = THREE.MathUtils.damp(
          camera.fov,
          boosting
            ? Math.min(98, baseFov + 12)
            : Math.max(58, baseFov - 10 + (speed - 45) * 0.22),
          5,
          delta,
        );
        camera.updateProjectionMatrix();
        camera.lookAt(playerX * 0.65, playerY + 0.95, -14);

        hudTick += delta;
        if (hudTick >= 0.06) {
          hudTick = 0;
          const trafficBlips = traffic
            .filter((t) => !t.flying && t.z < 12 && t.z > -150)
            .slice(0, 14)
            .map((t) => ({
              nx: THREE.MathUtils.clamp(((t.x + 11.4) / 22.8) * 100, 8, 92),
              nz: THREE.MathUtils.clamp(85 + (t.z / 150) * 78, 8, 92),
            }));

          setHud({
            kmh: Math.round(speed * 4.1),
            nitro: Math.round(nitro),
            boosting,
            shields,
            score: Math.floor(score),
            distance: Math.floor(distanceMeters),
            runCoins,
            takedowns,
            stunts,
            roadLabel: playerX < 0 ? 'WEST EXPRESS' : 'COAST BYPASS',
            eventText,
            introBanner: introTimer > 0,
            playerNormX: THREE.MathUtils.clamp(((playerX + 11.4) / 22.8) * 100, 8, 92),
            trafficBlips,
          });
        }
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            if (disposed) return;
            const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (st === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
            else {
              if (sync) gl.deleteSync(sync);
              frameId = window.setTimeout(tick, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(tick, 80);
        }
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) frameId = window.setTimeout(tick, 0);
    else frameId = requestAnimationFrame(tick);

    const onResize = () => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      disposed = true;
      carBuildGen++;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      clearEntities();
      renderer.domElement.remove();
      gltfCar?.dispose();
      carDisposables.forEach((d) => d.dispose());
      disposables.forEach((d) => d.dispose());
      procTextures.dispose();
      renderer.dispose();
    };
  }, [onFinishRun, locationId]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#93c5fd] text-white select-none">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Glassmorphic HUD: Left Hub + Twin-Road Radar, Center Speedometer Arc, Right Score & Shields */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 safe-pt safe-px sm:px-5 sm:py-3.5 [@media(max-height:500px)]:py-2">
        <div className="flex flex-col items-start gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleExit}
              className="flex items-center gap-1.5 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg px-3 sm:px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-amber-300" />
              <span>Hub</span>
            </button>
            {(phase === 'playing' || phase === 'paused') && (
              <button
                type="button"
                onClick={phase === 'playing' ? handlePause : handleResume}
                aria-label="Pause game"
                className="flex items-center justify-center w-9 h-9 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg text-white transition cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {phase === 'playing' && (
            <div className="w-20 h-24 sm:w-28 sm:h-32 [@media(max-height:500px)]:w-20 [@media(max-height:500px)]:h-20 rounded-2xl bg-slate-950/50 backdrop-blur-md border border-white/15 shadow-lg overflow-hidden p-1">
              <svg viewBox="0 0 100 100" className="w-full h-full rounded-xl">
                {/* Twin Parallel Expressways on Minimap */}
                <rect x="8" y="0" width="38" height="100" rx="4" fill="rgba(30,41,59,0.85)" />
                <rect x="54" y="0" width="38" height="100" rx="4" fill="rgba(30,41,59,0.85)" />
                {/* Open Crossover Bridges */}
                <rect x="44" y="18" width="12" height="18" fill="#fb923c" opacity="0.65" />
                <rect x="44" y="58" width="12" height="18" fill="#fb923c" opacity="0.65" />
                {hud.trafficBlips.map((b, i) => (
                  <rect
                    key={i}
                    x={b.nx - 2.5}
                    y={b.nz - 3.5}
                    width="5"
                    height="7"
                    rx="1.5"
                    fill="#fb7185"
                  />
                ))}
                <polygon
                  points={`${hud.playerNormX},78 ${hud.playerNormX - 4.5},90 ${hud.playerNormX + 4.5},90`}
                  fill={hud.boosting ? '#fde047' : '#34d399'}
                  stroke="#ffffff"
                  strokeWidth="1"
                />
              </svg>
            </div>
          )}
        </div>

        {phase === 'playing' && (
          <div className="shrink-0">
            <TopSpeedometerArc kmh={hud.kmh} nitro={hud.nitro} boosting={hud.boosting} />
          </div>
        )}

        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-2.5 sm:gap-3 rounded-full bg-slate-950/50 backdrop-blur-md border border-white/20 shadow-lg px-3.5 py-2 text-xs font-semibold tabular-nums">
            {phase === 'playing' ? (
              <>
                <span className="text-amber-300">{hud.score.toLocaleString()} PTS</span>
                <span className="text-white/20">|</span>
                <span className="flex items-center gap-1 text-emerald-300">
                  <Shield className="w-3.5 h-3.5 text-emerald-300" />
                  {hud.shields}
                </span>
              </>
            ) : (
              <>
                <span className="hidden sm:flex items-center gap-1.5 text-emerald-300">
                  <Trophy className="w-3.5 h-3.5 text-emerald-300" />
                  {bestScore.toLocaleString()}
                </span>
                <span className="hidden sm:inline text-white/20">|</span>
                <span className="flex items-center gap-1.5 text-amber-200">
                  <Coins className="w-3.5 h-3.5 text-amber-300" />
                  {coins.toLocaleString()}
                </span>
              </>
            )}
          </div>
          {phase === 'playing' && (
            <div className="rounded-full bg-slate-950/50 backdrop-blur-md border border-white/15 px-3 py-1 text-[10px] font-semibold text-amber-200 tabular-nums">
              {hud.roadLabel} · TD {hud.takedowns}
            </div>
          )}
        </div>
      </div>

      {/* Stage Intro Banner */}
      {phase === 'playing' && hud.introBanner && (
        <div className="pointer-events-none fixed top-24 sm:top-28 [@media(max-height:500px)]:top-16 left-1/2 -translate-x-1/2 z-20 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/20 shadow-xl px-6 py-2.5 text-center">
          <div className="text-base sm:text-xl font-bold tracking-tight text-white">
            {activeLocation.name} Twin Highway
          </div>
          <div className="text-[11px] font-medium text-amber-300">
            Steer across open crossovers to switch highways
          </div>
        </div>
      )}

      {/* Sleek Live Event Callout */}
      {phase === 'playing' && hud.eventText && !hud.introBanner && (
        <div className="pointer-events-none fixed top-24 sm:top-28 [@media(max-height:500px)]:top-16 left-1/2 -translate-x-1/2 z-20 rounded-full bg-gradient-to-r from-amber-400/90 to-orange-500/90 backdrop-blur-md shadow-xl px-4 py-1.5 text-xs sm:text-sm font-bold text-slate-950 whitespace-nowrap">
          {hud.eventText}
        </div>
      )}

      {/* Sleek Touch Steering & Nitro Controls */}
      {phase === 'playing' && (
        <>
          <div className="pointer-events-auto fixed bottom-0 left-0 safe-pb safe-px sm:bottom-6 sm:left-6 z-20 flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => (keysRef.current.left = true)}
              onPointerUp={() => (keysRef.current.left = false)}
              onPointerLeave={() => (keysRef.current.left = false)}
              className="w-12 h-12 sm:w-14 sm:h-14 [@media(max-height:500px)]:w-11 [@media(max-height:500px)]:h-11 rounded-full bg-slate-950/55 hover:bg-slate-900/75 active:bg-amber-400/90 active:text-slate-950 backdrop-blur-md border border-white/20 shadow-lg text-lg font-bold text-white transition cursor-pointer"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.right = true)}
              onPointerUp={() => (keysRef.current.right = false)}
              onPointerLeave={() => (keysRef.current.right = false)}
              className="w-12 h-12 sm:w-14 sm:h-14 [@media(max-height:500px)]:w-11 [@media(max-height:500px)]:h-11 rounded-full bg-slate-950/55 hover:bg-slate-900/75 active:bg-amber-400/90 active:text-slate-950 backdrop-blur-md border border-white/20 shadow-lg text-lg font-bold text-white transition cursor-pointer"
            >
              ▶
            </button>
          </div>

          <div className="pointer-events-auto fixed bottom-0 right-0 safe-pb safe-px sm:bottom-6 sm:right-6 z-20 flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => (keysRef.current.nitro = true)}
              onPointerUp={() => (keysRef.current.nitro = false)}
              onPointerLeave={() => (keysRef.current.nitro = false)}
              className={`flex items-center gap-2 rounded-full px-5 h-12 sm:h-14 [@media(max-height:500px)]:h-11 text-xs sm:text-sm font-bold tracking-wide transition cursor-pointer shadow-xl ${
                hud.boosting
                  ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-rose-500/40 scale-105'
                  : 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 text-white shadow-orange-500/30 hover:scale-[1.03]'
              }`}
            >
              <Flame className="w-4 h-4 fill-current" />
              <span className="tabular-nums">Nitro {hud.nitro}%</span>
            </button>
          </div>
        </>
      )}

      {/* Pre-Race Garage & Twin-Highway Biome Selector */}
      {phase === 'menu' && (
        <div className="pointer-events-auto fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-4xl max-h-[68dvh] [@media(max-height:500px)]:max-h-[78dvh] flex flex-col rounded-3xl bg-slate-950/65 backdrop-blur-xl border border-white/15 shadow-2xl p-3.5 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b border-white/10 shrink-0">
            <div>
              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                Apex Nitro 8
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 hidden sm:block [@media(max-height:500px)]:hidden">
                Steer A/D across open crossovers to switch highways · Space/W Fire Nitro
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartWithCountdown}
              className="flex items-center gap-2 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 shadow-lg shadow-orange-500/30 px-6 py-2.5 text-xs sm:text-sm font-bold text-white hover:scale-[1.03] active:scale-[0.97] transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              <span>Race Now</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 shrink-0">
            {TRACK_LOCATIONS.map((locItem) => {
              const selected = locationId === locItem.id;
              return (
                <button
                  key={locItem.id}
                  type="button"
                  onClick={() => setLocationId(locItem.id)}
                  className={`flex items-center justify-center sm:justify-start gap-1.5 rounded-2xl px-3 py-2 text-left border transition cursor-pointer ${
                    selected
                      ? 'bg-amber-400/25 text-white border-amber-300/60 shadow-sm'
                      : 'bg-white/[0.06] border-white/10 text-slate-200 hover:bg-white/[0.12]'
                  }`}
                >
                  <MapPin className={`w-3.5 h-3.5 shrink-0 ${selected ? 'text-amber-300' : 'text-slate-400'}`} />
                  <span className="text-xs font-semibold truncate">{locItem.name}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 overflow-y-auto pr-0.5">
            {CAR_STYLES.map((car) => {
              const owned = unlockedCars.includes(car.id);
              const active = selectedCarId === car.id;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectOrBuyCar(car.id)}
                  className={`rounded-2xl p-3 text-left border transition cursor-pointer ${
                    active
                      ? 'bg-white/[0.16] text-white border-amber-300/60 shadow-lg shadow-orange-500/10'
                      : 'bg-white/[0.06] text-white border-white/10 hover:bg-white/[0.11]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <span
                        className="w-3 h-3 rounded-full border border-white/30"
                        style={{backgroundColor: car.bodyColor}}
                      />
                      <span
                        className="w-3 h-3 rounded-full border border-white/30"
                        style={{backgroundColor: car.accentColor}}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-amber-300 truncate">
                      {car.category}
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs sm:text-sm font-bold leading-tight text-white">
                    {car.name}
                  </div>
                  <div className="mt-1 text-[11px] font-medium tabular-nums">
                    {active ? (
                      <span className="text-emerald-300">Selected</span>
                    ) : owned ? (
                      <span className="text-slate-300">Owned</span>
                    ) : (
                      <span className={coins >= car.cost ? 'text-amber-300' : 'text-slate-500'}>
                        {car.cost.toLocaleString()} Coins
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <CountdownOverlay
        step={countdownStep}
        label="Launch In"
        accentGradient="from-amber-400 via-orange-500 to-rose-500"
      />

      <PauseModal
        open={phase === 'paused'}
        title="Race Paused"
        subtitle={`${activeLocation.name} Highway`}
        stats={[
          {label: 'Score', value: hud.score.toLocaleString()},
          {label: 'Takedowns', value: `${hud.takedowns}`},
          {label: 'Speed', value: `${hud.kmh} km/h`},
        ]}
        accentGradient="from-amber-400 via-orange-500 to-rose-500"
        menuLabel="Garage"
        onResume={handleResume}
        onRestart={handleStartWithCountdown}
        onMenu={handleReturnMenu}
        onExit={handleExit}
      />

      {/* Sleek Finish Modal */}
      {phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 backdrop-blur-md safe-p sm:p-4">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-900/85 backdrop-blur-xl border border-white/15 shadow-2xl p-5 sm:p-6">
            <h2 className="text-2xl font-bold tracking-tight text-white">Race Finished</h2>
            <div className="mt-4 grid grid-cols-3 gap-3 rounded-2xl bg-white/[0.06] border border-white/10 p-4">
              <div>
                <div className="text-[11px] font-medium text-slate-400">Score</div>
                <div className="text-xl font-bold text-white tabular-nums">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Takedowns</div>
                <div className="text-xl font-bold text-orange-300 tabular-nums">
                  {hud.takedowns}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Coins</div>
                <div className="text-xl font-bold text-amber-300 tabular-nums">
                  +{hud.runCoins}
                </div>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={handleStartWithCountdown}
                className="flex-1 flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500 shadow-lg shadow-orange-500/25 py-3 text-sm font-bold text-white hover:scale-[1.02] transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Race Again
              </button>
              <button
                type="button"
                onClick={handleReturnMenu}
                className="flex-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 py-3 text-sm font-semibold text-white transition cursor-pointer"
              >
                Garage
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
