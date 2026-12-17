import {
  Award,
  BookOpen,
  Car,
  Coins,
  Crosshair,
  Flag,
  Maximize2,
  Minimize2,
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
import {buildShowroomStage} from '../game/scenery';
import {CAR_STYLES, CHARACTER_SKINS} from '../game/skins';
import type {PlayerProgress} from '../game/types';
import {OfflineStatusNotice, PWAInstallButton} from './PWAControls';

export type GameId =
  | 'metro-sprint'
  | 'apex-nitro'
  | 'cobalt-gp'
  | 'strike-fps'
  | 'detective';

export interface GameCatalogEntry {
  id: GameId;
  title: string;
  genre: string;
  category: 'racing-runner' | 'fps-mystery';
  techLabel: string;
  description: string;
  accentStyle: 'blue' | 'white' | 'dark';
  icon: typeof Play;
}

interface GameThemePalette {
  ringHex: number;
  shadowHex: string;
  tagClass: string;
  headerClass: string;
  ctaClass: string;
  playClass: string;
  hoverBorder: string;
}

const GAME_THEMES: Record<GameId, GameThemePalette> = {
  'metro-sprint': {
    ringHex: 0x06b6d4,
    shadowHex: '#06b6d4',
    tagClass: 'text-cyan-400',
    headerClass: 'bg-cyan-400 text-black',
    ctaClass:
      'bg-yellow-400 hover:bg-yellow-300 text-black border-white shadow-[4px_4px_0px_0px_#06b6d4]',
    playClass: 'bg-cyan-400 text-black border-black hover:bg-cyan-300',
    hoverBorder: 'hover:border-cyan-400',
  },
  'apex-nitro': {
    ringHex: 0xf97316,
    shadowHex: '#f97316',
    tagClass: 'text-orange-400',
    headerClass: 'bg-red-500 text-white',
    ctaClass:
      'bg-orange-500 hover:bg-orange-400 text-black border-white shadow-[4px_4px_0px_0px_#ef4444]',
    playClass: 'bg-orange-500 text-black border-black hover:bg-orange-400',
    hoverBorder: 'hover:border-orange-400',
  },
  'cobalt-gp': {
    ringHex: 0x10b981,
    shadowHex: '#10b981',
    tagClass: 'text-emerald-400',
    headerClass: 'bg-emerald-500 text-black',
    ctaClass:
      'bg-emerald-400 hover:bg-emerald-300 text-black border-white shadow-[4px_4px_0px_0px_#facc15]',
    playClass: 'bg-emerald-400 text-black border-black hover:bg-emerald-300',
    hoverBorder: 'hover:border-emerald-400',
  },
  'strike-fps': {
    ringHex: 0xf59e0b,
    shadowHex: '#f59e0b',
    tagClass: 'text-amber-400',
    headerClass: 'bg-amber-400 text-black',
    ctaClass:
      'bg-amber-400 hover:bg-amber-300 text-black border-white shadow-[4px_4px_0px_0px_#ef4444]',
    playClass: 'bg-amber-400 text-black border-black hover:bg-amber-300',
    hoverBorder: 'hover:border-amber-400',
  },
  detective: {
    ringHex: 0xa855f7,
    shadowHex: '#a855f7',
    tagClass: 'text-violet-400',
    headerClass: 'bg-violet-500 text-white',
    ctaClass:
      'bg-violet-500 hover:bg-violet-400 text-white border-white shadow-[4px_4px_0px_0px_#ec4899]',
    playClass: 'bg-violet-500 text-white border-white hover:bg-violet-400',
    hoverBorder: 'hover:border-violet-400',
  },
};

export const GAME_CATALOG: GameCatalogEntry[] = [
  {
    id: 'metro-sprint',
    title: 'Metro Sprint 3D',
    genre: 'ENDLESS RUNNER',
    category: 'racing-runner',
    techLabel: '3D Trains · Hoverboards · Getaway Coupe',
    description:
      'Sprint through sunlit coastal metro rails, vault trains, pull 360 parkour rolls, and hijack a Getaway Coupe.',
    accentStyle: 'blue',
    icon: Zap,
  },
  {
    id: 'apex-nitro',
    title: 'Apex Nitro 8',
    genre: 'HIGHWAY RACER',
    category: 'racing-runner',
    techLabel: 'Barcelona · Nevada · Cobalt City',
    description:
      'Hit 350+ KM/H across coastal palm highways and desert canyons with aerial barrel-roll ramps and Nitro takedowns.',
    accentStyle: 'white',
    icon: Car,
  },
  {
    id: 'cobalt-gp',
    title: 'Cobalt GP 3D',
    genre: 'CIRCUIT CHAMPIONSHIP',
    category: 'racing-runner',
    techLabel: '3-Lap Oval · Live Minimap · AI Rivals',
    description:
      'Battle 3 AI drivers across a 3-lap sunlit championship oval featuring turbo drift pads and live circuit telemetry.',
    accentStyle: 'blue',
    icon: Flag,
  },
  {
    id: 'strike-fps',
    title: 'Strike Protocol',
    genre: 'TACTICAL 3D FPS',
    category: 'fps-mystery',
    techLabel: 'Outpost Base · Gunsmith · Radar Minimap',
    description:
      'Offline COD-style first-person combat in a sunlit compound with gloved weapon viewmodels, reflex optics, and wave defense.',
    accentStyle: 'dark',
    icon: Crosshair,
  },
  {
    id: 'detective',
    title: 'Casefile Zero 3D',
    genre: 'FORENSIC MYSTERY',
    category: 'fps-mystery',
    techLabel: '4 Interactive 3D Crime Scenes',
    description:
      'Inspect live 3D crime scenes, scan physical evidence beacons, confront suspect alibis, and issue arrest warrants.',
    accentStyle: 'white',
    icon: Search,
  },
];

function LiveShowroomStage({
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

    const isSoftwareGl = (() => {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xbae6fd);

    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      240,
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    // Bright Coastal Glass Showroom Stage with game-specific accent ring
    const heroTheme = GAME_THEMES[heroId];
    buildShowroomStage(scene, track, heroTheme.ringHex);

    scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x94a3b8, 1.25));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.35);
    keyLight.position.set(8, 12, 10);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(heroTheme.ringHex, 1.15);
    rimLight.position.set(-8, 6, -6);
    scene.add(rimLight);

    const stageGroup = new THREE.Group();
    stageGroup.position.y = 0.1;
    scene.add(stageGroup);

    let disposed = false;
    let runnerInst: GltfRunnerInstance | null = null;
    let carInst: GltfCarInstance | null = null;

    if (heroId === 'apex-nitro' || heroId === 'cobalt-gp') {
      const carStyle =
        heroId === 'cobalt-gp'
          ? CAR_STYLES[5] || CAR_STYLES[0]
          : CAR_STYLES.find((c) => c.id === progress.selectedCarId) || CAR_STYLES[0];
      camera.position.set(1.6, 1.75, 5.4);
      camera.lookAt(-0.4, 0.72, 0);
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
      // Live Armed Soldier Operator on Showroom Turntable
      camera.position.set(0.7, 1.62, 4.1);
      camera.lookAt(-0.3, 1.0, 0);
      const soldierSkin =
        CHARACTER_SKINS.find((s) => s.id === 'vex-brawler') || CHARACTER_SKINS[1];
      createGltfRunnerInstance(soldierSkin)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          runnerInst = inst;
          stageGroup.add(inst.root);
        })
        .catch(() => {});
    } else if (heroId === 'detective') {
      camera.position.set(0.6, 1.72, 4.4);
      camera.lookAt(-0.3, 1.05, 0);
      const core = new THREE.Mesh(
        track(new THREE.OctahedronGeometry(0.68, 0)),
        track(
          new THREE.MeshStandardMaterial({
            color: 0xc084fc,
            emissive: 0x8b5cf6,
            emissiveIntensity: 0.75,
            metalness: 0.45,
            roughness: 0.14,
          }),
        ),
      );
      core.position.y = 1.15;
      stageGroup.add(core);
      const halo = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.02, 0.045, 12, 36)),
        track(new THREE.MeshStandardMaterial({color: 0xfacc15, metalness: 0.7, roughness: 0.2})),
      );
      halo.position.y = 1.15;
      halo.rotation.x = Math.PI / 3;
      stageGroup.add(halo);
      const halo2 = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.22, 0.03, 12, 36)),
        track(new THREE.MeshBasicMaterial({color: 0xec4899})),
      );
      halo2.position.y = 1.15;
      halo2.rotation.y = Math.PI / 4;
      stageGroup.add(halo2);
    } else {
      const skin =
        CHARACTER_SKINS.find((s) => s.id === progress.selectedSkinId) || CHARACTER_SKINS[0];
      camera.position.set(0.7, 1.62, 4.1);
      camera.lookAt(-0.3, 0.98, 0);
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

    let frameId = 0;
    let last = performance.now();
    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      stageGroup.rotation.y += dt * 0.45;
      if (runnerInst) {
        runnerInst.updatePose(heroId === 'strike-fps' ? 'idle' : 'run', dt, now / 1000, 0, 0);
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
              frameId = window.setTimeout(loop, 80);
            }
          };
          frameId = window.setTimeout(poll, 5);
        } else {
          frameId = window.setTimeout(loop, 80);
        }
      } else {
        frameId = requestAnimationFrame(loop);
      }
    };

    if (isSoftwareGl) frameId = window.setTimeout(loop, 0);
    else frameId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      runnerInst?.dispose();
      carInst?.dispose();
      disposables.forEach((d) => d.dispose());
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [heroId, progress.selectedCarId, progress.selectedSkinId]);

  return <div ref={mountRef} className="w-full h-full bg-[#bae6fd]" />;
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
  const [heroId, setHeroId] = useState<GameId>('apex-nitro');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const heroGame = GAME_CATALOG.find((g) => g.id === heroId) || GAME_CATALOG[0];

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleLandscapeFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        const orient = (screen as unknown as {orientation?: {lock?: (m: string) => Promise<void>}})
          .orientation;
        await orient?.lock?.('landscape').catch(() => {});
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignored safely in sandboxed iframe environments
    }
  };

  const getScore = (id: GameId) => {
    if (id === 'metro-sprint') return progress.highScore;
    if (id === 'detective') return progress.solvedCases.length;
    return progress.gameScores[id] || 0;
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#bae6fd] text-white flex flex-col justify-between">
      {/* Full-Viewport Live 3D Coastal Glass Showroom */}
      <div className="absolute inset-0 z-0">
        <LiveShowroomStage heroId={heroId} progress={progress} />
      </div>

      {/* Top Navigation Bar — Vibrant Multi-Color Neo-Brutalist */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-2 bg-[#111827] border-b-2 border-white px-3 sm:px-6 py-2 [@media(max-height:500px)]:py-1.5">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5 font-display text-base sm:text-xl font-bold uppercase tracking-tight text-white whitespace-nowrap">
            <span>COBALT ZERO</span>
            <span className="bg-amber-400 text-black border-2 border-black px-1.5 py-0.5 text-xs sm:text-sm leading-none">
              3D
            </span>
          </div>
          <div className="hidden lg:block">
            <OfflineStatusNotice />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="flex items-center gap-1.5 bg-[#1f1606] border-2 border-amber-400 px-2.5 py-1 text-xs font-extrabold text-amber-300 tabular-nums">
            <Coins className="w-3.5 h-3.5 text-yellow-400" />
            <span>{progress.coins.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onOpenArmory}
            className="flex items-center gap-1.5 bg-amber-400 text-black hover:bg-amber-300 border-2 border-black shadow-[3px_3px_0px_0px_#f97316] px-2.5 sm:px-3 py-1 text-xs font-extrabold uppercase active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-black" />
            Armory
          </button>

          <button
            type="button"
            onClick={onOpenStory}
            className="flex items-center gap-1 bg-violet-600 hover:bg-violet-500 border-2 border-white shadow-[2px_2px_0px_0px_#ec4899] px-2 sm:px-2.5 py-1 text-xs font-extrabold uppercase text-white cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden sm:inline">Story</span>
          </button>

          <button
            type="button"
            onClick={onOpenStats}
            className="flex items-center gap-1 bg-emerald-400 hover:bg-emerald-300 border-2 border-black shadow-[2px_2px_0px_0px_#facc15] px-2 sm:px-2.5 py-1 text-xs font-extrabold uppercase text-black cursor-pointer whitespace-nowrap"
          >
            <Award className="w-3.5 h-3.5 text-black" />
            <span className="hidden sm:inline">Stats</span>
          </button>

          <button
            type="button"
            onClick={toggleLandscapeFullscreen}
            title="Toggle Fullscreen / Landscape"
            aria-label="Toggle Fullscreen Landscape"
            className="flex items-center gap-1 bg-cyan-400 hover:bg-cyan-300 border-2 border-black shadow-[2px_2px_0px_0px_#ffffff] px-2 py-1 text-xs font-extrabold uppercase text-black cursor-pointer whitespace-nowrap"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-black" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-black" />
            )}
            <span className="hidden md:inline">{isFullscreen ? 'Exit' : 'Full'}</span>
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="flex items-center gap-1 bg-rose-500 hover:bg-rose-400 border-2 border-white shadow-[2px_2px_0px_0px_#fbbf24] px-2 sm:px-2.5 py-1 text-xs font-extrabold uppercase text-white cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5 text-white" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* Center Selected Mode Neo-Brutalist Card (compact in mobile landscape so 3D vehicle stays visible) */}
      <div className="pointer-events-none relative z-10 flex-1 flex items-center px-3 sm:px-8 py-2 [@media(max-height:500px)]:py-1">
        <div
          className="pointer-events-auto max-w-sm [@media(max-height:500px)]:max-w-xs bg-[#0f172a]/95 border-2 border-white p-3.5 sm:p-5 [@media(max-height:500px)]:p-2.5"
          style={{boxShadow: `6px 6px 0px 0px ${GAME_THEMES[heroGame.id].shadowHex}`}}
        >
          <div
            className={`text-[10px] font-extrabold uppercase tracking-wider truncate ${GAME_THEMES[heroGame.id].tagClass}`}
          >
            {heroGame.genre} · {heroGame.techLabel}
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-4xl [@media(max-height:500px)]:text-xl font-bold uppercase tracking-tight text-white leading-none">
            {heroGame.title}
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-slate-200 leading-relaxed [@media(max-height:500px)]:hidden">
            {heroGame.description}
          </p>

          <div className="mt-2.5 flex items-center gap-3 text-[11px] sm:text-xs font-extrabold tabular-nums border-t-2 border-white/20 pt-2">
            <span className="flex items-center gap-1.5 text-amber-300">
              <Trophy className="w-3.5 h-3.5 text-yellow-400" />
              {heroGame.id === 'detective'
                ? `${getScore(heroGame.id)}/4 Cases`
                : `Best ${getScore(heroGame.id).toLocaleString()}`}
            </span>
            <span className="text-white/30">·</span>
            <span className="text-emerald-300 truncate">
              {progress.unlockedCars.length}/{CAR_STYLES.length} Cars ·{' '}
              {progress.unlockedSkins.length}/{CHARACTER_SKINS.length} Skins
            </span>
          </div>

          <button
            type="button"
            onClick={() => onSelectGame(heroGame.id)}
            className={`mt-3 w-full flex items-center justify-center gap-2 border-2 py-2.5 [@media(max-height:500px)]:py-1.5 font-display text-sm sm:text-base font-bold uppercase tracking-wide active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer ${GAME_THEMES[heroGame.id].ctaClass}`}
          >
            <Play className="w-4 h-4 fill-current" />
            PLAY {heroGame.title}
          </button>
        </div>
      </div>

      {/* Bottom Neo-Brutalist Game Mode Selector Cards — Distinct Color Per Game */}
      <footer className="relative z-20 px-3 sm:px-6 pb-2.5 sm:pb-4 [@media(max-height:500px)]:pb-1.5">
        <div className="flex lg:grid lg:grid-cols-5 gap-2.5 overflow-x-auto pb-1.5">
          {GAME_CATALOG.map((game, idx) => {
            const Icon = game.icon;
            const selected = heroId === game.id;
            const best = getScore(game.id);
            const gTheme = GAME_THEMES[game.id];

            return (
              <div
                key={game.id}
                onMouseEnter={() => setHeroId(game.id)}
                onClick={() => {
                  if (selected) onSelectGame(game.id);
                  else setHeroId(game.id);
                }}
                className={`min-w-[195px] sm:min-w-[215px] lg:min-w-0 flex flex-col justify-between border-2 transition-transform cursor-pointer ${
                  selected
                    ? 'border-white bg-[#0f172a] -translate-y-0.5'
                    : `border-white/85 bg-[#1e293b]/95 shadow-[3px_3px_0px_0px_#000000] ${gTheme.hoverBorder}`
                }`}
                style={selected ? {boxShadow: `5px 5px 0px 0px ${gTheme.shadowHex}`} : undefined}
              >
                <div
                  className={`px-3 py-1.5 [@media(max-height:500px)]:py-1 flex items-center justify-between border-b-2 border-black ${gTheme.headerClass}`}
                >
                  <div className="flex items-center gap-1.5 font-display text-xs sm:text-sm font-bold uppercase tracking-wide truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{game.title}</span>
                  </div>
                  <span className="text-[10px] font-extrabold opacity-80 ml-2 shrink-0">
                    0{idx + 1}
                  </span>
                </div>

                <div className="px-3 py-2 [@media(max-height:500px)]:py-1.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className={`text-[10px] font-extrabold uppercase truncate ${gTheme.tagClass}`}>
                      {game.genre}
                    </div>
                    <div className="text-[11px] font-bold text-white tabular-nums mt-0.5">
                      {game.id === 'detective'
                        ? `${best}/4 Solved`
                        : `Best ${best.toLocaleString()}`}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectGame(game.id);
                    }}
                    className={`px-3 py-1 text-[11px] font-extrabold uppercase border-2 cursor-pointer shrink-0 ${
                      selected
                        ? gTheme.playClass
                        : 'bg-white text-black border-black hover:bg-amber-300'
                    }`}
                  >
                    PLAY
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
