import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Car,
  Coins,
  KeyRound,
  Magnet,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {MetroRunnerEngine} from '../game/MetroRunnerEngine';
import {
  CAR_STYLES,
  CHARACTER_SKINS,
  KEY_PACK_AMOUNT,
  KEY_PACK_COST,
  POWERUP_METADATA,
  REVIVE_COIN_COST,
} from '../game/skins';
import {soundFX} from '../game/sound';
import type {LiveGameHUDState, PlayerProgress, PowerUpType} from '../game/types';
import {CountdownOverlay, PauseModal, useGameCountdown} from './GameOverlayControls';

const INITIAL_HUD: LiveGameHUDState = {
  phase: 'menu',
  score: 0,
  distance: 0,
  runCoins: 0,
  speedMultiplier: 1.0,
  scoreMultiplier: 1,
  activePowerUps: [],
  hoverboardRemaining: 0,
  hoverboardDuration: 15,
  isCarMode: false,
  carTakedowns: 0,
  revivesUsed: 0,
  invulnRemaining: 0,
  speedKmh: 26,
  webglError: null,
  isNewRecord: false,
};

interface MetroSprintViewProps {
  progress: PlayerProgress;
  onUpdateProgress: (updater: (prev: PlayerProgress) => PlayerProgress) => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onOpenArmory: () => void;
  onOpenStory: () => void;
  onExit: () => void;
}

export function MetroSprintView({
  progress,
  onUpdateProgress,
  onToggleSound,
  onOpenSettings,
  onOpenArmory,
  onOpenStory,
  onExit,
}: MetroSprintViewProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MetroRunnerEngine | null>(null);
  const progressRef = useRef(progress);

  const [hud, setHud] = useState<LiveGameHUDState>(INITIAL_HUD);
  const [lastRunSummary, setLastRunSummary] = useState<{
    score: number;
    distance: number;
    coins: number;
    takedowns: number;
  } | null>(null);

  const touchStartRef = useRef<{x: number; y: number; time: number; handled: boolean} | null>(null);
  const lastTapTimeRef = useRef<number>(0);
  const committedRunRef = useRef({
    distance: 0,
    coins: 0,
    takedowns: 0,
    countedRun: false,
  });
  const {countdownStep, isCountingDown, startCountdown, cancelCountdown} = useGameCountdown();
  const isCountingDownRef = useRef(false);
  isCountingDownRef.current = isCountingDown;

  useEffect(() => {
    progressRef.current = progress;
    engineRef.current?.setCustomization(
      progress.selectedSkinId,
      progress.selectedBoardId,
      progress.selectedCarId,
      progress.upgrades,
      progress.highScore,
      progress.settings,
    );
  }, [progress]);

  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new MetroRunnerEngine(container, {
      onHUDUpdate: (nextHud) => setHud(nextHud),
      onRunEnded: (summary) => {
        setLastRunSummary(summary);
        const committed = committedRunRef.current;
        const deltaDist = Math.max(0, summary.distance - committed.distance);
        const deltaCoins = Math.max(0, summary.coins - committed.coins);
        const deltaTakedowns = Math.max(0, (summary.takedowns || 0) - committed.takedowns);
        const deltaRuns = committed.countedRun ? 0 : 1;
        committedRunRef.current = {
          distance: Math.max(committed.distance, summary.distance),
          coins: Math.max(committed.coins, summary.coins),
          takedowns: Math.max(committed.takedowns, summary.takedowns || 0),
          countedRun: true,
        };
        onUpdateProgress((prev) => ({
          ...prev,
          highScore: Math.max(prev.highScore, summary.score),
          bestDistance: Math.max(prev.bestDistance, summary.distance),
          totalDistance: prev.totalDistance + deltaDist,
          totalRuns: prev.totalRuns + deltaRuns,
          totalTakedowns: prev.totalTakedowns + deltaTakedowns,
          coins: prev.coins + deltaCoins,
        }));
      },
      onConsumeHoverboard: () => {
        if (progressRef.current.hoverboards <= 0) return false;
        onUpdateProgress((prev) => ({
          ...prev,
          hoverboards: Math.max(0, prev.hoverboards - 1),
        }));
        return true;
      },
    });

    engine.setCustomization(
      progressRef.current.selectedSkinId,
      progressRef.current.selectedBoardId,
      progressRef.current.selectedCarId,
      progressRef.current.upgrades,
      progressRef.current.highScore,
      progressRef.current.settings,
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [onUpdateProgress]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const engine = engineRef.current;
      if (!engine) return;

      const phase = hud.phase;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (isCountingDownRef.current) return;
        if (phase === 'playing') engine.pauseRun();
        else if (phase === 'paused') engine.resumeRun();
        return;
      }

      if (phase === 'playing' && !isCountingDownRef.current) {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          engine.moveLeft();
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          engine.moveRight();
        } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') {
          e.preventDefault();
          engine.jump();
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          e.preventDefault();
          engine.roll();
        } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyB') {
          e.preventDefault();
          engine.activateHoverboard();
        }
      } else if ((phase === 'menu' || phase === 'gameover') && e.code === 'Enter') {
        e.preventDefault();
        handleStartRun();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [hud.phase]);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (hud.phase !== 'playing') return;
      const touch = e.touches[0];
      if (!touch) return;
      touchStartRef.current = {
        x: touch.clientX,
        y: touch.clientY,
        time: performance.now(),
        handled: false,
      };
    },
    [hud.phase],
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (hud.phase !== 'playing') return;
      const start = touchStartRef.current;
      const touch = e.touches[0];
      if (!start || !touch || start.handled) return;

      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      const swipeThreshold = Math.max(
        14,
        Math.round(28 / Math.max(0.4, progressRef.current.settings.touchSensitivity)),
      );
      if (Math.max(Math.abs(dx), Math.abs(dy)) > swipeThreshold) {
        start.handled = true;
        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx < 0) engineRef.current?.moveLeft();
          else engineRef.current?.moveRight();
        } else {
          if (dy < 0) engineRef.current?.jump();
          else engineRef.current?.roll();
        }
      }
    },
    [hud.phase],
  );

  const handleTouchEnd = useCallback(() => {
    if (hud.phase !== 'playing') return;
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (start && !start.handled) {
      const now = performance.now();
      if (now - lastTapTimeRef.current < 320) {
        engineRef.current?.activateHoverboard();
        lastTapTimeRef.current = 0;
      } else {
        lastTapTimeRef.current = now;
      }
    }
  }, [hud.phase]);

  const handleStartRun = useCallback(() => {
    setLastRunSummary(null);
    committedRunRef.current = {distance: 0, coins: 0, takedowns: 0, countedRun: false};
    soundFX.playLaneSwitch();
    startCountdown(
      () => {
        engineRef.current?.resumeRun();
      },
      {
        onStart: () => {
          engineRef.current?.startNewRun();
          engineRef.current?.pauseRun();
        },
      },
    );
  }, [startCountdown]);

  const reviveKeyCost = Math.min(4, Math.pow(2, hud.revivesUsed));

  const handleReviveWithKey = useCallback(() => {
    if (progressRef.current.keys < reviveKeyCost) return;
    onUpdateProgress((prev) => ({
      ...prev,
      keys: Math.max(0, prev.keys - reviveKeyCost),
    }));
    setLastRunSummary(null);
    engineRef.current?.reviveRun();
  }, [onUpdateProgress, reviveKeyCost]);

  const handleReviveWithCoins = useCallback(() => {
    if (progressRef.current.coins < REVIVE_COIN_COST) return;
    onUpdateProgress((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins - REVIVE_COIN_COST),
    }));
    setLastRunSummary(null);
    engineRef.current?.reviveRun();
  }, [onUpdateProgress]);

  const handleBuyKeyPack = useCallback(() => {
    if (progressRef.current.coins < KEY_PACK_COST) return;
    soundFX.playUnlock();
    onUpdateProgress((prev) => ({
      ...prev,
      coins: Math.max(0, prev.coins - KEY_PACK_COST),
      keys: (prev.keys ?? 0) + KEY_PACK_AMOUNT,
    }));
  }, [onUpdateProgress]);

  const handleExit = useCallback(() => {
    cancelCountdown();
    onExit();
  }, [cancelCountdown, onExit]);

  const powerUpIcons: Record<PowerUpType, typeof Magnet> = {
    magnet: Magnet,
    jetpack: Rocket,
    sneakers: Zap,
    multiplier: Sparkles,
    car: Car,
  };

  const activeSkin =
    CHARACTER_SKINS.find((s) => s.id === progress.selectedSkinId) || CHARACTER_SKINS[0];
  const activeCar = CAR_STYLES.find((c) => c.id === progress.selectedCarId) || CAR_STYLES[0];

  // Dynamic live sprint mission target
  const missionTargetMeters = hud.distance < 350 ? 350 : hud.distance < 800 ? 800 : 1500;
  const missionPct = Math.min(100, Math.round((hud.distance / missionTargetMeters) * 100));

  return (
    <div
      className="relative w-full h-full overflow-hidden bg-[#93c5fd] text-white"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

      {hud.webglError && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-4 sm:p-6">
          <div className="max-w-md rounded-3xl bg-slate-900/80 border border-white/15 shadow-2xl p-6 text-center">
            <h1 className="text-2xl font-bold tracking-tight text-white">Metro Sprint 3D</h1>
            <p className="mt-2 text-sm text-slate-300">{hud.webglError}</p>
          </div>
        </div>
      )}

      {/* Bright Live 3D Station Home */}
      {hud.phase === 'menu' && (
        <>
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 safe-pt safe-px sm:px-6 sm:py-4 [@media(max-height:500px)]:py-2">
            <div className="pointer-events-auto flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleExit}
                className="flex items-center gap-1.5 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-sky-300" />
                <span>Hub</span>
              </button>
              <div className="hidden sm:flex items-center gap-2.5 rounded-full bg-slate-950/45 backdrop-blur-md border border-white/15 shadow-lg px-4 py-1.5 [@media(max-height:500px)]:hidden">
                <div className="text-sm font-bold tracking-tight text-white leading-none">
                  Metro Sprint 3D
                </div>
                <span aria-hidden="true" className="text-white/25">·</span>
                <div className="text-xs font-medium text-sky-200 leading-none">
                  {activeSkin.name} · {activeCar.name}
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
              <div className="flex items-center gap-2.5 rounded-full bg-slate-950/50 backdrop-blur-md border border-white/20 shadow-lg px-3.5 py-2 text-xs font-semibold tabular-nums">
                <span className="flex items-center gap-1.5 text-emerald-300">
                  <Trophy className="w-3.5 h-3.5 text-emerald-300" />
                  {progress.highScore.toLocaleString()}
                </span>
                <span aria-hidden="true" className="text-white/20">|</span>
                <span className="flex items-center gap-1.5 text-amber-200">
                  <Coins className="w-3.5 h-3.5 text-amber-300" />
                  {progress.coins.toLocaleString()}
                </span>
                <span aria-hidden="true" className="text-white/20">|</span>
                <span className="flex items-center gap-1 text-[#FACC15]">
                  <KeyRound className="w-3.5 h-3.5" />
                  {progress.keys ?? 0}
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenStory}
                aria-label="Story Codex"
                className="hidden sm:flex items-center gap-1.5 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg px-3.5 py-2 text-xs font-semibold text-white transition cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-violet-300" />
                <span>Story</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Settings"
                className="flex items-center justify-center w-9 h-9 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg text-white transition cursor-pointer"
              >
                <Settings className="w-4 h-4 text-slate-200" />
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                aria-label={progress.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                className="flex items-center justify-center w-9 h-9 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg text-white transition cursor-pointer"
              >
                {progress.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-sky-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>
            </div>
          </header>

          {/* Bottom Sleek Glassmorphic Action Dock */}
          <div className="pointer-events-none fixed inset-x-0 bottom-4 sm:bottom-6 [@media(max-height:500px)]:bottom-2.5 z-20 flex flex-col items-center gap-2.5 px-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onOpenArmory}
                className="flex items-center gap-2 rounded-full bg-slate-950/55 hover:bg-slate-900/80 backdrop-blur-md border border-white/20 shadow-xl px-5 py-3 [@media(max-height:500px)]:py-2 text-xs font-semibold text-white hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-sky-300" />
                <span>Armory &amp; Skins</span>
              </button>

              <button
                type="button"
                onClick={handleStartRun}
                className="flex items-center gap-2 rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-indigo-600 shadow-xl shadow-sky-500/35 px-8 py-3 [@media(max-height:500px)]:py-2 text-sm sm:text-base font-bold tracking-wide text-white hover:scale-[1.03] active:scale-[0.97] transition cursor-pointer"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Tap to Play</span>
              </button>
            </div>

            {progress.settings.showControlsHints && (
              <div className="rounded-full bg-slate-950/50 backdrop-blur-md border border-white/15 px-4 py-1.5 text-[11px] font-medium text-slate-100 text-center [@media(max-height:500px)]:hidden">
                A/D or Swipe Steer · W/Space Jump · S Roll · Shift/Double-Tap Hoverboard
              </div>
            )}
          </div>
        </>
      )}

      {/* Live Gameplay HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 safe-pt safe-px sm:p-4 [@media(max-height:500px)]:py-2">
            {/* Top-Left Pause & Live Sprint Mission Tracker */}
            <div className="pointer-events-auto flex items-start gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isCountingDown) return;
                  if (hud.phase === 'playing') engineRef.current?.pauseRun();
                  else engineRef.current?.resumeRun();
                }}
                aria-label="Pause game"
                className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg text-white transition cursor-pointer shrink-0"
              >
                <Pause className="w-4 h-4" />
              </button>

              <div className="rounded-2xl bg-slate-950/50 backdrop-blur-md border border-white/15 shadow-lg px-3 py-2 min-w-[116px] sm:min-w-[178px]">
                <div className="flex items-center justify-between text-[11px] font-semibold text-sky-200 tabular-nums">
                  <span className="flex items-center gap-1">
                    <Target className="w-3.5 h-3.5 text-amber-300" />
                    Goal {missionTargetMeters}m
                  </span>
                  <span className="text-white">{hud.distance}m</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all"
                    style={{width: `${missionPct}%`}}
                  />
                </div>
              </div>
            </div>

            {/* Top-Right Score + Multiplier + Coins Bank */}
            <div className="pointer-events-auto flex items-start gap-2">
              <div className="rounded-2xl bg-slate-950/50 backdrop-blur-md border border-white/15 shadow-lg px-4 py-2 text-right tabular-nums">
                <div className="flex items-baseline justify-end gap-2">
                  {hud.scoreMultiplier > 1 && (
                    <span className="rounded-full bg-amber-400/25 border border-amber-300/40 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                      {hud.scoreMultiplier}×
                    </span>
                  )}
                  <span className="text-xl sm:text-2xl [@media(max-height:500px)]:text-lg font-bold text-white leading-none tracking-tight">
                    {hud.score.toLocaleString()}
                  </span>
                </div>
                <div className="flex items-center justify-end gap-2 mt-1 text-[11px] font-medium text-slate-200">
                  <span className="flex items-center gap-1 text-amber-200">
                    <Coins className="w-3 h-3 text-amber-300" />
                    {hud.runCoins}
                  </span>
                  <span className="flex items-center gap-1 text-[#FACC15]">
                    <KeyRound className="w-3 h-3" />
                    {progress.keys ?? 0}
                  </span>
                  {hud.invulnRemaining > 0 && !hud.isCarMode && (
                    <span className="text-emerald-300">· Shield {hud.invulnRemaining.toFixed(1)}s</span>
                  )}
                  {hud.isNewRecord && <span className="text-emerald-300">· New Best</span>}
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleSound}
                aria-label={progress.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-slate-950/50 hover:bg-slate-900/75 backdrop-blur-md border border-white/20 shadow-lg text-white transition cursor-pointer"
              >
                {progress.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-sky-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>
            </div>
          </div>

          {/* Bottom-Left Active Hoverboard & Power-Up Timers */}
          <div className="pointer-events-none fixed bottom-3 sm:bottom-4 [@media(max-height:500px)]:bottom-2 left-3 sm:left-4 z-20 flex flex-col gap-2">
            {hud.hoverboardRemaining > 0 && (
              <div className="w-40 sm:w-48 rounded-2xl bg-slate-950/55 backdrop-blur-md border border-sky-400/40 shadow-lg px-3 py-2">
                <div className="flex items-center justify-between text-[11px] font-semibold text-sky-200">
                  <span className="flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-sky-300" />
                    Hoverboard
                  </span>
                  <span className="tabular-nums">{hud.hoverboardRemaining.toFixed(1)}s</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300"
                    style={{
                      width: `${Math.min(100, (hud.hoverboardRemaining / hud.hoverboardDuration) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {hud.activePowerUps.map((p) => {
              const meta = POWERUP_METADATA[p.type];
              const Icon = powerUpIcons[p.type];
              const pct = Math.min(100, (p.remaining / p.duration) * 100);
              return (
                <div
                  key={p.type}
                  className="w-40 sm:w-48 rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/15 shadow-lg px-3 py-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-white">
                    <span className="flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5" style={{color: meta.color}} />
                      {meta.shortLabel}
                    </span>
                    <span className="tabular-nums text-slate-300">{p.remaining.toFixed(1)}s</span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{width: `${pct}%`, backgroundColor: meta.color}}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Sleek Getaway Car Driving HUD Strip when Car Mode is Active */}
          {hud.isCarMode && (() => {
            const carTimer = hud.activePowerUps.find((p) => p.type === 'car');
            const carPct = carTimer ? Math.min(100, (carTimer.remaining / carTimer.duration) * 100) : 0;
            return (
              <div className="pointer-events-none fixed inset-x-0 bottom-4 sm:bottom-5 z-20 flex flex-col items-center gap-2 px-3">
                <div className="w-full max-w-sm bg-[rgba(15,17,21,0.82)] backdrop-blur-md border border-white/15 px-4 py-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <Car className="w-4 h-4 text-[#FACC15] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#FACC15] leading-none">
                          GETAWAY RUN
                        </div>
                        <div className="text-xs font-semibold text-white truncate mt-0.5">
                          {activeCar.name}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums shrink-0">
                      <div className="text-right">
                        <div className="text-lg font-extrabold text-white leading-none">
                          {hud.speedKmh}
                        </div>
                        <div className="text-[9px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                          KM/H
                        </div>
                      </div>
                      <div className="h-6 w-px bg-white/15" />
                      <div className="text-right">
                        <div className="text-lg font-extrabold text-[#FACC15] leading-none">
                          {hud.carTakedowns}
                        </div>
                        <div className="text-[9px] font-bold uppercase tracking-wider text-[#A1A1AA]">
                          SMASH
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 w-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full bg-[#FACC15] transition-all duration-75"
                      style={{width: `${carPct}%`}}
                    />
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Right Bottom Controls: Steer (in Car Mode) / Jump / Roll / Hoverboard */}
          <div className="pointer-events-auto fixed bottom-3 sm:bottom-4 [@media(max-height:500px)]:bottom-2 right-3 sm:right-4 z-20 flex items-center gap-2">
            {hud.isCarMode ? (
              <>
                <button
                  type="button"
                  onClick={() => engineRef.current?.moveLeft()}
                  aria-label="Steer left"
                  className="flex items-center justify-center w-12 h-12 bg-[rgba(15,17,21,0.82)] active:bg-[#FACC15] active:text-black border border-white/25 text-white transition cursor-pointer"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.moveRight()}
                  aria-label="Steer right"
                  className="flex items-center justify-center w-12 h-12 bg-[rgba(15,17,21,0.82)] active:bg-[#FACC15] active:text-black border border-white/25 text-white transition cursor-pointer"
                >
                  <ArrowRight className="w-5 h-5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => engineRef.current?.jump()}
                  aria-label="Jump"
                  className="flex lg:hidden items-center justify-center w-11 h-11 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 rounded-full bg-slate-950/55 active:bg-sky-500/80 backdrop-blur-md border border-white/20 shadow-lg text-white transition cursor-pointer"
                >
                  <ArrowUp className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.roll()}
                  aria-label="Roll"
                  className="flex lg:hidden items-center justify-center w-11 h-11 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 rounded-full bg-slate-950/55 active:bg-amber-400/80 backdrop-blur-md border border-white/20 shadow-lg text-white transition cursor-pointer"
                >
                  <ArrowDown className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  disabled={progress.hoverboards <= 0 || hud.hoverboardRemaining > 0 || hud.isCarMode}
                  onClick={() => engineRef.current?.activateHoverboard()}
                  className="flex items-center gap-1.5 rounded-full bg-gradient-to-r from-sky-400 to-blue-600 disabled:from-slate-800/70 disabled:to-slate-900/70 disabled:text-slate-400 border border-white/20 shadow-lg shadow-sky-500/25 disabled:shadow-none px-4 py-2.5 [@media(max-height:500px)]:py-2 text-xs font-bold text-white cursor-pointer disabled:cursor-not-allowed tabular-nums transition"
                >
                  <Shield className="w-4 h-4" />
                  <span>
                    {hud.hoverboardRemaining > 0
                      ? 'Active'
                      : `Board (${progress.hoverboards})`}
                  </span>
                </button>
              </>
            )}
          </div>
        </>
      )}

      <CountdownOverlay
        step={countdownStep}
        label="Sprint Ready"
        accentGradient="from-sky-400 via-blue-500 to-indigo-600"
      />

      <PauseModal
        open={hud.phase === 'paused' && !isCountingDown}
        title="Metro Sprint Paused"
        stats={[
          {label: 'Score', value: hud.score.toLocaleString()},
          {label: 'Distance', value: `${hud.distance} m`},
          {label: 'Coins', value: `${hud.runCoins}`},
        ]}
        accentGradient="from-sky-400 to-blue-600"
        menuLabel="Station Overview"
        onResume={() => engineRef.current?.resumeRun()}
        onRestart={handleStartRun}
        onMenu={() => {
          cancelCountdown();
          engineRef.current?.returnToMenu();
        }}
        onExit={handleExit}
      />

      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/65 backdrop-blur-md p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl bg-slate-900/85 backdrop-blur-xl border border-white/15 shadow-2xl p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-2xl font-bold tracking-tight text-white">Run Complete</h2>
              {hud.isNewRecord && (
                <span className="rounded-full bg-emerald-400/20 border border-emerald-300/40 px-3 py-1 text-xs font-bold text-emerald-300">
                  New Best
                </span>
              )}
            </div>

            <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl bg-white/[0.06] border border-white/10 p-4">
              <div>
                <div className="text-[11px] font-medium text-slate-400">Score</div>
                <div className="mt-0.5 text-xl font-bold text-white tabular-nums">
                  {(lastRunSummary?.score ?? hud.score).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Distance</div>
                <div className="mt-0.5 text-xl font-bold text-sky-300 tabular-nums">
                  {lastRunSummary?.distance ?? hud.distance} m
                </div>
              </div>
              <div>
                <div className="text-[11px] font-medium text-slate-400">Coins</div>
                <div className="mt-0.5 text-xl font-bold text-amber-300 tabular-nums">
                  +{lastRunSummary?.coins ?? hud.runCoins}
                </div>
              </div>
            </div>

            <div className="mt-3.5 flex items-center justify-between text-xs font-medium text-slate-300 tabular-nums">
              <span>Best: {progress.highScore.toLocaleString()}</span>
              <span className="flex items-center gap-3">
                <span className="flex items-center gap-1 text-[#FACC15]">
                  <KeyRound className="w-3.5 h-3.5" />
                  {progress.keys ?? 0} Keys
                </span>
                <span className="text-amber-200">{progress.coins.toLocaleString()} Coins</span>
              </span>
            </div>

            {/* Save Me / Revive Action — Recover immediately keeping score & distance */}
            <div className="mt-4 flex flex-col gap-2">
              {(progress.keys ?? 0) >= reviveKeyCost ? (
                <button
                  type="button"
                  onClick={handleReviveWithKey}
                  className="w-full flex items-center justify-center gap-2 bg-[#FACC15] hover:bg-[#fde047] text-black py-3 text-xs sm:text-sm font-extrabold uppercase tracking-[0.12em] transition cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  Save Me · Use {reviveKeyCost} {reviveKeyCost === 1 ? 'Key' : 'Keys'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={progress.coins < REVIVE_COIN_COST}
                  onClick={handleReviveWithCoins}
                  className="w-full flex items-center justify-center gap-2 bg-[#FACC15] hover:bg-[#fde047] disabled:bg-white/10 disabled:text-slate-400 text-black py-3 text-xs sm:text-sm font-extrabold uppercase tracking-[0.12em] transition cursor-pointer disabled:cursor-not-allowed"
                >
                  <Coins className="w-4 h-4" />
                  Save Me · {REVIVE_COIN_COST} Coins
                </button>
              )}

              {(progress.keys ?? 0) < 2 && progress.coins >= KEY_PACK_COST && (
                <button
                  type="button"
                  onClick={handleBuyKeyPack}
                  className="w-full flex items-center justify-center gap-2 border border-[#FACC15]/50 hover:bg-[#FACC15]/10 text-[#FACC15] py-2 text-[11px] font-bold uppercase tracking-[0.1em] transition cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Stock +{KEY_PACK_AMOUNT} Keys · {KEY_PACK_COST} Coins
                </button>
              )}
            </div>

            <div className="mt-2.5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleStartRun}
                className="flex-1 flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 border border-white/15 py-3 text-sm font-bold text-white transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Run Again
              </button>
              <button
                type="button"
                onClick={onOpenArmory}
                className="flex-1 flex items-center justify-center gap-2 bg-white/5 hover:bg-white/15 border border-white/15 py-3 text-sm font-semibold text-white transition cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#FACC15]" />
                Armory
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
