import {
  BarChart3,
  BookOpen,
  Car,
  ChevronRight,
  Coins,
  Crosshair,
  Flag,
  Maximize2,
  Minimize2,
  Play,
  Search,
  Settings,
  SlidersHorizontal,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {
  createGltfCarInstance,
  createGltfRunnerInstance,
  preloadOfflineModels,
  type GltfCarInstance,
  type GltfRunnerInstance,
} from '../game/gltfAssets';
import {getClaimableAchievementCount, getClaimableDailyCount} from '../game/missions';
import {buildCoastalParadiseStage} from '../game/scenery';
import {CAR_STYLES, CHARACTER_SKINS} from '../game/skins';
import type {CarModelId, PlayerProgress} from '../game/types';
import {buildWeaponViewModel} from '../game/weapons3d';
import {OfflineStatusNotice, PWAInstallButton} from './PWAControls';

export type GameId =
  | 'metro-sprint'
  | 'apex-nitro'
  | 'cobalt-gp'
  | 'strike-fps'
  | 'detective';

interface ArcadeHubProps {
  progress: PlayerProgress;
  onSelectGame: (id: GameId) => void;
  onSelectCar?: (carId: string) => void;
  onOpenMissions: () => void;
  onOpenArmory: () => void;
  onOpenStory: () => void;
  onOpenStats: () => void;
  onOpenSettings: () => void;
}

interface GameModeMeta {
  id: GameId;
  num: string;
  title: string;
  shortTitle: string;
  genre: string;
  subtitlePills: string;
  description: string;
  accentHex: number;
  accentCss: string;
  buttonGradient: string;
  icon: React.ComponentType<{className?: string}>;
  getStat: (p: PlayerProgress) => string;
}

const GAME_MODES: GameModeMeta[] = [
  {
    id: 'metro-sprint',
    num: '01',
    title: 'METRO SPRINT 3D',
    shortTitle: 'Metro Sprint 3D',
    genre: 'Endless Runner',
    subtitlePills: 'Endless Runner · 3D Trains · Hoverboards · Getaway Run',
    description:
      'Sprint through sunlit coastal metro rails, vault express trains, chain 360° parkour rolls, and escape in your custom ride.',
    accentHex: 0x0ea5e9,
    accentCss: '#38bdf8',
    buttonGradient: 'from-sky-400 via-blue-500 to-indigo-600',
    icon: Zap,
    getStat: (p) => `Best ${p.highScore.toLocaleString()}`,
  },
  {
    id: 'apex-nitro',
    num: '02',
    title: 'APEX NITRO 8',
    shortTitle: 'Apex Nitro 8',
    genre: 'Highway Racer',
    subtitlePills: 'Highway Racer · Barcelona · Nevada · Cobalt City',
    description:
      'Blast past 350 KM/H across sunlit palm highways and canyon straights with barrel-roll ramps and turbo takedowns.',
    accentHex: 0xf97316,
    accentCss: '#fb923c',
    buttonGradient: 'from-amber-400 via-orange-500 to-rose-500',
    icon: Car,
    getStat: (p) => `Best ${(p.gameScores['apex-nitro'] || 0).toLocaleString()}`,
  },
  {
    id: 'cobalt-gp',
    num: '03',
    title: 'COBALT GP 3D',
    shortTitle: 'Cobalt GP 3D',
    genre: 'Circuit Championship',
    subtitlePills: 'Circuit Championship · 3-Lap Oval · Live Minimap · AI Rivals',
    description:
      'Battle 3 AI drivers across a sunlit coastal championship track with turbo drift pads and live telemetry.',
    accentHex: 0x06b6d4,
    accentCss: '#22d3ee',
    buttonGradient: 'from-cyan-400 via-sky-500 to-blue-600',
    icon: Flag,
    getStat: (p) => `Best ${(p.gameScores['cobalt-gp'] || 0).toLocaleString()}`,
  },
  {
    id: 'strike-fps',
    num: '04',
    title: 'STRIKE PROTOCOL',
    shortTitle: 'Strike Protocol',
    genre: 'Tactical 3D FPS',
    subtitlePills: 'Tactical 3D FPS · 3 Custom Weapons · ADS Aiming',
    description:
      'Clear coastal compound sectors with crisp iron-sight ADS, upgradeable rifles, and relentless target waves.',
    accentHex: 0x10b981,
    accentCss: '#34d399',
    buttonGradient: 'from-emerald-400 via-teal-500 to-cyan-600',
    icon: Crosshair,
    getStat: (p) => `Best ${(p.gameScores['strike-fps'] || 0).toLocaleString()}`,
  },
  {
    id: 'detective',
    num: '05',
    title: 'CASEFILE ZERO 3D',
    shortTitle: 'Casefile Zero 3D',
    genre: 'Forensic Mystery',
    subtitlePills: 'Forensic Mystery · 3D Crime Scenes · 4 Investigations',
    description:
      'Inspect interactive 3D dioramas, scan hidden forensic evidence, interrogate suspects, and issue the arrest warrant.',
    accentHex: 0x8b5cf6,
    accentCss: '#a78bfa',
    buttonGradient: 'from-violet-400 via-indigo-500 to-blue-600',
    icon: Search,
    getStat: (p) => `${p.solvedCases.length}/4 Solved`,
  },
];

// Curated showcase quick-switch vehicle classes (Formula, GT, Buggy, Rally, Keke, Turbo Keke)
const SHOWCASE_CLASSES: Array<{label: string; carId: string; modelId: CarModelId}> = [
  {label: 'Formula', carId: 'formula-gp', modelId: 'formula'},
  {label: 'GT Supercar', carId: 'crimson-gt', modelId: 'ferrari'},
  {label: 'Beach Buggy', carId: 'coastal-buggy', modelId: 'buggy'},
  {label: 'Rally Coupe', carId: 'rally-coupe', modelId: 'rally'},
  {label: 'Keke', carId: 'keke-classic', modelId: 'keke'},
  {label: 'Turbo Keke', carId: 'keke-turbo', modelId: 'keke-turbo'},
];

export function ArcadeHub({
  progress,
  onSelectGame,
  onSelectCar,
  onOpenMissions,
  onOpenArmory,
  onOpenStory,
  onOpenStats,
  onOpenSettings,
}: ArcadeHubProps) {
  // Default active mode is Cobalt GP 3D as requested
  const [heroId, setHeroId] = useState<GameId>('cobalt-gp');
  const [showcaseCarId, setShowcaseCarId] = useState<string>(() => {
    const valid = CAR_STYLES.some((c) => c.id === progress.selectedCarId);
    return valid ? progress.selectedCarId : 'formula-gp';
  });
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement),
  );

  const stageRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({x: 0, y: 0});
  const heroIdRef = useRef<GameId>(heroId);
  heroIdRef.current = heroId;

  const activeMeta = useMemo(
    () => GAME_MODES.find((g) => g.id === heroId) || GAME_MODES[2],
    [heroId],
  );

  const claimableMissions = getClaimableDailyCount(progress);
  const claimableAchievements = getClaimableAchievementCount(progress);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial inside sandboxed iframes
    }
  };

  // Golden-hour sunlit Coastal Paradise 3D Showcase
  useEffect(() => {
    const container = stageRef.current;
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

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdbeafe);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      360,
    );
    camera.position.set(4.8, 2.25, 6.4);
    camera.lookAt(-0.4, 0.72, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const coastal = buildCoastalParadiseStage(scene, track, activeMeta.accentHex);

    // Golden-hour coastal lighting rig: warm key sun + azure sky/warm sand bounce + subtle rim
    const hemi = new THREE.HemisphereLight(0x9bd6ff, 0xe8c48d, 1.25);
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff1d0, 2.55);
    sunLight.position.set(16, 15, 11);
    sunLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 48;
      sunLight.shadow.camera.left = -12;
      sunLight.shadow.camera.right = 12;
      sunLight.shadow.camera.top = 12;
      sunLight.shadow.camera.bottom = -12;
      sunLight.shadow.bias = -0.0005;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.9);
    rimLight.position.set(-10, 6, -9);
    scene.add(rimLight);

    const heroGroup = new THREE.Group();
    // Offset slightly right on desktop so left frosted Active Mode card floats cleanly over open sky/ocean
    const getTargetOffsetX = () => (container.clientWidth >= 1024 ? 1.35 : 0);
    heroGroup.position.set(getTargetOffsetX(), 0.02, 0);
    scene.add(heroGroup);

    let disposed = false;
    let carInst: GltfCarInstance | null = null;
    let runnerInst: GltfRunnerInstance | null = null;
    let extraGroup: THREE.Group | null = null;

    if (heroId === 'metro-sprint') {
      const skin =
        CHARACTER_SKINS.find((s) => s.id === progress.selectedSkinId) || CHARACTER_SKINS[0];
      createGltfRunnerInstance(skin)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          runnerInst = inst;
          inst.root.scale.setScalar(1.08);
          heroGroup.add(inst.root);
        })
        .catch(() => {});
    } else if (heroId === 'strike-fps') {
      const rig = buildWeaponViewModel(progress.selectedWeaponId, track, false);
      const wScale = progress.selectedWeaponId === 'lr50-rail' ? 2.15 : progress.selectedWeaponId === 'vx9-smg' ? 2.55 : 2.3;
      rig.root.scale.setScalar(wScale);
      rig.root.position.y = 1.18;
      rig.root.rotation.y = Math.PI * 0.42;
      extraGroup = rig.root;
      heroGroup.add(rig.root);
    } else if (heroId === 'detective') {
      const g = new THREE.Group();
      const base = new THREE.Mesh(
        track(new THREE.CylinderGeometry(1.1, 1.3, 0.35, 32)),
        track(new THREE.MeshStandardMaterial({color: 0x1e293b, roughness: 0.35, metalness: 0.6})),
      );
      base.position.y = 0.18;
      base.castShadow = true;
      g.add(base);

      const core = new THREE.Mesh(
        track(new THREE.OctahedronGeometry(0.68, 0)),
        track(
          new THREE.MeshPhysicalMaterial({
            color: 0xa78bfa,
            emissive: 0x6d28d9,
            emissiveIntensity: 0.55,
            roughness: 0.08,
            metalness: 0.25,
            clearcoat: 1.0,
          }),
        ),
      );
      core.position.y = 1.28;
      core.castShadow = true;
      core.name = 'evidenceCore';
      g.add(core);

      const ring = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.05, 0.04, 12, 40)),
        track(new THREE.MeshStandardMaterial({color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.6})),
      );
      ring.position.y = 1.28;
      ring.rotation.x = Math.PI * 0.36;
      ring.name = 'scanRing';
      g.add(ring);

      extraGroup = g;
      heroGroup.add(g);
    } else {
      // Racing modes (Cobalt GP 3D & Apex Nitro 8) — showcase ONE sleek realistic vehicle
      const preferredId =
        heroId === 'cobalt-gp'
          ? showcaseCarId
          : showcaseCarId || progress.selectedCarId || 'crimson-gt';
      const carStyle = CAR_STYLES.find((c) => c.id === preferredId) || CAR_STYLES[0];
      createGltfCarInstance(carStyle)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          carInst = inst;
          // Turn off giant cartoon exhaust cones in the showcase for a clean automotive look
          inst.nitroFlames.visible = false;
          // Slightly scale formula / keke nicely for hero framing
          const scale =
            carStyle.modelId === 'keke' || carStyle.modelId === 'keke-turbo'
              ? 1.08
              : carStyle.modelId === 'formula'
                ? 1.06
                : 1.02;
          inst.root.scale.setScalar(scale);
          heroGroup.add(inst.root);
        })
        .catch(() => {});
    }

    const handleResize = () => {
      if (!container) return;
      camera.aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
      heroGroup.position.x = getTargetOffsetX();
    };
    window.addEventListener('resize', handleResize);

    const handlePointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      pointerRef.current = {x: nx, y: ny};
    };
    window.addEventListener('pointermove', handlePointerMove, {passive: true});

    let rafId = 0;
    let last = performance.now();
    const start = last;
    const lookTarget = new THREE.Vector3();

    const loop = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      const elapsed = (now - start) / 1000;
      last = now;

      coastal.update(elapsed, dt);

      // Slow smooth cinematic orbit + mouse parallax around hero object
      const baseAngle = 0.58 + Math.sin(elapsed * 0.28) * 0.34;
      const camAngle = baseAngle + pointerRef.current.x * 0.22;
      const offsetX = getTargetOffsetX();
      const activeCarObj =
        CAR_STYLES.find((c) => c.id === (showcaseCarId || progress.selectedCarId)) || CAR_STYLES[0];
      const isTankHero =
        (heroId === 'cobalt-gp' || heroId === 'apex-nitro') && activeCarObj.modelId === 'tank';
      const isKekeHero =
        (heroId === 'cobalt-gp' || heroId === 'apex-nitro') &&
        (activeCarObj.modelId === 'keke' || activeCarObj.modelId === 'keke-turbo');
      const dist =
        heroId === 'metro-sprint'
          ? 4.6
          : heroId === 'strike-fps'
            ? 4.35
            : isTankHero
              ? 8.0
              : isKekeHero
                ? 6.6
                : 6.2;
      const targetCamX = offsetX + Math.sin(camAngle) * dist;
      const targetCamZ = Math.cos(camAngle) * dist;
      const targetCamY =
        (heroId === 'metro-sprint'
          ? 1.75
          : heroId === 'strike-fps'
            ? 1.5
            : isTankHero
              ? 2.55
              : isKekeHero
                ? 2.15
                : 1.98) -
        pointerRef.current.y * 0.28;

      camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 3.2);
      camera.position.y += (targetCamY - camera.position.y) * Math.min(1, dt * 3.2);
      camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 3.2);

      // Aim slightly left of the hero car so the car rests nicely on the right two-thirds
      lookTarget.set(
        offsetX * 0.28,
        heroId === 'strike-fps' ? 1.15 : isTankHero ? 0.95 : isKekeHero ? 1.05 : 0.78,
        0,
      );
      camera.lookAt(lookTarget);

      if (runnerInst) {
        runnerInst.updatePose('run', dt, elapsed, 0, 0);
        heroGroup.rotation.y = Math.sin(elapsed * 0.45) * 0.35 + 0.45;
      } else if (carInst) {
        // Subtle heroic 3/4 stance with very gentle breathing yaw
        heroGroup.rotation.y = -0.58 + Math.sin(elapsed * 0.22) * 0.08;
      } else if (extraGroup) {
        heroGroup.rotation.y = elapsed * 0.42;
        const core = extraGroup.getObjectByName('evidenceCore');
        const scan = extraGroup.getObjectByName('scanRing');
        if (core) {
          core.position.y = 1.28 + Math.sin(elapsed * 2.2) * 0.09;
          core.rotation.y = elapsed * 0.9;
        }
        if (scan) scan.rotation.z = elapsed * 1.1;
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
            if (st === gl.UNSIGNALED) rafId = window.setTimeout(poll, 5);
            else {
              if (sync) gl.deleteSync(sync);
              rafId = window.setTimeout(loop, 80);
            }
          };
          rafId = window.setTimeout(poll, 5);
        } else {
          rafId = window.setTimeout(loop, 80);
        }
      } else {
        rafId = requestAnimationFrame(loop);
      }
    };

    if (isSoftwareGl) rafId = window.setTimeout(loop, 0);
    else rafId = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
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
  }, [heroId, showcaseCarId, activeMeta.accentHex, progress.selectedSkinId, progress.selectedWeaponId, progress.selectedCarId]);

  const isRacingHero = heroId === 'cobalt-gp' || heroId === 'apex-nitro';
  const ActiveIcon = activeMeta.icon;

  const handleQuickCarSwitch = (carId: string) => {
    setShowcaseCarId(carId);
    if (progress.unlockedCars.includes(carId) && onSelectCar) {
      onSelectCar(carId);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-sky-200 font-sans text-white">
      {/* Full-Viewport Live 3D Sunlit Coastal Paradise Canvas */}
      <div ref={stageRef} className="absolute inset-0 w-full h-full" />

      {/* Subtle directional vignette for guaranteed glass readability without darkening the sunny sky */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/38 via-slate-950/10 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-slate-950/55 via-slate-950/20 to-transparent" />

      {/* Floating Minimal Top Navigation Bar */}
      <header className="absolute top-0 inset-x-0 z-20 px-4 sm:px-7 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2.5 rounded-full bg-slate-950/35 backdrop-blur-md border border-white/25 px-4 py-2 shadow-lg shadow-slate-950/15">
            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-tr from-sky-400 to-cyan-200 shadow-[0_0_10px_rgba(56,189,248,0.85)]" />
            <span className="text-sm sm:text-base font-extrabold tracking-tight text-white whitespace-nowrap">
              COBALT ZERO <span className="text-sky-300 font-semibold">3D</span>
            </span>
          </div>
          <OfflineStatusNotice />
        </div>

        <nav className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
          {/* Coins Pill */}
          <div className="flex items-center gap-1.5 rounded-full bg-slate-950/40 backdrop-blur-md border border-white/25 px-3.5 py-1.5 text-xs sm:text-sm font-bold text-white shadow-lg shadow-slate-950/15 tabular-nums whitespace-nowrap shrink-0">
            <Coins className="w-4 h-4 text-amber-300" />
            <span>{progress.coins.toLocaleString()}</span>
          </div>

          <PWAInstallButton />

          {/* Daily Missions Button */}
          <button
            type="button"
            onClick={onOpenMissions}
            className="relative flex items-center gap-1.5 rounded-full bg-slate-950/40 hover:bg-slate-900/65 backdrop-blur-md border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap shrink-0 shadow-lg shadow-slate-950/15"
          >
            <Target className="w-3.5 h-3.5 text-sky-300" />
            <span className="hidden sm:inline">Missions</span>
            {claimableMissions > 0 && (
              <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold tabular-nums">
                {claimableMissions}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenArmory}
            className="flex items-center gap-1.5 rounded-full bg-slate-950/40 hover:bg-slate-900/65 backdrop-blur-md border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap shrink-0 shadow-lg shadow-slate-950/15"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">Armory</span>
          </button>

          <button
            type="button"
            onClick={onOpenStory}
            className="flex items-center gap-1.5 rounded-full bg-slate-950/40 hover:bg-slate-900/65 backdrop-blur-md border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap shrink-0 shadow-lg shadow-slate-950/15"
          >
            <BookOpen className="w-3.5 h-3.5 text-indigo-300" />
            <span className="hidden md:inline">Story</span>
          </button>

          <button
            type="button"
            onClick={onOpenStats}
            className="relative flex items-center gap-1.5 rounded-full bg-slate-950/40 hover:bg-slate-900/65 backdrop-blur-md border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white transition cursor-pointer whitespace-nowrap shrink-0 shadow-lg shadow-slate-950/15"
          >
            <BarChart3 className="w-3.5 h-3.5 text-emerald-300" />
            <span className="hidden md:inline">Stats</span>
            {claimableAchievements > 0 && (
              <span className="ml-0.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-400 text-slate-950 text-[10px] font-extrabold tabular-nums">
                {claimableAchievements}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label="Toggle fullscreen"
            className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-950/40 hover:bg-slate-900/65 backdrop-blur-md border border-white/25 text-white transition cursor-pointer shrink-0 shadow-lg shadow-slate-950/15"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className="flex items-center justify-center w-8 h-8 rounded-full bg-slate-950/40 hover:bg-slate-900/65 backdrop-blur-md border border-white/25 text-white transition cursor-pointer shrink-0 shadow-lg shadow-slate-950/15"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </nav>
      </header>

      {/* Active Mode Floating Frosted Glass Card (Left side, clean & ZERO truncation) */}
      <section className="absolute left-4 sm:left-7 top-1/2 -translate-y-[58%] z-20 w-[calc(100%-2rem)] sm:w-auto sm:max-w-[460px] pointer-events-auto">
        <div className="rounded-3xl bg-slate-950/42 backdrop-blur-md border border-white/25 p-5 sm:p-7 shadow-[0_20px_60px_rgba(2,6,23,0.32)]">
          {/* Subtitle Pill — full text, never truncated */}
          <div className="inline-flex items-center gap-2 rounded-full bg-white/15 border border-white/20 px-3.5 py-1 text-[11px] font-medium text-sky-100 leading-tight mb-3.5">
            <ActiveIcon className="w-3.5 h-3.5 shrink-0 text-cyan-200" />
            <span className="whitespace-normal">{activeMeta.subtitlePills}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.04]">
            {activeMeta.title}
          </h1>

          <p className="mt-3 text-sm sm:text-[15px] text-slate-100/90 leading-relaxed max-w-md">
            {activeMeta.description}
          </p>

          {/* Clean Inline Stats */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs sm:text-sm font-medium text-white/95 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Trophy className="w-4 h-4 text-amber-300" />
              {activeMeta.getStat(progress)}
            </span>
            <span className="text-white/35">|</span>
            <span>
              {progress.unlockedCars.length}/{CAR_STYLES.length} Cars ·{' '}
              {progress.unlockedSkins.length}/{CHARACTER_SKINS.length} Skins
            </span>
          </div>

          {/* Primary Play CTA + Secondary Quick Access */}
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectGame(activeMeta.id)}
              className={`group flex-1 sm:flex-none inline-flex items-center justify-center gap-2.5 rounded-full bg-gradient-to-r ${activeMeta.buttonGradient} px-8 py-3.5 text-sm sm:text-base font-bold tracking-wide text-white shadow-[0_10px_30px_rgba(14,165,233,0.4)] hover:scale-[1.03] active:scale-[0.97] transition cursor-pointer`}
            >
              <Play className="w-4 h-4 fill-current transition-transform group-hover:translate-x-0.5" />
              PLAY
            </button>

            <button
              type="button"
              onClick={onOpenArmory}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-4 py-3.5 text-xs sm:text-sm font-semibold text-white transition cursor-pointer"
            >
              Garage
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* Subtle Floating Vehicle Class Switcher when inspecting racing modes */}
      {isRacingHero && (
        <div className="hidden lg:flex absolute right-7 bottom-[126px] z-20 items-center gap-1.5 rounded-full bg-slate-950/38 backdrop-blur-md border border-white/20 p-1.5 shadow-lg shadow-slate-950/20">
          {SHOWCASE_CLASSES.map((cls) => {
            const active = showcaseCarId === cls.carId;
            return (
              <button
                key={cls.carId}
                type="button"
                onClick={() => handleQuickCarSwitch(cls.carId)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white text-slate-950 shadow-sm'
                    : 'text-white/85 hover:text-white hover:bg-white/15'
                }`}
              >
                {cls.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Bottom Sleek Floating 5-Mode Carousel */}
      <footer className="absolute bottom-4 inset-x-4 sm:inset-x-7 z-20">
        <div className="flex lg:grid lg:grid-cols-5 gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar pb-1">
          {GAME_MODES.map((mode) => {
            const Icon = mode.icon;
            const active = mode.id === heroId;
            return (
              <div
                key={mode.id}
                role="button"
                tabIndex={0}
                onClick={() => setHeroId(mode.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') setHeroId(mode.id);
                }}
                className={`group shrink-0 w-[220px] lg:w-auto rounded-2xl p-3.5 backdrop-blur-md border transition-all duration-200 cursor-pointer flex flex-col justify-between gap-2 ${
                  active
                    ? 'bg-slate-950/65 border-white/45 shadow-[0_12px_36px_rgba(2,6,23,0.42)] -translate-y-0.5'
                    : 'bg-slate-950/38 border-white/18 hover:bg-slate-950/55 hover:border-white/35'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[11px] font-bold tabular-nums"
                        style={{color: mode.accentCss}}
                      >
                        {mode.num}
                      </span>
                      <span className="text-xs sm:text-sm font-bold text-white truncate">
                        {mode.shortTitle}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5 truncate">
                      {mode.genre}
                    </div>
                  </div>
                  <div
                    className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition ${
                      active ? 'bg-white/20' : 'bg-white/10 group-hover:bg-white/15'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-white" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] font-medium text-slate-200 tabular-nums truncate">
                    {mode.getStat(progress)}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setHeroId(mode.id);
                      onSelectGame(mode.id);
                    }}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer shrink-0 ${
                      active
                        ? `bg-gradient-to-r ${mode.buttonGradient} text-white shadow-sm`
                        : 'bg-white/15 hover:bg-white/25 text-white'
                    }`}
                  >
                    PLAY
                  </button>
                </div>

                {/* Subtle active indicator line */}
                {active && (
                  <div
                    className="h-0.5 w-full rounded-full mt-0.5"
                    style={{backgroundColor: mode.accentCss}}
                  />
                )}
              </div>
            );
          })}
        </div>
      </footer>
    </div>
  );
}
