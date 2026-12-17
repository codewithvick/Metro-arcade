import {
  ArrowLeft,
  Coins,
  Flag,
  Flame,
  Gauge,
  Play,
  RotateCcw,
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

  // Segment 1: Bottom straight going +X at z = +CURVE_RADIUS
  if (s < STRAIGHT_LEN) {
    const x = -xHalf + s;
    return {
      pos: new THREE.Vector3(x, 0, CURVE_RADIUS),
      tangent: new THREE.Vector3(1, 0, 0),
      normal: new THREE.Vector3(0, 0, 1), // outward right
      isCurve: false,
    };
  }

  // Segment 2: East curve (+xHalf, 0) from angle +PI/2 counter-clockwise to -PI/2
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

  // Segment 3: Top straight going -X at z = -CURVE_RADIUS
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

  // Segment 4: West curve (-xHalf, 0) from angle -PI/2 to -3*PI/2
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
  const [phase, setPhase] = useState<'menu' | 'playing' | 'finished'>('menu');
  const [hud, setHud] = useState({
    speedKmh: 0,
    lap: 1,
    position: 1,
    score: 0,
    nitro: 100,
    nitroActive: false,
    lapTimeSec: 0,
    earnedCoins: 0,
    won: false,
  });

  const keysRef = useRef({left: false, right: false, boost: false, brake: false});
  const startTriggerRef = useRef<(() => void) | null>(null);
  const onFinishRunRef = useRef(onFinishRun);
  onFinishRunRef.current = onFinishRun;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const activeCarStyle = CAR_STYLES.find((c) => c.id === selectedCarId) || CAR_STYLES[0];

  useEffect(() => {
    preloadOfflineModels();
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const theme = SKY_THEME_CONFIG[settings.skyTheme];
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(theme.skyHex);
    scene.fog = new THREE.FogExp2(theme.skyHex, 0.0052);

    const camera = new THREE.PerspectiveCamera(
      settings.fov,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      420,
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
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const hemi = new THREE.HemisphereLight(theme.hemiSky, 0x090f1e, 1.35);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(theme.keyColor, 2.2);
    sun.position.set(45, 70, 35);
    scene.add(sun);

    const textures = createProceduralTextures(
      Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    );
    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Stadium Ground Floor
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x070b14,
      roughness: 0.9,
      metalness: 0.1,
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    scene.add(ground);

    // Center infield logo slab
    const infieldMat = new THREE.MeshStandardMaterial({
      color: 0x0b1222,
      roughness: 0.85,
      metalness: 0.15,
    });
    const infield = new THREE.Mesh(
      new THREE.BoxGeometry(STRAIGHT_LEN + 24, 0.2, (CURVE_RADIUS - TRACK_HALF_WIDTH - 2) * 2),
      infieldMat,
    );
    infield.position.y = 0.02;
    scene.add(infield);

    // Build closed asphalt track ribbon + curbs + outer walls via TrackSample steps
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

      // Road quad strip
      const lPt = p.clone().addScaledVector(n, -TRACK_HALF_WIDTH);
      const rPt = p.clone().addScaledVector(n, TRACK_HALF_WIDTH);
      roadPositions.push(lPt.x, 0.02, lPt.z, rPt.x, 0.02, rPt.z);
      roadUvs.push(0, s * 0.14, 1, s * 0.14);

      // Inner & Outer barrier strip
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

    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeo.setIndex(roadIndices);
    roadGeo.computeVertexNormals();

    const trackTex = track(textures.platformConcrete.clone());
    trackTex.needsUpdate = true;
    trackTex.repeat.set(1, 1);
    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({
        map: trackTex,
        color: 0x1e293b,
        roughness: 0.72,
        metalness: 0.12,
      }),
    );
    scene.add(roadMesh);

    const innerCurbGeo = new THREE.BufferGeometry();
    innerCurbGeo.setAttribute('position', new THREE.Float32BufferAttribute(innerCurbPositions, 3));
    innerCurbGeo.setIndex(curbIndices);
    innerCurbGeo.computeVertexNormals();
    scene.add(
      new THREE.Mesh(
        innerCurbGeo,
        new THREE.MeshStandardMaterial({
          color: 0x2563eb,
          emissive: 0x1d4ed8,
          emissiveIntensity: 0.35,
          roughness: 0.4,
        }),
      ),
    );

    const outerCurbGeo = new THREE.BufferGeometry();
    outerCurbGeo.setAttribute('position', new THREE.Float32BufferAttribute(outerCurbPositions, 3));
    outerCurbGeo.setIndex(curbIndices);
    outerCurbGeo.computeVertexNormals();
    scene.add(
      new THREE.Mesh(
        outerCurbGeo,
        new THREE.MeshStandardMaterial({
          color: 0xf8fafc,
          roughness: 0.4,
        }),
      ),
    );

    // 3D Start/Finish Gantry at s = 18
    const finishS = 18;
    const finishSample = sampleOvalTrack(finishS);
    const gantryGroup = new THREE.Group();
    gantryGroup.position.copy(finishSample.pos);
    gantryGroup.rotation.y = Math.atan2(finishSample.tangent.x, finishSample.tangent.z);

    const pillarMat = new THREE.MeshStandardMaterial({color: 0x0f172a, metalness: 0.8, roughness: 0.3});
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.2, 0.9), pillarMat);
      col.position.set(side * (TRACK_HALF_WIDTH + 0.6), 4.1, 0);
      gantryGroup.add(col);
    }
    const signBannerTex = createRoadSignTexture('COBALT GP  ·  START / FINISH', '#38bdf8');
    const headerBeam = new THREE.Mesh(
      new THREE.BoxGeometry(TRACK_HALF_WIDTH * 2 + 2.2, 2.3, 0.95),
      new THREE.MeshStandardMaterial({
        map: signBannerTex,
        emissiveMap: signBannerTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.65,
      }),
    );
    headerBeam.position.set(0, 7.6, 0);
    gantryGroup.add(headerBeam);

    // Checkered road line
    const checkLine = new THREE.Mesh(
      new THREE.PlaneGeometry(TRACK_HALF_WIDTH * 1.92, 2.2),
      new THREE.MeshBasicMaterial({color: 0xf8fafc}),
    );
    checkLine.rotation.x = -Math.PI / 2;
    checkLine.position.y = 0.035;
    gantryGroup.add(checkLine);
    scene.add(gantryGroup);

    // 3D Tiered Spectator Grandstands along both straightaways
    const buildGrandstand = (centerX: number, zPos: number, facingSign: number) => {
      const stand = new THREE.Group();
      stand.position.set(centerX, 0, zPos);
      if (facingSign < 0) stand.rotation.y = Math.PI;

      const baseMat = new THREE.MeshStandardMaterial({color: 0x0b1120, metalness: 0.45, roughness: 0.6});
      const seatBlueMat = new THREE.MeshStandardMaterial({color: 0x2563eb, roughness: 0.45});
      const whiteTrimMat = new THREE.MeshStandardMaterial({color: 0xf8fafc, roughness: 0.35});

      for (let tier = 0; tier < 5; tier++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(46, 0.9, 1.8), tier % 2 === 0 ? seatBlueMat : baseMat);
        step.position.set(0, 0.6 + tier * 0.9, tier * 1.5);
        stand.add(step);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(48, 0.45, 9.5), whiteTrimMat);
      roof.position.set(0, 8.8, 3.6);
      roof.rotation.x = 0.14;
      stand.add(roof);

      for (const sx of [-21, 0, 21]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 8.6, 0.55), baseMat);
        post.position.set(sx, 4.3, 6.8);
        stand.add(post);

        const flood = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 0.7, 0.5),
          new THREE.MeshBasicMaterial({color: 0xe0f2fe}),
        );
        flood.position.set(sx, 9.5, 0.6);
        stand.add(flood);
      }
      scene.add(stand);
    };

    buildGrandstand(0, CURVE_RADIUS + TRACK_HALF_WIDTH + 4.5, -1);
    buildGrandstand(0, -CURVE_RADIUS - TRACK_HALF_WIDTH - 4.5, 1);

    // 3D Corner Chevron Road Signs around East and West Curves + Braking Zone Signs
    const chevronTex = createChevronTexture();
    const chevronMat = new THREE.MeshStandardMaterial({
      map: chevronTex,
      emissiveMap: chevronTex,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      roughness: 0.3,
    });
    const postMat = new THREE.MeshStandardMaterial({color: 0xe2e8f0, metalness: 0.7, roughness: 0.3});

    for (let i = 0; i < STEPS; i += 5) {
      const s = (i / STEPS) * LAP_LENGTH;
      const sample = sampleOvalTrack(s);
      if (!sample.isCurve) continue;
      const signGroup = new THREE.Group();
      const pos = sample.pos.clone().addScaledVector(sample.normal, TRACK_HALF_WIDTH + 1.8);
      signGroup.position.copy(pos);
      signGroup.lookAt(sample.pos.x, 1.4, sample.pos.z);

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), postMat);
      post.position.y = 1.1;
      signGroup.add(post);

      const board = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 0.14), chevronMat);
      board.position.y = 2.2;
      signGroup.add(board);
      scene.add(signGroup);
    }

    // 3D Overhead Braking / Sector Road Signs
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
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 0.5), pillarMat);
        leg.position.set(side * (TRACK_HALF_WIDTH + 0.6), 3.1, 0);
        arch.add(leg);
      }
      const tex = createRoadSignTexture(ss.text, ss.accent);
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(TRACK_HALF_WIDTH * 1.9, 1.75, 0.5),
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: 0xffffff,
          emissiveIntensity: 0.45,
        }),
      );
      panel.position.y = 6.0;
      arch.add(panel);
      scene.add(arch);
    }

    // Turbo Drift Pads on track
    const padSList = [52, 195, 248, 360];
    const padMeshes: THREE.Mesh[] = [];
    for (const ps of padSList) {
      const sample = sampleOvalTrack(ps);
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 0.08, 7.6),
        new THREE.MeshBasicMaterial({color: 0x38bdf8}),
      );
      pad.position.copy(sample.pos);
      pad.position.y = 0.05;
      pad.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z);
      scene.add(pad);
      padMeshes.push(pad);
    }

    // Player Car (procedural fallback swapped immediately when GLTF loads)
    const playerContainer = new THREE.Group();
    scene.add(playerContainer);
    let playerGltf: GltfCarInstance | null = null;
    const fallbackPlayerRig = buildCyberCar(activeCarStyle, track);
    const fallbackPlayer = fallbackPlayerRig.root;
    playerContainer.add(fallbackPlayer);

    let disposed = false;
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
      .catch(() => {
        // fallback remains active
      });

    // 3 Real GLTF AI Rivals
    const rivalConfigs: Array<{
      kind: TrafficModelId | 'race' | 'future';
      color: string;
      offset: number;
      startS: number;
      speed: number;
    }> = [
      {kind: 'sports-sedan', color: '#f8fafc', offset: -3.2, startS: 26, speed: 50},
      {kind: 'police', color: '#0f172a', offset: 3.0, startS: 32, speed: 53},
      {kind: 'suv', color: '#1d4ed8', offset: -0.4, startS: 38, speed: 55.5},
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
        .catch(() => {
          // keep fallback
        });
      return r;
    });

    // Race simulation state
    let running = false;
    let playerS = 14;
    let playerLat = 1.6;
    let playerSpeed = 0;
    let nitro = 100;
    let totalDistance = 0;
    let raceElapsed = 0;
    let hudTimer = 0;
    let driftAngle = 0;

    const resetRace = () => {
      playerS = 14;
      playerLat = 2.0;
      playerSpeed = 24;
      nitro = 100;
      totalDistance = 0;
      raceElapsed = 0;
      driftAngle = 0;
      rivals.forEach((r, idx) => {
        r.s = 22 + idx * 6;
        r.laneOffset = rivalConfigs[idx].offset;
      });
      running = true;
      setPhase('playing');
      soundFX.playLaneSwitch();
    };
    startTriggerRef.current = resetRace;

    const syncVehicles = (dt: number) => {
      const pSample = sampleOvalTrack(playerS);
      const pPos = pSample.pos.clone().addScaledVector(pSample.normal, playerLat);
      playerContainer.position.copy(pPos);
      // Player GLTF nose points -Z while tangent points forward, so face tangent (-Z forward means atan2(-tx, -tz))
      const yaw = Math.atan2(-pSample.tangent.x, -pSample.tangent.z);
      playerContainer.rotation.set(0, yaw + driftAngle, 0);

      if (playerGltf) {
        for (const w of playerGltf.wheels) {
          w.rotation.x -= playerSpeed * dt * 0.42;
        }
        playerGltf.nitroFlames.visible = keysRef.current.boost && nitro > 2;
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

      // Follow camera behind player along track tangent
      const camBack = pSample.tangent.clone().multiplyScalar(-9.8);
      const camTarget = pPos.clone().add(camBack).add(new THREE.Vector3(0, 4.1, 0));
      camera.position.lerp(camTarget, running ? 0.16 : 0.08);
      const lookPoint = pPos.clone().addScaledVector(pSample.tangent, 12).add(new THREE.Vector3(0, 1.1, 0));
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

      if (running) {
        raceElapsed += dt;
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

        // Turbo boost pads
        const wrappedS = ((playerS % LAP_LENGTH) + LAP_LENGTH) % LAP_LENGTH;
        for (const ps of padSList) {
          if (Math.abs(wrappedS - ps) < 4.2 && Math.abs(playerLat) < 2.8) {
            playerSpeed = Math.max(playerSpeed, 72);
            nitro = Math.min(100, nitro + 18 * dt);
          }
        }

        // Advance player & rivals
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

        if (totalDistance >= LAP_LENGTH * TOTAL_LAPS) {
          running = false;
          const won = rank === 1;
          const finishBonus = (5 - rank) * 400;
          const finalScore = Math.round(totalDistance * 2.2 + finishBonus + Math.max(0, 120 - raceElapsed) * 8);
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
            });
          }
        }
      } else {
        // Gentle idle showcase spin on grid
        playerS += 6 * dt;
        for (const r of rivals) r.s += 6 * dt;
      }

      syncVehicles(dt);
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
  }, [activeCarStyle, settings.graphicsQuality, settings.skyTheme, settings.fov]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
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
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#060912] text-white select-none">
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 p-3 sm:p-5">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1.5 rounded-lg bg-[#070b14]/92 border border-white/15 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-950/80 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Hub
          </button>
          <div className="hidden sm:block rounded-lg bg-[#070b14]/92 border border-blue-500/35 px-3 py-2 text-xs font-bold text-white">
            Cobalt GP · 3D Circuit
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 rounded-lg bg-[#070b14]/92 border border-white/15 px-3 py-2 text-xs font-bold tabular-nums">
          <span className="flex items-center gap-1 text-blue-400">
            <Flag className="w-3.5 h-3.5" />
            Lap {hud.lap}/{TOTAL_LAPS}
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-white">P{hud.position}/4</span>
          <span className="text-slate-600">|</span>
          <span className="flex items-center gap-1 text-sky-300">
            <Gauge className="w-3.5 h-3.5" />
            {hud.speedKmh} km/h
          </span>
          <span className="hidden sm:inline text-slate-600">|</span>
          <span className="hidden sm:flex items-center gap-1 text-white">
            <Trophy className="w-3.5 h-3.5 text-blue-400" />
            {bestScore.toLocaleString()}
          </span>
        </div>
      </header>

      {/* Bottom Live Nitro & Touch Steering */}
      {phase === 'playing' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-wrap items-end justify-between gap-2 p-3 sm:p-5">
          <div className="w-44 sm:w-52 rounded-lg bg-[#070b14]/92 border border-white/15 p-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-blue-400">
                <Flame className="w-3.5 h-3.5" />
                TURBO NITRO
              </span>
              <span className="tabular-nums text-white">{hud.nitro}%</span>
            </div>
            <div className="mt-1.5 h-2 w-full rounded-xs bg-slate-900 overflow-hidden">
              <div
                className="h-full bg-blue-500 transition-all"
                style={{width: `${hud.nitro}%`}}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
              <span>Time: {hud.lapTimeSec.toFixed(1)}s</span>
              <span>Pts: {hud.score.toLocaleString()}</span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => (keysRef.current.left = true)}
              onPointerUp={() => (keysRef.current.left = false)}
              onPointerLeave={() => (keysRef.current.left = false)}
              className="w-12 h-12 rounded-lg bg-[#070b14]/92 border border-white/20 text-sm font-bold text-white active:bg-blue-600 cursor-pointer"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.boost = true)}
              onPointerUp={() => (keysRef.current.boost = false)}
              onPointerLeave={() => (keysRef.current.boost = false)}
              className="px-4 h-12 rounded-lg bg-blue-600 hover:bg-blue-500 border border-blue-400/50 text-xs font-bold text-white tracking-wide cursor-pointer"
            >
              NITRO
            </button>
            <button
              type="button"
              onPointerDown={() => (keysRef.current.right = true)}
              onPointerUp={() => (keysRef.current.right = false)}
              onPointerLeave={() => (keysRef.current.right = false)}
              className="w-12 h-12 rounded-lg bg-[#070b14]/92 border border-white/20 text-sm font-bold text-white active:bg-blue-600 cursor-pointer"
            >
              ▶
            </button>
          </div>
        </div>
      )}

      {/* Pre-Race Garage & Start Overlay */}
      {phase === 'menu' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-xl rounded-xl bg-[#070b14]/95 border border-white/15 p-5 sm:p-6 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-blue-400">
                  Closed 3D Circuit Championship
                </div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  Cobalt GP: Circuit 3D
                </h1>
              </div>
              <div className="flex items-center gap-1.5 rounded-lg bg-black border border-white/15 px-3 py-1.5 text-xs font-bold text-white tabular-nums">
                <Coins className="w-3.5 h-3.5 text-blue-400" />
                {coins.toLocaleString()}
              </div>
            </div>

            <p className="mt-2 text-xs text-slate-300 leading-relaxed">
              Battle 3 AI 3D rival drivers across 3 full laps under floodlit stadium stands. Hit cyan
              track pads, steer tight through chevron curves, and fire Nitro on the straights.
            </p>

            <div className="mt-4">
              <div className="text-[11px] font-semibold text-slate-400 mb-2">
                Select Race Vehicle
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
                      className={`rounded-lg p-2.5 text-left border transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-600/20 border-blue-400 text-white'
                          : 'bg-black/60 border-white/10 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      <div className="text-xs font-bold truncate">{car.name}</div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        {active ? 'Selected' : unlocked ? car.category : `${car.cost} Coins`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[11px] text-slate-400">
                Steer: A / D or Arrows · Nitro: Space / Shift · Brake: S
              </div>
              <button
                type="button"
                onClick={() => startTriggerRef.current?.()}
                className="flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-6 py-2.5 font-display text-sm font-bold text-white cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                Start 3-Lap Race
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Podium Finish Overlay */}
      {phase === 'finished' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-xl bg-[#070b14] border border-white/15 p-6 shadow-2xl">
            <div className="text-xs font-semibold text-blue-400">Checkered Flag</div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">
              Finished P{hud.position} {hud.won ? '— Race Winner' : ''}
            </h2>

            <div className="mt-4 grid grid-cols-3 gap-3 border-y border-white/10 py-4 tabular-nums">
              <div>
                <div className="text-xs text-slate-400">Final Score</div>
                <div className="font-display text-xl font-bold text-white">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Race Time</div>
                <div className="font-display text-xl font-bold text-sky-300">
                  {hud.lapTimeSec.toFixed(1)}s
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-400">Coins Earned</div>
                <div className="font-display text-xl font-bold text-white">
                  +{hud.earnedCoins}
                </div>
              </div>
            </div>

            <div className="mt-5 flex gap-2.5">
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
                onClick={onExit}
                className="flex-1 rounded-lg bg-white text-black hover:bg-slate-200 py-2.5 font-display text-sm font-bold cursor-pointer"
              >
                Arcade Hub
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
