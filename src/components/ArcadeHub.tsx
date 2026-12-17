import {
  Award,
  BookOpen,
  Car,
  Coins,
  Crosshair,
  Flag,
  Play,
  Search,
  Settings,
  SlidersHorizontal,
  Trophy,
  Zap,
} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {
  createGltfCarInstance,
  createGltfRunnerInstance,
  type GltfCarInstance,
  type GltfRunnerInstance,
} from '../game/gltfAssets';
import {CAR_STYLES, CHARACTER_SKINS} from '../game/skins';
import type {PlayerProgress} from '../game/types';
import {OfflineStatusNotice, PWAInstallButton} from './PWAControls';

export type GameId =
  | 'metro-sprint'
  | 'apex-nitro'
  | 'cobalt-gp'
  | 'strike-fps'
  | 'detective';

type Category = 'all' | 'racing-runner' | 'fps-mystery';

export interface GameCatalogEntry {
  id: GameId;
  title: string;
  genre: string;
  category: Exclude<Category, 'all'>;
  techLabel: string;
  description: string;
  icon: typeof Play;
}

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'metro-sprint',
    title: 'Metro Sprint 3D',
    genre: '3D Endless Runner',
    category: 'racing-runner',
    techLabel: '3D Trains · Signs · Stands',
    description:
      'Leap across multi-car 3D trains, pass under elevated signal gantries and platform stands, perform 360 parkour rolls, and hijack a Getaway Coupe.',
    icon: Zap,
  },
  {
    id: 'apex-nitro',
    title: 'Apex Nitro 8',
    genre: '3D Highway Racer',
    category: 'racing-runner',
    techLabel: '6 Traffic Classes · Stunts',
    description:
      'Blast down midnight expressways past sedans, SUVs, police units, and trucks with aerial stunt ramps, highway sign bridges, and Nitro takedowns.',
    icon: Car,
  },
  {
    id: 'cobalt-gp',
    title: 'Cobalt GP: Circuit 3D',
    genre: '3D Track Championship',
    category: 'racing-runner',
    techLabel: '3-Lap Oval · AI Rivals',
    description:
      'Race 3 laps against live 3D AI drivers inside a floodlit stadium circuit featuring tiered grandstands, chevron curve signs, and turbo drift pads.',
    icon: Flag,
  },
  {
    id: 'strike-fps',
    title: 'Strike Protocol: Blackout',
    genre: '3D Tactical FPS',
    category: 'fps-mystery',
    techLabel: 'Weapons · Reload · ADS',
    description:
      'Offline COD-style first-person combat across Compound 9 with animated weapon reloads, ironsight zoom, recoil control, and escalating bot waves.',
    icon: Crosshair,
  },
  {
    id: 'detective',
    title: 'Casefile Zero 3D',
    genre: '3D Forensic Mystery',
    category: 'fps-mystery',
    techLabel: '4 Interactive 3D Rooms',
    description:
      'Inspect live WebGL crime scenes, click physical 3D evidence beacons, interrogate Precinct 9 suspects, and issue arrest warrants.',
    icon: Search,
  },
];

const HERO_IDS: GameId[] = [
  'metro-sprint',
  'apex-nitro',
  'cobalt-gp',
  'strike-fps',
  'detective',
];

function Hero3DStage({
  heroId,
  progress,
}: {
  heroId: GameId;
  progress: PlayerProgress;
}) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060a14);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80,
    );
    camera.position.set(0, 1.85, 5.2);
    camera.lookAt(0, 0.85, 0);

    const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    scene.add(new THREE.HemisphereLight(0x60a5fa, 0x090f1d, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(4, 7, 5);
    scene.add(key);

    // Pedestal
    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.35, 0.18, 36),
      new THREE.MeshStandardMaterial({color: 0x0f172a, metalness: 0.72, roughness: 0.25}),
    );
    plinth.position.y = -0.09;
    scene.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.98, 2.1, 44),
      new THREE.MeshBasicMaterial({color: 0x2563eb, side: THREE.DoubleSide}),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    let disposed = false;
    let runnerInst: GltfRunnerInstance | null = null;
    let carInst: GltfCarInstance | null = null;

    if (heroId === 'apex-nitro' || heroId === 'cobalt-gp') {
      const carStyle =
        CAR_STYLES.find((c) => c.id === progress.selectedCarId) ||
        (heroId === 'cobalt-gp' ? CAR_STYLES[5] : CAR_STYLES[0]);
      camera.position.set(0, 1.9, 5.5);
      camera.lookAt(0, 0.55, 0);
      createGltfCarInstance(carStyle)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          carInst = inst;
          stageGroup.add(inst.root);
        })
        .catch(() => {});
    } else if (heroId === 'strike-fps') {
      camera.position.set(0, 1.55, 3.8);
      camera.lookAt(0, 0.9, 0);
      // 3D Tactical Rifle + Optic Pedestal Display
      const rifle = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        metalness: 0.82,
        roughness: 0.28,
      });
      const blueMat = new THREE.MeshStandardMaterial({
        color: 0x2563eb,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.45,
      });
      const whiteMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        metalness: 0.4,
        roughness: 0.3,
      });
      const receiver = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.26, 0.16), bodyMat);
      receiver.position.y = 1.0;
      rifle.add(receiver);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.15, 10), whiteMat);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.set(1.15, 1.04, 0);
      rifle.add(barrel);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.42, 0.11), blueMat);
      mag.position.set(0.1, 0.68, 0);
      mag.rotation.z = -0.18;
      rifle.add(mag);
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.13), bodyMat);
      stock.position.set(-0.95, 0.96, 0);
      rifle.add(stock);
      const optic = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.12), whiteMat);
      optic.position.set(-0.05, 1.22, 0);
      rifle.add(optic);
      rifle.position.x = -0.15;
      stageGroup.add(rifle);
    } else if (heroId === 'detective') {
      camera.position.set(0, 1.9, 4.4);
      camera.lookAt(0, 0.8, 0);
      // Floating Hextech Evidence Core & Hologram Rings
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x2563eb,
          emissiveIntensity: 0.75,
          metalness: 0.4,
          roughness: 0.15,
        }),
      );
      core.position.y = 1.05;
      stageGroup.add(core);
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.04, 12, 36),
        new THREE.MeshStandardMaterial({color: 0xf8fafc, metalness: 0.8, roughness: 0.2}),
      );
      halo.position.y = 1.05;
      halo.rotation.x = Math.PI / 3;
      stageGroup.add(halo);
    } else {
      const skin =
        CHARACTER_SKINS.find((s) => s.id === progress.selectedSkinId) || CHARACTER_SKINS[0];
      camera.position.set(0, 1.65, 4.35);
      camera.lookAt(0, 0.95, 0);
      createGltfRunnerInstance(skin)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          runnerInst = inst;
          stageGroup.add(inst.root);
        })
        .catch(() => {});
    }

    const handleResize = () => {
      if (!container) return;
      camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let last = performance.now();
    const loop = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      stageGroup.rotation.y += dt * 0.65;
      if (runnerInst) {
        runnerInst.updatePose('run', dt, now / 1000, 0, 0);
      }
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      runnerInst?.dispose();
      carInst?.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [heroId, progress.selectedCarId, progress.selectedSkinId]);

  return <div ref={mountRef} className="w-full h-full bg-[#060a14]" />;
}

function SceneCardSchematic({id}: {id: GameId}) {
  if (id === 'metro-sprint') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full bg-[#050811]" aria-hidden="true">
        <defs>
          <linearGradient id="ms-bg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#050811" />
          </linearGradient>
        </defs>
        <rect width="320" height="180" fill="url(#ms-bg)" />
        {/* 3D Perspective Rails */}
        <line x1="160" y1="30" x2="30" y2="180" stroke="#3b82f6" strokeWidth="2.5" />
        <line x1="160" y1="30" x2="115" y2="180" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.6" />
        <line x1="160" y1="30" x2="205" y2="180" stroke="#ffffff" strokeWidth="2" strokeOpacity="0.6" />
        <line x1="160" y1="30" x2="290" y2="180" stroke="#3b82f6" strokeWidth="2.5" />
        {/* Overhead 3D Signal Gantry */}
        <rect x="64" y="34" width="192" height="16" rx="2" fill="#0b1120" stroke="#38bdf8" strokeWidth="2" />
        <rect x="74" y="48" width="6" height="58" fill="#1e293b" />
        <rect x="240" y="48" width="6" height="58" fill="#1e293b" />
        {/* Stylized Train Box */}
        <rect x="118" y="66" width="84" height="62" rx="6" fill="#0f172a" stroke="#ffffff" strokeWidth="2.5" />
        <rect x="128" y="76" width="64" height="20" rx="2" fill="#2563eb" />
        <circle cx="136" cy="112" r="5" fill="#ffffff" />
        <circle cx="184" cy="112" r="5" fill="#ffffff" />
      </svg>
    );
  }

  if (id === 'apex-nitro') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full bg-[#050811]" aria-hidden="true">
        <rect width="320" height="180" fill="#060a14" />
        <polygon points="120,28 200,28 310,180 10,180" fill="#0b1120" stroke="#2563eb" strokeWidth="2" />
        <line x1="160" y1="32" x2="160" y2="180" stroke="#ffffff" strokeWidth="2" strokeDasharray="10 8" />
        {/* Overhead Highway Sign Bridge */}
        <rect x="44" y="24" width="232" height="22" rx="3" fill="#070b14" stroke="#38bdf8" strokeWidth="2" />
        <rect x="52" y="46" width="7" height="72" fill="#1e293b" />
        <rect x="261" y="46" width="7" height="72" fill="#1e293b" />
        {/* Sleek Blue Coupe Silhouette */}
        <polygon points="104,132 132,106 188,106 216,132 212,150 108,150" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
        <polygon points="134,110 186,110 198,124 122,124" fill="#060a14" />
      </svg>
    );
  }

  if (id === 'cobalt-gp') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full bg-[#050811]" aria-hidden="true">
        <rect width="320" height="180" fill="#060a14" />
        {/* Closed Circuit Track Oval */}
        <rect x="34" y="34" width="252" height="112" rx="56" fill="none" stroke="#1e293b" strokeWidth="26" />
        <rect x="34" y="34" width="252" height="112" rx="56" fill="none" stroke="#ffffff" strokeWidth="1.5" strokeDasharray="8 8" />
        <rect x="34" y="34" width="252" height="112" rx="56" fill="none" stroke="#2563eb" strokeWidth="2" />
        {/* 3 Cars Racing */}
        <rect x="130" y="138" width="22" height="11" rx="3" fill="#ffffff" />
        <rect x="168" y="135" width="24" height="12" rx="3" fill="#38bdf8" />
        <rect x="220" y="30" width="22" height="11" rx="3" fill="#2563eb" stroke="#ffffff" strokeWidth="1" />
      </svg>
    );
  }

  if (id === 'strike-fps') {
    return (
      <svg viewBox="0 0 320 180" className="w-full h-full bg-[#050811]" aria-hidden="true">
        <rect width="320" height="180" fill="#060a14" />
        <circle cx="160" cy="90" r="56" fill="none" stroke="#2563eb" strokeWidth="1.5" strokeOpacity="0.55" />
        <circle cx="160" cy="90" r="24" fill="none" stroke="#38bdf8" strokeWidth="2" />
        <line x1="88" y1="90" x2="140" y2="90" stroke="#ffffff" strokeWidth="2" />
        <line x1="180" y1="90" x2="232" y2="90" stroke="#ffffff" strokeWidth="2" />
        <line x1="160" y1="22" x2="160" y2="70" stroke="#ffffff" strokeWidth="2" />
        <line x1="160" y1="110" x2="160" y2="158" stroke="#ffffff" strokeWidth="2" />
        <circle cx="160" cy="90" r="3" fill="#38bdf8" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 320 180" className="w-full h-full bg-[#050811]" aria-hidden="true">
      <rect width="320" height="180" fill="#060a14" />
      <polygon points="160,30 250,76 250,148 160,172 70,148 70,76" fill="#0b1120" stroke="#2563eb" strokeWidth="2" />
      <line x1="160" y1="30" x2="160" y2="172" stroke="#1e293b" strokeWidth="1.5" />
      <circle cx="160" cy="95" r="22" fill="#2563eb" fillOpacity="0.3" stroke="#ffffff" strokeWidth="2" />
      <circle cx="160" cy="95" r="7" fill="#38bdf8" />
    </svg>
  );
}

interface ArcadeHubProps {
  progress: PlayerProgress;
  onSelectGame: (id: GameId) => void;
  onOpenArmory: () => void;
  onOpenStory: () => void;
  onOpenStats: () => void;
  onOpenSettings: () => void;
}

export function ArcadeHub({
  progress,
  onSelectGame,
  onOpenArmory,
  onOpenStory,
  onOpenStats,
  onOpenSettings,
}: ArcadeHubProps) {
  const [category, setCategory] = useState<Category>('all');
  const [heroId, setHeroId] = useState<GameId>('metro-sprint');

  const filtered =
    category === 'all'
      ? GAME_CATALOG
      : GAME_CATALOG.filter((g) => g.category === category);

  const heroGame = GAME_CATALOG.find((g) => g.id === heroId) || GAME_CATALOG[0];

  const getScore = (id: GameId) => {
    if (id === 'metro-sprint') return progress.highScore;
    if (id === 'detective') return progress.solvedCases.length;
    return progress.gameScores[id] || 0;
  };

  return (
    <div className="w-full h-full overflow-y-auto bg-[#060912] text-white">
      {/* Top Navigation Bar — White / Black / Cobalt Blue */}
      <header className="sticky top-0 z-20 bg-[#060912]/95 border-b border-white/10 px-3 sm:px-8 py-3.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white whitespace-nowrap">
              Cobalt Zero <span className="text-blue-400">3D</span>
            </div>

            <nav
              aria-label="Game categories"
              className="hidden md:flex items-center gap-1 bg-[#0b1120] p-1 rounded-lg border border-white/12"
            >
              {[
                {id: 'all', label: 'All 3D Games'},
                {id: 'racing-runner', label: 'Racing & Runner'},
                {id: 'fps-mystery', label: 'FPS & Detective'},
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id as Category)}
                  className={`px-3 py-1.5 text-xs font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    category === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenArmory}
              className="flex items-center gap-1.5 rounded-lg bg-white text-black hover:bg-slate-200 px-3 py-2 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Armory
            </button>

            <button
              type="button"
              onClick={onOpenStory}
              className="flex items-center gap-1.5 rounded-lg bg-[#0d1424] hover:bg-blue-950 border border-white/15 px-3 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-blue-400" />
              Story
            </button>

            <button
              type="button"
              onClick={onOpenStats}
              className="flex items-center gap-1.5 rounded-lg bg-[#0d1424] hover:bg-blue-950 border border-white/15 px-3 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Award className="w-3.5 h-3.5 text-blue-400" />
              Stats
            </button>

            <div className="flex items-center gap-1.5 rounded-lg bg-[#0d1424] border border-white/15 px-3 py-2 text-xs font-bold text-white tabular-nums whitespace-nowrap">
              <Coins className="w-3.5 h-3.5 text-blue-400" />
              <span>{progress.coins.toLocaleString()}</span>
            </div>

            <PWAInstallButton />

            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-1.5 rounded-lg bg-[#0d1424] hover:bg-blue-950 border border-white/15 px-3 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-3 sm:px-8 py-6">
        {/* Mobile Category Filter */}
        <div className="flex md:hidden items-center gap-1 bg-[#0b1120] p-1 rounded-lg border border-white/12 mb-4 overflow-x-auto">
          {[
            {id: 'all', label: 'All 3D'},
            {id: 'racing-runner', label: 'Racing & Runner'},
            {id: 'fps-mystery', label: 'FPS & Mystery'},
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id as Category)}
              className={`flex-1 px-3 py-1.5 text-xs font-bold rounded-md whitespace-nowrap cursor-pointer ${
                category === tab.id ? 'bg-blue-600 text-white' : 'text-slate-300'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Live 3D Showcase Hero */}
        <section className="rounded-xl bg-[#0b1120] border border-white/15 overflow-hidden mb-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 relative h-64 sm:h-80 lg:h-[360px] bg-[#060a14] border-b lg:border-b-0 lg:border-r border-white/10">
              <Hero3DStage heroId={heroId} progress={progress} />
            </div>

            <div className="lg:col-span-6 p-5 sm:p-7 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-blue-400">
                  <span>{heroGame.genre}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-slate-300">{heroGame.techLabel}</span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-slate-400">100% WebGL 3D</span>
                </div>

                <h1 className="mt-2.5 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  {heroGame.title}
                </h1>

                <p className="mt-3 text-sm text-slate-300 leading-relaxed max-w-xl">
                  {heroGame.description}
                </p>

                <div className="mt-5 grid grid-cols-3 gap-3 border-y border-white/10 py-3.5 tabular-nums">
                  <div>
                    <div className="text-[11px] text-slate-400">Personal Best</div>
                    <div className="font-display text-lg font-bold text-white">
                      {heroGame.id === 'detective'
                        ? `${getScore(heroGame.id)}/4`
                        : getScore(heroGame.id).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">3D Fleet</div>
                    <div className="font-display text-lg font-bold text-blue-400">
                      {progress.unlockedCars.length}/{CAR_STYLES.length} Cars
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">3D Runners</div>
                    <div className="font-display text-lg font-bold text-sky-300">
                      {progress.unlockedSkins.length}/{CHARACTER_SKINS.length}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => onSelectGame(heroGame.id)}
                  className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-500 px-6 py-3 font-display text-sm font-bold text-white cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-white" />
                  Launch {heroGame.title}
                </button>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-black/50 p-1 rounded-lg border border-white/10">
                  {HERO_IDS.map((id, idx) => {
                    const entry = GAME_CATALOG.find((g) => g.id === id)!;
                    const active = heroId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setHeroId(id)}
                        className={`px-2 py-1.5 rounded-md text-[11px] font-bold truncate cursor-pointer ${
                          active
                            ? 'bg-white text-black'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        0{idx + 1}. {entry.title.split(' ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* All-3D Offline Game Library */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="font-display text-xl font-bold text-white">
                All-3D Offline Suite ({filtered.length})
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Every experience runs real-time WebGL 3D with offline asset & score caching
              </p>
            </div>
            <OfflineStatusNotice />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((game) => {
              const best = getScore(game.id);
              const Icon = game.icon;
              return (
                <article
                  key={game.id}
                  className="group flex flex-col justify-between rounded-xl bg-[#0b1120] border border-white/12 hover:border-blue-400/60 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    <div
                      onClick={() => onSelectGame(game.id)}
                      className="relative aspect-[16/9] w-full bg-[#050811] overflow-hidden cursor-pointer border-b border-white/10"
                    >
                      <SceneCardSchematic id={game.id} />
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-md bg-[#060912]/90 border border-white/15 px-2.5 py-1 text-[11px] font-bold text-white">
                        <Icon className="w-3.5 h-3.5 text-blue-400" />
                        <span>{game.genre}</span>
                      </div>
                    </div>

                    <div className="p-4 pb-2">
                      <div className="text-[11px] font-semibold text-blue-400">
                        {game.techLabel}
                      </div>
                      <h3 className="mt-1 font-display text-lg font-bold text-white">
                        {game.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
                        {game.description}
                      </p>
                    </div>
                  </div>

                  <div className="px-4 py-3 mt-2 border-t border-white/10 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-300 tabular-nums">
                      <Trophy className="w-3.5 h-3.5 text-blue-400" />
                      <span>
                        {game.id === 'detective'
                          ? `${best}/4 Cases`
                          : `Best ${best.toLocaleString()}`}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectGame(game.id)}
                      className="flex items-center gap-1.5 rounded-lg bg-white text-black hover:bg-blue-600 hover:text-white px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      Play 3D
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
