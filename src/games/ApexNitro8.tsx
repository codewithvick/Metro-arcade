import {
  ArrowLeft,
  Coins,
  Flame,
  Gauge,
  Play,
  RotateCcw,
  Shield,
  Trophy,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {
  createGltfCarInstance,
  createTrafficVehicleInstance,
  preloadOfflineModels,
  type GltfCarInstance,
  type TrafficModelId,
} from '../game/gltfAssets';
import {buildCyberCar} from '../game/models';
import {CAR_STYLES, SKY_THEME_CONFIG} from '../game/skins';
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

const ROAD_LANES = [-4.2, -1.4, 1.4, 4.2];
const TRAFFIC_KINDS: TrafficModelId[] = [
  'sedan',
  'sports-sedan',
  'suv',
  'taxi',
  'police',
  'truck',
];
const TRAFFIC_PAINTS: Array<string | null> = [
  '#f8fafc', // Pearl White
  '#0f172a', // Obsidian Black
  '#1d4ed8', // Cobalt Blue
  '#64748b', // Metallic Silver
  '#2563eb', // Electric Blue
  '#1e293b', // Slate Black
];

function createRoadTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e131d';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 67) % 512;
    const y = (i * 193) % 512;
    const v = 14 + (i % 16);
    ctx.fillStyle = `rgb(${v}, ${v + 4}, ${v + 12})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Cobalt outer shoulder stripes
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillRect(490, 0, 8, 512);

  // Crisp double white center line
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(249, 0, 4, 512);
  ctx.fillRect(259, 0, 4, 512);

  // Dashed lane dividers
  ctx.fillStyle = '#f8fafc';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(132, y, 5, 32);
    ctx.fillRect(374, y, 5, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

function createHighwaySignTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f2b6b';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 256, 74);

  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(subtitle, 256, 122);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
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
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [hud, setHud] = useState({
    kmh: 180,
    nitro: 100,
    shields: 3,
    score: 0,
    distance: 0,
    runCoins: 0,
    takedowns: 0,
    stunts: 0,
    eventText: '',
  });

  const keysRef = useRef({left: false, right: false, nitro: false, brake: false});
  const phaseRef = useRef<'menu' | 'playing' | 'gameover'>('menu');
  const selectedCarRef = useRef(selectedCarId);
  const settingsRef = useRef(settings);
  const startTriggerRef = useRef<(() => void) | null>(null);
  const rebuildCarRef = useRef<(() => void) | null>(null);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
  }, []);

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
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    container.appendChild(renderer.domElement);

    const theme = SKY_THEME_CONFIG[settingsRef.current.skyTheme];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.skyHex);
    scene.fog = new THREE.FogExp2(theme.skyHex, 0.0095);

    const camera = new THREE.PerspectiveCamera(64, width / height, 0.2, 240);
    camera.position.set(0, 3.3, 7.2);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    scene.add(new THREE.HemisphereLight(theme.hemiSky, 0x090d16, 0.88));
    const dirLight = new THREE.DirectionalLight(theme.keyColor, 1.95);
    dirLight.position.set(16, 28, 12);
    dirLight.castShadow = !isSoftwareGl;
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(theme.rimColor, 0.95);
    rimLight.position.set(-14, 10, -20);
    scene.add(rimLight);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const roadTex = track(createRoadTexture(maxAniso));
    const procTextures = createProceduralTextures(maxAniso);

    // Realistic Highway Segment Pool (12m wide asphalt + steel guardrails + White/Black/Blue skyline)
    const segLength = 28;
    const segCount = 8;
    const segments: THREE.Group[] = [];
    const roadMat = track(
      new THREE.MeshStandardMaterial({map: roadTex, roughness: 0.45, metalness: 0.18}),
    );
    const railMat = track(
      new THREE.MeshStandardMaterial({color: 0x334155, roughness: 0.35, metalness: 0.78}),
    );
    const pylonGlowMat = track(new THREE.MeshBasicMaterial({color: 0xf8fafc}));
    const shoulderStripMat = track(new THREE.MeshBasicMaterial({color: 0x2563eb}));
    const facadeMats = [
      track(new THREE.MeshStandardMaterial({map: procTextures.buildingFacadeA, roughness: 0.55})),
      track(new THREE.MeshStandardMaterial({map: procTextures.buildingFacadeB, roughness: 0.5})),
      track(new THREE.MeshStandardMaterial({map: procTextures.buildingFacadeC, roughness: 0.52})),
    ];

    const signTextures = [
      track(createHighwaySignTexture('SECTOR 8 EXPRESS', 'PRECINCT 9  ↑   |   EXIT 4  ↗')),
      track(createHighwaySignTexture('COBALT HIGHWAY', '240 KM/H ZONE   |   NITRO LANES')),
    ];
    const signPanelMats = signTextures.map((tex) =>
      track(new THREE.MeshBasicMaterial({map: tex})),
    );
    const standStepMat = track(
      new THREE.MeshStandardMaterial({color: 0x0f172a, roughness: 0.45, metalness: 0.65}),
    );
    const standSeatMat = track(
      new THREE.MeshStandardMaterial({color: 0x2563eb, roughness: 0.35, metalness: 0.45}),
    );
    const whiteSteelMat = track(
      new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.3, metalness: 0.55}),
    );

    for (let i = 0; i < segCount; i++) {
      const seg = new THREE.Group();
      const asphalt = new THREE.Mesh(track(new THREE.PlaneGeometry(12.2, segLength)), roadMat);
      asphalt.rotation.x = -Math.PI / 2;
      asphalt.receiveShadow = true;
      seg.add(asphalt);

      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, 0.75, segLength)), railMat);
        rail.position.set(side * 6.3, 0.375, 0);
        seg.add(rail);

        const railAccent = new THREE.Mesh(
          track(new THREE.BoxGeometry(0.08, 0.12, segLength)),
          shoulderStripMat,
        );
        railAccent.position.set(side * 6.1, 0.58, 0);
        seg.add(railAccent);

        const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 4.8, 0.18)), railMat);
        pylon.position.set(side * 6.6, 2.4, 0);
        seg.add(pylon);

        const lamp = new THREE.Mesh(track(new THREE.BoxGeometry(1.1, 0.1, 0.22)), pylonGlowMat);
        lamp.position.set(side * 6.0, 4.8, 0);
        seg.add(lamp);

        // 3D Roadside Speed / Direction Post Sign
        const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.07, 0.08, 3.0, 8)), railMat);
        post.position.set(side * 6.85, 1.5, -8);
        seg.add(post);
        const plate = new THREE.Mesh(track(new THREE.BoxGeometry(1.15, 0.85, 0.08)), whiteSteelMat);
        plate.position.set(side * 6.4, 2.65, -8);
        seg.add(plate);
        const arrowBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.85, 0.24, 0.1)), shoulderStripMat);
        arrowBar.position.set(side * 6.4, 2.65, -8);
        seg.add(arrowBar);

        // 3D Tiered Spectator Grandstands on alternating roadside lots
        if (i % 2 === 0) {
          const stand = new THREE.Group();
          stand.position.set(side * 9.8, 0, 0);
          for (let tier = 0; tier < 4; tier++) {
            const step = new THREE.Mesh(
              track(new THREE.BoxGeometry(1.2, 0.65, segLength * 0.72)),
              tier % 2 === 0 ? standStepMat : standSeatMat,
            );
            step.position.set(side * (tier * 0.95), 0.35 + tier * 0.65, 0);
            stand.add(step);
          }
          const roof = new THREE.Mesh(
            track(new THREE.BoxGeometry(4.2, 0.14, segLength * 0.76)),
            whiteSteelMat,
          );
          roof.position.set(side * 1.4, 4.2, 0);
          roof.rotation.z = side * 0.12;
          stand.add(roof);
          seg.add(stand);
        }

        const h = 16 + ((i + (side > 0 ? 3 : 0)) % 4) * 6;
        const bldg = new THREE.Mesh(
          track(new THREE.BoxGeometry(8, h, segLength * 0.9)),
          facadeMats[(i + (side > 0 ? 1 : 0)) % 3],
        );
        bldg.position.set(side * 17.5, h / 2, 0);
        seg.add(bldg);
      }

      // 3D Overhead Highway Exit Sign Bridge Gantry on every 2nd segment
      if (i % 2 === 1) {
        for (const side of [-1, 1]) {
          const gCol = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 6.4, 0.32)), railMat);
          gCol.position.set(side * 6.5, 3.2, 0);
          seg.add(gCol);
        }
        const gBeam = new THREE.Mesh(track(new THREE.BoxGeometry(13.4, 0.28, 0.32)), railMat);
        gBeam.position.set(0, 6.2, 0);
        seg.add(gBeam);

        const signBacking = new THREE.Mesh(track(new THREE.BoxGeometry(8.6, 2.2, 0.16)), railMat);
        signBacking.position.set(0, 5.4, 0.05);
        seg.add(signBacking);

        const signFace = new THREE.Mesh(
          track(new THREE.PlaneGeometry(8.3, 2.0)),
          signPanelMats[i % signPanelMats.length],
        );
        signFace.position.set(0, 5.4, 0.15);
        seg.add(signFace);
      }

      seg.position.z = 12 - i * segLength;
      scene.add(seg);
      segments.push(seg);
    }

    // Player Car Rig (instant sculpted fallback upgraded immediately to loaded GLTF/GLB car)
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
      playerCar = buildCyberCar(style, (item) => {
        carDisposables.push(item);
        return item;
      });
      scene.add(playerCar.root);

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
        .catch(() => {
          // Procedural sculpted fallback already active
        });
    };
    buildPlayer();
    rebuildCarRef.current = buildPlayer;

    // Shared geometries/materials for road pickups & ramp props
    const rampDeckMat = track(
      new THREE.MeshStandardMaterial({color: 0x1e293b, roughness: 0.3, metalness: 0.8}),
    );
    const rampEdgeMat = track(new THREE.MeshBasicMaterial({color: 0x3b82f6}));
    const rampArrowMat = track(new THREE.MeshBasicMaterial({color: 0xf8fafc}));
    const nitroMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.65,
        roughness: 0.18,
      }),
    );
    const coinMat = track(
      new THREE.MeshStandardMaterial({color: 0xf8fafc, metalness: 0.9, roughness: 0.15}),
    );
    const coinRimMat = track(
      new THREE.MeshStandardMaterial({color: 0x3b82f6, metalness: 0.85, roughness: 0.2}),
    );

    // Entities
    let traffic: TrafficCar[] = [];
    let roadObjects: RoadObject[] = [];
    let nextSpawnZ = -48;

    let playerX = 0;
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

    const spawnWave = () => {
      const openLane = Math.floor(Math.random() * 4);

      for (let lane = 0; lane < 4; lane++) {
        const x = ROAD_LANES[lane];
        if (lane === openLane) {
          const r = Math.random();
          if (r < 0.34) {
            const rampGroup = new THREE.Group();
            const deck = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.22, 5.2)), rampDeckMat);
            deck.rotation.x = 0.24;
            deck.position.y = 0.65;
            rampGroup.add(deck);

            const strip = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, 0.08, 4.8)), rampEdgeMat);
            strip.rotation.x = 0.24;
            strip.position.y = 0.78;
            rampGroup.add(strip);

            const tip = new THREE.Mesh(track(new THREE.BoxGeometry(2.0, 0.09, 0.45)), rampArrowMat);
            tip.rotation.x = 0.24;
            tip.position.set(0, 1.32, -2.1);
            rampGroup.add(tip);

            rampGroup.position.set(x, 0, nextSpawnZ);
            scene.add(rampGroup);
            roadObjects.push({kind: 'ramp', x, y: 0, z: nextSpawnZ, mesh: rampGroup});
          } else if (r < 0.66) {
            const nGroup = new THREE.Group();
            const bottle = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.28, 0.28, 0.95, 14)),
              nitroMat,
            );
            bottle.position.y = 0.8;
            nGroup.add(bottle);

            const ring = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 14)),
              rampArrowMat,
            );
            ring.position.y = 0.92;
            nGroup.add(ring);

            nGroup.position.set(x, 0, nextSpawnZ);
            scene.add(nGroup);
            roadObjects.push({kind: 'nitro', x, y: 0.8, z: nextSpawnZ, mesh: nGroup});
          } else {
            const cGroup = new THREE.Group();
            const coin = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 18)),
              coinRimMat,
            );
            coin.rotation.x = Math.PI / 2;
            coin.position.y = 0.8;
            cGroup.add(coin);

            const core = new THREE.Mesh(
              track(new THREE.CylinderGeometry(0.26, 0.26, 0.16, 18)),
              coinMat,
            );
            core.rotation.x = Math.PI / 2;
            core.position.y = 0.8;
            cGroup.add(core);

            cGroup.position.set(x, 0, nextSpawnZ);
            scene.add(cGroup);
            roadObjects.push({kind: 'coin', x, y: 0.8, z: nextSpawnZ, mesh: cGroup});
          }
          continue;
        }

        if (Math.random() < 0.58) {
          const kind = TRAFFIC_KINDS[Math.floor(Math.random() * TRAFFIC_KINDS.length)];
          const paint =
            kind === 'police' || kind === 'taxi'
              ? null
              : TRAFFIC_PAINTS[Math.floor(Math.random() * TRAFFIC_PAINTS.length)];

          const tGroup = new THREE.Group();
          tGroup.position.set(x, 0, nextSpawnZ);
          scene.add(tGroup);

          // Tiny lightweight silhouette shown only for a few ms if cache is still warming up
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
            .catch(() => {
              // Retain fallback box if model failed to load
            });
        }
      }
      nextSpawnZ -= 33;
    };

    const startRun = () => {
      clearEntities();
      playerX = 0;
      playerY = 0;
      playerVy = 0;
      barrelRollAngle = 0;
      isAirborne = false;
      speed = 50;
      distanceMeters = 0;
      nitro = 100;
      shields = 3;
      score = 0;
      runCoins = 0;
      takedowns = 0;
      stunts = 0;
      invuln = 0;
      shake = 0;
      nextSpawnZ = -48;
      eventText = '';
      while (nextSpawnZ > -175) spawnWave();
      setPhase('playing');
      soundFX.playCarRev();
    };
    startTriggerRef.current = startRun;

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const setEvent = (msg: string) => {
      eventText = msg;
      eventTimer = 1.4;
    };

    const tick = () => {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.08);
      const elapsed = clock.elapsedTime;

      if (phaseRef.current === 'menu') {
        if (playerCar) {
          playerCar.root.position.set(0, 0, 0);
          playerCar.root.rotation.set(0, elapsed * 0.45, 0);
          playerCar.nitroFlames.visible = false;
        }
        camera.position.set(0, 2.25, 5.7);
        camera.fov = 52;
        camera.updateProjectionMatrix();
        camera.lookAt(0, 0.75, 0);
      } else if (phaseRef.current === 'playing' && playerCar) {
        const k = keysRef.current;
        const boosting = k.nitro && nitro > 2;
        if (boosting) {
          nitro = Math.max(0, nitro - delta * 26);
        } else {
          nitro = Math.min(100, nitro + delta * 6);
        }

        const targetSpeed = boosting ? 92 : k.brake ? 36 : Math.min(72, 50 + score * 0.0015);
        speed = THREE.MathUtils.damp(speed, targetSpeed, 4.5, delta);

        const steerInput = (k.right ? 1 : 0) - (k.left ? 1 : 0);
        const steerSpeed = 12.5 * (settingsRef.current.touchSensitivity || 1);
        const prevX = playerX;
        playerX = THREE.MathUtils.clamp(playerX + steerInput * delta * steerSpeed, -5.0, 5.0);
        const latVel = (playerX - prevX) / Math.max(delta, 0.001);

        if (isAirborne) {
          playerVy -= 26 * delta;
          playerY += playerVy * delta;
          barrelRollAngle += delta * 9.5;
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
        if (eventTimer > 0) {
          eventTimer -= delta;
          if (eventTimer <= 0) eventText = '';
        }

        const dMove = speed * delta;
        distanceMeters += dMove * 0.85;
        score += dMove * (boosting ? 2.2 : 1.1);

        for (const seg of segments) {
          seg.position.z += dMove;
          if (seg.position.z > segLength + 4) seg.position.z -= segCount * segLength;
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

          if (Math.abs(obj.x - playerX) < 1.55 && Math.abs(obj.z) < 2.2 && playerY < 1.6) {
            if (obj.kind === 'ramp' && !isAirborne) {
              isAirborne = true;
              playerVy = 12.5;
              stunts += 1;
              score += 400;
              nitro = Math.min(100, nitro + 25);
              setEvent('AIR STUNT +400');
              soundFX.playJump();
            } else if (obj.kind === 'nitro') {
              nitro = Math.min(100, nitro + 40);
              score += 120;
              setEvent('NITRO REFILL');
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

          if (dx < 1.75 && dz < t.halfLen && playerY < 1.4) {
            if (boosting) {
              t.flying = true;
              t.vx = (t.x >= playerX ? 1 : -1) * 14;
              t.vy = 14;
              t.rotSpeed = 7;
              takedowns += 1;
              score += 250;
              runCoins += 3;
              shake = 0.55;
              setEvent('TAKEDOWN +250');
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
          ? barrelRollAngle
          : THREE.MathUtils.clamp(-latVel * 0.02, -0.18, 0.18);
        playerCar.root.rotation.y = THREE.MathUtils.clamp(-latVel * 0.022, -0.22, 0.22);
        playerCar.nitroFlames.visible = boosting;
        if (boosting) {
          playerCar.nitroFlames.scale.z = 0.9 + Math.sin(elapsed * 45) * 0.35;
        }
        for (const w of playerCar.wheels) {
          w.rotation.x -= delta * speed * 0.85;
        }

        const sX = settingsRef.current.cameraShake && shake > 0 ? (Math.random() - 0.5) * shake : 0;
        const sY = settingsRef.current.cameraShake && shake > 0 ? (Math.random() - 0.5) * shake : 0;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, playerX * 0.72 + sX, 9, delta);
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          3.2 + playerY * 0.65 + sY,
          8,
          delta,
        );
        camera.position.z = boosting ? 7.9 : 7.0;
        const baseFov = settingsRef.current.fov || 75;
        camera.fov = THREE.MathUtils.damp(
          camera.fov,
          boosting ? Math.min(98, baseFov + 12) : Math.max(58, baseFov - 10 + (speed - 45) * 0.22),
          5,
          delta,
        );
        camera.updateProjectionMatrix();
        camera.lookAt(playerX * 0.45, playerY + 0.95, -14);

        hudTick += delta;
        if (hudTick >= 0.06) {
          hudTick = 0;
          setHud({
            kmh: Math.round(speed * 4.1),
            nitro: Math.round(nitro),
            shields,
            score: Math.floor(score),
            distance: Math.floor(distanceMeters),
            runCoins,
            takedowns,
            stunts,
            eventText,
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
  }, [onFinishRun]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#06080d] text-white">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Responsive Top HUD Bar (fits 360px cleanly with zero clipping) */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-4">
        <button
          type="button"
          onClick={onExit}
          className="pointer-events-auto flex items-center gap-1.5 rounded-lg bg-black/85 border border-white/15 px-2.5 py-2 sm:px-3 text-xs font-semibold text-white hover:bg-blue-600/20 hover:border-blue-500/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-blue-400" />
          <span className="hidden sm:inline">Arcade Hub</span>
          <span className="sm:hidden">Hub</span>
        </button>

        {phase === 'playing' && (
          <div className="flex items-center gap-2 sm:gap-4 rounded-lg bg-black/85 border border-blue-500/30 px-2.5 py-1.5 sm:px-4 sm:py-2 min-w-0">
            <div className="flex items-center gap-1 font-display text-sm sm:text-lg font-bold text-white tabular-nums whitespace-nowrap">
              <Gauge className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-400 shrink-0" />
              <span>{hud.kmh}</span>
              <span className="hidden sm:inline text-xs font-medium text-blue-300">KM/H</span>
            </div>
            <span aria-hidden="true" className="text-white/20">|</span>
            <div className="font-display text-sm sm:text-lg font-bold text-blue-400 tabular-nums whitespace-nowrap">
              {hud.score.toLocaleString()}
            </div>
            <span aria-hidden="true" className="text-white/20">|</span>
            <div className="flex items-center gap-1 text-xs sm:text-sm font-bold text-white tabular-nums whitespace-nowrap">
              <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-400" />
              <span>{hud.shields}</span>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-3 rounded-lg bg-black/85 border border-white/15 px-2.5 py-2 sm:px-3 text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap shrink-0">
          <span className="hidden sm:flex items-center gap-1 text-white">
            <Trophy className="w-3.5 h-3.5 text-blue-400" />
            {bestScore.toLocaleString()}
          </span>
          <span className="flex items-center gap-1 text-blue-300">
            <Coins className="w-3.5 h-3.5 text-white" />
            {coins.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Live Event Callout */}
      {phase === 'playing' && hud.eventText && (
        <div className="pointer-events-none fixed top-16 sm:top-20 left-1/2 -translate-x-1/2 z-20 font-display text-lg sm:text-xl font-bold tracking-wider text-blue-300 whitespace-nowrap">
          {hud.eventText}
        </div>
      )}

      {/* Playing Nitro Gauge & Touch Steering Pad — non-overlapping at all breakpoints */}
      {phase === 'playing' && (
        <>
          <div className="pointer-events-none fixed bottom-20 left-3 right-3 sm:right-auto sm:bottom-5 sm:left-5 sm:w-56 z-20 rounded-lg bg-black/85 border border-white/15 px-3 py-2 sm:p-3">
            <div className="flex items-center justify-between text-[11px] sm:text-xs font-semibold">
              <span className="flex items-center gap-1.5 text-blue-400">
                <Flame className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                NITRO BOOST
              </span>
              <span className="tabular-nums text-white">{hud.nitro}%</span>
            </div>
            <div className="mt-1 h-1.5 sm:h-2 w-full rounded-xs bg-white/10 overflow-hidden">
              <div className="h-full bg-blue-500" style={{width: `${hud.nitro}%`}} />
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-slate-300 tabular-nums">
              <span>Takedowns: {hud.takedowns}</span>
              <span>Stunts: {hud.stunts}</span>
            </div>
          </div>

          <div className="pointer-events-auto fixed bottom-4 inset-x-3 sm:inset-x-auto sm:bottom-5 sm:right-5 z-20 flex items-center justify-between sm:justify-end gap-2">
            <button
              type="button"
              onPointerDown={() => (keysRef.current.left = true)}
              onPointerUp={() => (keysRef.current.left = false)}
              onPointerLeave={() => (keysRef.current.left = false)}
              className="w-14 h-12 sm:w-12 rounded-lg bg-black/85 border border-white/20 font-display font-bold text-white active:bg-blue-600 cursor-pointer"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.nitro = true)}
              onPointerUp={() => (keysRef.current.nitro = false)}
              onPointerLeave={() => (keysRef.current.nitro = false)}
              className="flex-1 sm:flex-none px-5 h-12 rounded-lg bg-blue-600 hover:bg-blue-500 active:bg-blue-400 font-display text-xs font-bold tracking-wider text-white cursor-pointer"
            >
              NITRO BOOST
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.right = true)}
              onPointerUp={() => (keysRef.current.right = false)}
              onPointerLeave={() => (keysRef.current.right = false)}
              className="w-14 h-12 sm:w-12 rounded-lg bg-black/85 border border-white/20 font-display font-bold text-white active:bg-blue-600 cursor-pointer"
            >
              ▶
            </button>
          </div>
        </>
      )}

      {/* Responsive Garage Drawer */}
      {phase === 'menu' && (
        <div className="pointer-events-auto fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-20 w-[94vw] max-w-3xl max-h-[58vh] flex flex-col rounded-xl bg-[#070a12]/95 border border-white/15 p-3.5 sm:p-5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10 shrink-0">
            <div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white">Apex Nitro 8</h2>
              <p className="text-[11px] sm:text-xs text-slate-300">
                Steer A/D or Arrows · Space / Shift for Nitro Takedowns & Air Ramps
              </p>
            </div>
            <button
              type="button"
              onClick={() => startTriggerRef.current?.()}
              className="flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-5 py-2.5 font-display text-sm font-bold text-white cursor-pointer"
            >
              <Play className="w-4 h-4 fill-white" />
              Launch Race
            </button>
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
                  className={`rounded-lg p-2.5 text-left border transition-colors cursor-pointer ${
                    active
                      ? 'bg-blue-950/60 border-blue-400'
                      : 'bg-black/60 border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-4 h-3 rounded-xs border border-white/25"
                        style={{backgroundColor: car.bodyColor}}
                      />
                      <span
                        className="w-4 h-3 rounded-xs border border-white/25"
                        style={{backgroundColor: car.accentColor}}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-blue-300">{car.category}</span>
                  </div>
                  <div className="mt-1.5 font-display text-sm font-bold text-white leading-tight">
                    {car.name}
                  </div>
                  <div className="mt-1 text-[11px] font-semibold tabular-nums">
                    {active ? (
                      <span className="text-blue-400">Selected</span>
                    ) : owned ? (
                      <span className="text-white/80">Owned</span>
                    ) : (
                      <span className={coins >= car.cost ? 'text-blue-300' : 'text-slate-500'}>
                        {car.cost} Coins
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Game Over Modal */}
      {phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl bg-[#070a12] border border-white/15 p-6 shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-white">Race Finished</h2>
            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-white/10 py-4">
              <div>
                <div className="text-xs text-slate-400">Score</div>
                <div className="font-display text-xl font-bold text-white tabular-nums">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Takedowns</div>
                <div className="font-display text-xl font-bold text-blue-400 tabular-nums">
                  {hud.takedowns}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Coins</div>
                <div className="font-display text-xl font-bold text-white tabular-nums">
                  +{hud.runCoins}
                </div>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <button
                type="button"
                onClick={() => startTriggerRef.current?.()}
                className="flex-1 flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 py-2.5 font-display text-sm font-bold text-white cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Race Again
              </button>
              <button
                type="button"
                onClick={() => setPhase('menu')}
                className="flex-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 py-2.5 text-sm font-semibold text-white cursor-pointer"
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
