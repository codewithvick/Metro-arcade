import {
  BarChart3,
  BookOpen,
  Car,
  Coins,
  Crosshair,
  Flag,
  KeyRound,
  Maximize2,
  Minimize2,
  Play,
  Search,
  Settings,
  SlidersHorizontal,
  Target,
  Zap,
} from 'lucide-react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {attachShowcaseEnvironment, buildContactShadowMesh} from '../game/environment';
import {
  createGltfCarInstance,
  createGltfRunnerInstance,
  preloadOfflineModels,
  type GltfCarInstance,
  type GltfRunnerInstance,
} from '../game/gltfAssets';
import {getClaimableAchievementCount, getClaimableDailyCount} from '../game/missions';
import {buildCoastalParadiseStage, type StageVariant} from '../game/scenery';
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
  subtitleTag: string;
  description: string;
  stageVariant: StageVariant;
  accentHex: number;
  icon: React.ComponentType<{className?: string}>;
  getStat: (p: PlayerProgress) => string;
  getBestLabel: (p: PlayerProgress) => string;
}

const GAME_MODES: GameModeMeta[] = [
  {
    id: 'metro-sprint',
    num: '01',
    title: 'METRO SPRINT 3D',
    shortTitle: 'Metro Sprint 3D',
    genre: 'Endless Runner',
    subtitleTag: 'ENDLESS RUNNER · 3D TRAINS · REVIVE KEYS · GETAWAY RUN',
    description:
      'Sprint sunlit coastal metro rails with a smooth ramp, vault express trains, use Keys to recover, and smash barriers in your getaway coupe.',
    stageVariant: 'urban',
    accentHex: 0xfacc15,
    icon: Zap,
    getStat: (p) => `Best ${p.highScore.toLocaleString()}`,
    getBestLabel: (p) => `BEST ${p.highScore.toLocaleString()}`,
  },
  {
    id: 'apex-nitro',
    num: '02',
    title: 'APEX NITRO 8',
    shortTitle: 'Apex Nitro 8',
    genre: 'Highway Racer',
    subtitleTag: 'HIGHWAY RACER · BARCELONA · NEVADA · COBALT CITY',
    description:
      'Push past 350 KM/H across sunlit palm highways and canyon straights with barrel-roll ramps and turbo takedowns.',
    stageVariant: 'highway',
    accentHex: 0xfacc15,
    icon: Car,
    getStat: (p) => `Best ${(p.gameScores['apex-nitro'] || 0).toLocaleString()}`,
    getBestLabel: (p) => `BEST ${(p.gameScores['apex-nitro'] || 0).toLocaleString()}`,
  },
  {
    id: 'cobalt-gp',
    num: '03',
    title: 'COBALT GP 3D',
    shortTitle: 'Cobalt GP 3D',
    genre: 'Circuit Championship',
    subtitleTag: 'CIRCUIT CHAMPIONSHIP · 3-LAP OVAL · AI RIVALS',
    description:
      'Battle 3 AI drivers across a sunlit coastal circuit with turbo drift pads and live telemetry.',
    stageVariant: 'circuit',
    accentHex: 0xfacc15,
    icon: Flag,
    getStat: (p) => `Best ${(p.gameScores['cobalt-gp'] || 0).toLocaleString()}`,
    getBestLabel: (p) => `BEST ${(p.gameScores['cobalt-gp'] || 0).toLocaleString()}`,
  },
  {
    id: 'strike-fps',
    num: '04',
    title: 'STRIKE PROTOCOL',
    shortTitle: 'Strike Protocol',
    genre: 'Tactical 3D FPS',
    subtitleTag: 'TACTICAL 3D FPS · 3 CUSTOM WEAPONS · ADS AIMING',
    description:
      'Clear coastal compound sectors with crisp iron-sight ADS, upgradeable rifles, and relentless target waves.',
    stageVariant: 'tactical',
    accentHex: 0xfacc15,
    icon: Crosshair,
    getStat: (p) => `Best ${(p.gameScores['strike-fps'] || 0).toLocaleString()}`,
    getBestLabel: (p) => `BEST ${(p.gameScores['strike-fps'] || 0).toLocaleString()}`,
  },
  {
    id: 'detective',
    num: '05',
    title: 'CASEFILE ZERO 3D',
    shortTitle: 'Casefile Zero 3D',
    genre: 'Forensic Mystery',
    subtitleTag: 'FORENSIC MYSTERY · 3D CRIME SCENES · 4 CASES',
    description:
      'Inspect interactive 3D dioramas, scan hidden forensic evidence, interrogate suspects, and issue the arrest warrant.',
    stageVariant: 'forensic',
    accentHex: 0xfacc15,
    icon: Search,
    getStat: (p) => `${p.solvedCases.length}/4 Solved`,
    getBestLabel: (p) => `${p.solvedCases.length}/4 SOLVED`,
  },
];

// Minimal unboxed showcase vehicle switcher tabs
const SHOWCASE_CLASSES: Array<{label: string; carId: string; modelId: CarModelId}> = [
  {label: 'Formula', carId: 'formula-gp', modelId: 'formula'},
  {label: 'Lambo GT', carId: 'lambo-gt', modelId: 'lambo'},
  {label: 'Beach Buggy', carId: 'coastal-buggy', modelId: 'buggy'},
  {label: 'Rally Coupe', carId: 'rally-coupe', modelId: 'rally'},
  {label: 'Keke', carId: 'keke-classic', modelId: 'keke'},
  {label: 'Turbo Keke', carId: 'keke-turbo', modelId: 'keke-turbo'},
];

const HERO_TEXT_SHADOW =
  '[text-shadow:0_2px_16px_rgba(0,0,0,0.72),0_1px_4px_rgba(0,0,0,0.85)]';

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
  const [heroId, setHeroId] = useState<GameId>('cobalt-gp');
  const [showcaseCarId, setShowcaseCarId] = useState<string>(() => {
    const valid = CAR_STYLES.some((c) => c.id === progress.selectedCarId);
    return valid ? progress.selectedCarId : 'lambo-gt';
  });
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [contextLost, setContextLost] = useState(false);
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

  // Sunlit Coastal / Dynamic Mode 3D Showcase with full WebGL error & mobile optimization
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    preloadOfflineModels();

    const isSoftwareGl = (() => {
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const isMobileViewport = container.clientWidth < 768;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isMobileViewport,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    setWebglUnavailable(false);
    setContextLost(false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(
      activeMeta.stageVariant === 'forensic' ? 0x0b1120 : 0xcbe9fa,
    );

    const camera = new THREE.PerspectiveCamera(
      38,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      360,
    );
    camera.position.set(4.5, 1.16, 6.2);
    camera.lookAt(0.35, 0.28, 0);

    const dprCap = isSoftwareGl ? 1 : isMobileViewport ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored, false);

    let disposed = false;
    let pageHidden = document.hidden;
    const onVisibilityChange = () => {
      pageHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    const envHandle = attachShowcaseEnvironment(renderer, scene, () => disposed);

    const disposables: Array<{dispose: () => void}> = [];
    const track = <T extends {dispose: () => void}>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const stage = buildCoastalParadiseStage(
      scene,
      track,
      activeMeta.accentHex,
      maxAnisotropy,
      activeMeta.stageVariant,
    );

    const isForensic = activeMeta.stageVariant === 'forensic';
    const hemi = new THREE.HemisphereLight(
      isForensic ? 0x64748b : 0x93d4ff,
      isForensic ? 0x0f172a : 0xc8a46e,
      isForensic ? 0.65 : 0.95,
    );
    scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(isForensic ? 0xe0f2fe : 0xfff5e0, isForensic ? 1.8 : 2.85);
    sunLight.position.set(14, 13, 10);
    sunLight.castShadow = !isSoftwareGl;
    if (!isSoftwareGl) {
      const shadowSize = isMobileViewport ? 1024 : 2048;
      sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      sunLight.shadow.camera.near = 2;
      sunLight.shadow.camera.far = 36;
      sunLight.shadow.camera.left = -5.5;
      sunLight.shadow.camera.right = 5.5;
      sunLight.shadow.camera.top = 5.5;
      sunLight.shadow.camera.bottom = -5.5;
      sunLight.shadow.bias = -0.0003;
      sunLight.shadow.normalBias = 0.02;
      sunLight.shadow.radius = 2.6;
    }
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x60b8ff, 1.0);
    rimLight.position.set(-9, 5, -8);
    scene.add(rimLight);

    const heroGroup = new THREE.Group();
    const getTargetOffsetX = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (w >= 1024) return 1.45;
      if (w >= 620 && w > h * 1.15) return 1.1;
      return 0;
    };
    heroGroup.position.set(getTargetOffsetX(), 0, 0);
    sunLight.target = heroGroup;
    scene.add(heroGroup);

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
          inst.root.scale.setScalar(1.1);
          heroGroup.add(inst.root);
          heroGroup.add(buildContactShadowMesh(track, 1.25, 1.25, 0.52));
        })
        .catch(() => {});
    } else if (heroId === 'strike-fps') {
      const rig = buildWeaponViewModel(progress.selectedWeaponId, track, false);
      const wScale =
        progress.selectedWeaponId === 'lr50-rail'
          ? 2.15
          : progress.selectedWeaponId === 'vx9-smg'
            ? 2.55
            : 2.3;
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
            color: 0xfacc15,
            emissive: 0xa16207,
            emissiveIntensity: 0.35,
            roughness: 0.12,
            metalness: 0.3,
            clearcoat: 1.0,
          }),
        ),
      );
      core.position.y = 1.28;
      core.castShadow = true;
      core.name = 'evidenceCore';
      g.add(core);

      const ring = new THREE.Mesh(
        track(new THREE.TorusGeometry(1.05, 0.035, 12, 40)),
        track(new THREE.MeshStandardMaterial({color: 0xe2e8f0, emissive: 0x94a3b8, emissiveIntensity: 0.25})),
      );
      ring.position.y = 1.28;
      ring.rotation.x = Math.PI * 0.36;
      ring.name = 'scanRing';
      g.add(ring);

      extraGroup = g;
      heroGroup.add(g);
    } else {
      const preferredId = showcaseCarId || progress.selectedCarId || 'lambo-gt';
      const carStyle = CAR_STYLES.find((c) => c.id === preferredId) || CAR_STYLES[0];
      createGltfCarInstance(carStyle)
        .then((inst) => {
          if (disposed) {
            inst.dispose();
            return;
          }
          carInst = inst;
          inst.nitroFlames.visible = false;
          const scale =
            carStyle.modelId === 'keke' || carStyle.modelId === 'keke-turbo'
              ? 1.08
              : carStyle.modelId === 'formula'
                ? 1.06
                : 1.04;
          inst.root.scale.setScalar(scale);
          heroGroup.add(inst.root);
          const shadowW =
            carStyle.modelId === 'tank'
              ? 3.8
              : carStyle.modelId === 'keke' || carStyle.modelId === 'keke-turbo'
                ? 2.2
                : 3.0;
          const shadowL =
            carStyle.modelId === 'tank'
              ? 6.4
              : carStyle.modelId === 'keke' || carStyle.modelId === 'keke-turbo'
                ? 3.9
                : 5.55;
          heroGroup.add(buildContactShadowMesh(track, shadowW, shadowL, 0.65));
        })
        .catch(() => {});
    }

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      const nextMobile = w < 768;
      if (!isSoftwareGl) {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, nextMobile ? 1.5 : 2));
      }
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

      if (!pageHidden && !contextLost) {
        stage.update(elapsed, dt);

        // Aggressive low front 3/4 automotive hero camera with smooth mouse parallax
        const baseAngle = 0.44 + Math.sin(elapsed * 0.22) * 0.16;
        const camAngle = baseAngle + pointerRef.current.x * 0.18;
        const offsetX = getTargetOffsetX();
        const activeCarObj =
          CAR_STYLES.find((c) => c.id === (showcaseCarId || progress.selectedCarId)) || CAR_STYLES[0];
        const isTankHero =
          (heroId === 'cobalt-gp' || heroId === 'apex-nitro') && activeCarObj.modelId === 'tank';
        const isKekeHero =
          (heroId === 'cobalt-gp' || heroId === 'apex-nitro') &&
          (activeCarObj.modelId === 'keke' || activeCarObj.modelId === 'keke-turbo');
        const isPortrait = container.clientWidth < 640;

        const dist =
          (heroId === 'metro-sprint'
            ? 4.6
            : heroId === 'strike-fps'
              ? 4.35
              : isTankHero
                ? 8.7
                : isKekeHero
                  ? 7.1
                  : 6.45) * (isPortrait ? 1.2 : 1.0);

        const targetCamX = offsetX + Math.sin(camAngle) * dist;
        const targetCamZ = Math.cos(camAngle) * dist;
        const targetCamY =
          (heroId === 'metro-sprint'
            ? 1.48
            : heroId === 'strike-fps'
              ? 1.38
              : isTankHero
                ? 1.66
                : isKekeHero
                  ? 1.42
                  : 1.16) -
          pointerRef.current.y * 0.14;

        camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 3.2);
        camera.position.y += (targetCamY - camera.position.y) * Math.min(1, dt * 3.2);
        camera.position.z += (targetCamZ - camera.position.z) * Math.min(1, dt * 3.2);

        const baseLookY =
          heroId === 'strike-fps'
            ? 0.92
            : heroId === 'metro-sprint'
              ? 0.56
              : isTankHero
                ? 0.44
                : isKekeHero
                  ? 0.34
                  : 0.28;
        lookTarget.set(offsetX * 0.24, baseLookY - (isPortrait ? 0.28 : 0), 0);
        camera.lookAt(lookTarget);

        if (runnerInst) {
          runnerInst.updatePose('run', dt, elapsed, 0, 0);
          heroGroup.rotation.y = Math.sin(elapsed * 0.45) * 0.32 + 0.4;
        } else if (carInst) {
          // Local car forward is -Z: Math.PI - 0.56 presents the aggressive front 3/4 nose toward lower-left
          heroGroup.rotation.y = Math.PI - 0.56 + Math.sin(elapsed * 0.18) * 0.06;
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
      }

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
      document.removeEventListener('visibilitychange', onVisibilityChange);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      runnerInst?.dispose();
      carInst?.dispose();
      disposables.forEach((d) => d.dispose());
      envHandle.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    heroId,
    showcaseCarId,
    activeMeta.accentHex,
    activeMeta.stageVariant,
    progress.selectedSkinId,
    progress.selectedWeaponId,
    progress.selectedCarId,
  ]);

  const isRacingHero = heroId === 'cobalt-gp' || heroId === 'apex-nitro';

  const handleQuickCarSwitch = (carId: string) => {
    setShowcaseCarId(carId);
    if (progress.unlockedCars.includes(carId) && onSelectCar) {
      onSelectCar(carId);
    }
  };

  return (
    <div className="relative w-full h-[100dvh] overflow-hidden bg-[#1e293b] font-sans text-white select-none">
      {/* Full-Viewport Live 3D Showcase Canvas */}
      <div ref={stageRef} className="absolute inset-0 w-full h-full" />

      {/* Graceful fallback if WebGL fails or context is lost */}
      {(webglUnavailable || contextLost) && (
        <div className="pointer-events-none absolute inset-0 bg-[#142033] flex items-center justify-center">
          <div className="text-center px-6">
            <div className="text-xs font-semibold uppercase tracking-[0.22em] text-[#FACC15]">
              {contextLost ? 'Restoring 3D View' : '3D Preview Unavailable'}
            </div>
            <p className="mt-2 text-sm text-[#A1A1AA]">
              All game modes and garage features remain ready to play.
            </p>
          </div>
        </div>
      )}

      {/* Flat Overlay Shell — Zero heavy boxes, zero gradients, zero pill clutter */}
      <div className="relative z-20 flex flex-col justify-between w-full h-full pointer-events-none">
        {/* Top Navigation Bar — Slim & Borderless */}
        <header className="pointer-events-auto shrink-0 safe-pt safe-px sm:px-8 sm:py-5 flex items-center justify-between gap-3 [@media(max-height:520px)]:py-2.5">
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <div className={`flex items-center gap-2 ${HERO_TEXT_SHADOW}`}>
              <span className="text-sm sm:text-base font-extrabold uppercase tracking-[0.14em] text-white whitespace-nowrap">
                COBALT ZERO
              </span>
              <span className="border border-white/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white leading-none">
                3D
              </span>
            </div>
            <div className="hidden md:block">
              <OfflineStatusNotice />
            </div>
          </div>

          <nav className="flex items-center gap-3.5 sm:gap-5 overflow-x-auto no-scrollbar min-w-0">
            <div
              className={`flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white tabular-nums whitespace-nowrap shrink-0 ${HERO_TEXT_SHADOW}`}
              title="Coins"
            >
              <Coins className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>{progress.coins.toLocaleString()}</span>
            </div>

            <div
              className={`flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white tabular-nums whitespace-nowrap shrink-0 ${HERO_TEXT_SHADOW}`}
              title="Revive Keys"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#FACC15]" />
              <span>{progress.keys ?? 5}</span>
            </div>

            <div className="hidden sm:flex shrink-0">
              <PWAInstallButton />
            </div>

            <button
              type="button"
              onClick={onOpenMissions}
              aria-label="Missions"
              className={`relative flex items-center gap-1.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white/90 hover:text-white border-b-2 border-transparent hover:border-[#FACC15] transition cursor-pointer whitespace-nowrap shrink-0 ${HERO_TEXT_SHADOW}`}
            >
              <Target className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Missions</span>
              {claimableMissions > 0 && (
                <span className="text-[10px] font-extrabold text-[#FACC15] tabular-nums">
                  {claimableMissions}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenArmory}
              aria-label="Armory"
              className={`flex items-center gap-1.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white/90 hover:text-white border-b-2 border-transparent hover:border-[#FACC15] transition cursor-pointer whitespace-nowrap shrink-0 ${HERO_TEXT_SHADOW}`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Armory</span>
            </button>

            <button
              type="button"
              onClick={onOpenStory}
              aria-label="Story"
              className={`flex items-center gap-1.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white/90 hover:text-white border-b-2 border-transparent hover:border-[#FACC15] transition cursor-pointer whitespace-nowrap shrink-0 ${HERO_TEXT_SHADOW}`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Story</span>
            </button>

            <button
              type="button"
              onClick={onOpenStats}
              aria-label="Stats"
              className={`relative flex items-center gap-1.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white/90 hover:text-white border-b-2 border-transparent hover:border-[#FACC15] transition cursor-pointer whitespace-nowrap shrink-0 ${HERO_TEXT_SHADOW}`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Stats</span>
              {claimableAchievements > 0 && (
                <span className="text-[10px] font-extrabold text-[#FACC15] tabular-nums">
                  {claimableAchievements}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              aria-label="Toggle fullscreen"
              className={`hidden sm:flex items-center gap-1.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white/90 hover:text-white border-b-2 border-transparent hover:border-[#FACC15] transition cursor-pointer shrink-0 ${HERO_TEXT_SHADOW}`}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">Fullscreen</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className={`flex items-center gap-1.5 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white/90 hover:text-white border-b-2 border-transparent hover:border-[#FACC15] transition cursor-pointer shrink-0 ${HERO_TEXT_SHADOW}`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Settings</span>
            </button>
          </nav>
        </header>

        {/* Left Hero Info — Floating Directly Over Open Sky/Ocean (NO BOX) */}
        <main className="flex-1 min-h-0 flex flex-col justify-end lg:justify-center [@media(max-height:520px)]:justify-center safe-px sm:px-8 pb-3 lg:pb-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 w-full">
            <section className="pointer-events-auto max-w-[490px] [@media(max-height:520px)]:max-w-[360px]">
              <div
                className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-white/95 leading-snug mb-1.5 sm:mb-2 ${HERO_TEXT_SHADOW}`}
              >
                {activeMeta.subtitleTag}
              </div>

              <h1
                className={`text-3xl sm:text-5xl lg:text-6xl [@media(max-height:520px)]:text-3xl font-extrabold uppercase tracking-[0.02em] text-white leading-[0.98] ${HERO_TEXT_SHADOW}`}
              >
                {activeMeta.title}
              </h1>

              <p
                className={`mt-2 sm:mt-3 text-xs sm:text-sm font-medium text-white/95 leading-relaxed max-w-md [@media(max-height:520px)]:hidden ${HERO_TEXT_SHADOW}`}
              >
                {activeMeta.description}
              </p>

              <div
                className={`mt-2.5 sm:mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.12em] text-white/90 tabular-nums ${HERO_TEXT_SHADOW}`}
              >
                <span>{activeMeta.getBestLabel(progress)}</span>
                <span className="text-white/45">|</span>
                <span>
                  {progress.unlockedCars.length}/{CAR_STYLES.length} CARS
                </span>
                <span className="text-white/45">|</span>
                <span>
                  {progress.unlockedSkins.length}/{CHARACTER_SKINS.length} SKINS
                </span>
              </div>

              <div className="mt-4 sm:mt-6 [@media(max-height:520px)]:mt-3 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectGame(activeMeta.id)}
                  className="inline-flex items-center justify-center gap-2 bg-[#FACC15] hover:bg-[#fde047] active:bg-[#eab308] text-black px-8 sm:px-10 py-3 sm:py-3.5 [@media(max-height:520px)]:py-2 text-xs sm:text-sm font-extrabold uppercase tracking-[0.14em] transition cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-black" />
                  PLAY
                </button>

                <button
                  type="button"
                  onClick={onOpenArmory}
                  className={`inline-flex items-center justify-center border border-white/80 hover:border-white hover:bg-white/10 text-white px-6 sm:px-7 py-3 sm:py-3.5 [@media(max-height:520px)]:py-2 text-xs sm:text-sm font-bold uppercase tracking-[0.14em] transition cursor-pointer ${HERO_TEXT_SHADOW}`}
                >
                  GARAGE
                </button>
              </div>
            </section>
          </div>
        </main>

        {/* Bottom Area: Minimal Flat Car Text Tabs + Sleek Edge-to-Edge 5-Mode Dock */}
        <footer className="pointer-events-auto shrink-0 flex flex-col">
          {isRacingHero && (
            <div className="safe-px sm:px-8 pb-2.5 flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar">
              {SHOWCASE_CLASSES.map((cls) => {
                const active = showcaseCarId === cls.carId;
                return (
                  <button
                    key={cls.carId}
                    type="button"
                    onClick={() => handleQuickCarSwitch(cls.carId)}
                    className={`pb-1.5 text-xs sm:text-[13px] uppercase tracking-[0.1em] whitespace-nowrap shrink-0 border-b-2 transition cursor-pointer ${HERO_TEXT_SHADOW} ${
                      active
                        ? 'text-white font-bold border-[#FACC15]'
                        : 'text-white/70 font-medium border-transparent hover:text-white'
                    }`}
                  >
                    {cls.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Edge-to-Edge Flat 5-Mode Bottom Dock */}
          <div className="w-full bg-[rgba(15,17,21,0.72)] backdrop-blur-sm border-t border-white/15 safe-pb">
            <div className="flex lg:grid lg:grid-cols-5 overflow-x-auto no-scrollbar divide-x divide-white/12 snap-x snap-mandatory">
              {GAME_MODES.map((mode) => {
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
                    className={`group relative snap-start shrink-0 w-[190px] sm:w-[220px] lg:w-auto px-4 sm:px-5 py-3 sm:py-3.5 [@media(max-height:520px)]:py-2 flex items-center justify-between gap-2 transition cursor-pointer ${
                      active ? 'bg-white/10' : 'hover:bg-white/[0.06]'
                    }`}
                  >
                    {/* Crisp 2px solid racing yellow top indicator on active slot */}
                    {active && (
                      <div className="absolute inset-x-0 top-0 h-[2px] bg-[#FACC15]" />
                    )}

                    <div className="min-w-0 flex items-start gap-2.5">
                      <span
                        className={`text-xs font-bold tabular-nums leading-tight mt-0.5 ${
                          active ? 'text-[#FACC15]' : 'text-[#A1A1AA]'
                        }`}
                      >
                        {mode.num}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-xs sm:text-sm font-bold tracking-tight truncate ${
                            active ? 'text-white' : 'text-white/90'
                          }`}
                        >
                          {mode.shortTitle}
                        </div>
                        <div className="text-[11px] text-[#A1A1AA] truncate mt-0.5 tabular-nums">
                          {mode.genre} · {mode.getStat(progress)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setHeroId(mode.id);
                        onSelectGame(mode.id);
                      }}
                      className={`px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] transition cursor-pointer shrink-0 ${
                        active
                          ? 'bg-[#FACC15] text-black opacity-100'
                          : 'text-white/80 hover:text-black hover:bg-[#FACC15] opacity-0 group-hover:opacity-100 focus:opacity-100'
                      }`}
                    >
                      PLAY
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
