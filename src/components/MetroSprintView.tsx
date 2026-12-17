import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Car,
  Coins,
  Home,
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
import {CAR_STYLES, CHARACTER_SKINS, POWERUP_METADATA} from '../game/skins';
import {soundFX} from '../game/sound';
import type {LiveGameHUDState, PlayerProgress, PowerUpType} from '../game/types';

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
        onUpdateProgress((prev) => ({
          ...prev,
          highScore: Math.max(prev.highScore, summary.score),
          bestDistance: Math.max(prev.bestDistance, summary.distance),
          totalDistance: prev.totalDistance + summary.distance,
          totalRuns: prev.totalRuns + 1,
          totalTakedowns: prev.totalTakedowns + (summary.takedowns || 0),
          coins: prev.coins + summary.coins,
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
        if (phase === 'playing') engine.pauseRun();
        else if (phase === 'paused') engine.resumeRun();
        return;
      }

      if (phase === 'playing') {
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
        engine.startNewRun();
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

  const handleStartRun = () => {
    setLastRunSummary(null);
    soundFX.playLaneSwitch();
    engineRef.current?.startNewRun();
  };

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
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#060912] p-4 sm:p-6">
          <div className="max-w-md bg-black border-2 border-cyan-400 shadow-[6px_6px_0px_0px_#06b6d4] p-6 text-center">
            <h1 className="font-display text-2xl font-bold uppercase text-white">Metro Sprint 3D</h1>
            <p className="mt-2 text-sm text-slate-300">{hud.webglError}</p>
          </div>
        </div>
      )}

      {/* Bright Live 3D Station Home */}
      {hud.phase === 'menu' && (
        <>
          <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3.5 [@media(max-height:500px)]:py-1.5">
            <div className="pointer-events-auto flex items-center gap-2">
              <button
                type="button"
                onClick={onExit}
                className="flex items-center gap-1.5 bg-[#0f172a] border-2 border-white shadow-[3px_3px_0px_0px_#06b6d4] px-3 py-1.5 text-xs font-extrabold uppercase text-white hover:bg-cyan-400 hover:text-black active:translate-x-[1px] active:translate-y-[1px] active:shadow-none cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4 text-cyan-400" />
                Hub
              </button>
              <div className="hidden sm:block bg-cyan-400 text-black border-2 border-black shadow-[3px_3px_0px_0px_#facc15] px-3 py-1 [@media(max-height:500px)]:hidden">
                <div className="font-display text-sm font-bold uppercase leading-none">
                  Metro Sprint 3D
                </div>
                <div className="text-[10px] font-extrabold text-slate-900 mt-0.5">
                  {activeSkin.name} · Coupe: {activeCar.name}
                </div>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
              <div className="flex items-center gap-2 bg-[#0f172a] border-2 border-white shadow-[3px_3px_0px_0px_#facc15] px-2.5 py-1.5 text-xs font-extrabold tabular-nums">
                <span className="flex items-center gap-1 text-emerald-300">
                  <Trophy className="w-3.5 h-3.5 text-emerald-400" />
                  {progress.highScore.toLocaleString()}
                </span>
                <span aria-hidden="true" className="text-white/30">|</span>
                <span className="flex items-center gap-1 text-amber-300">
                  <Coins className="w-3.5 h-3.5 text-yellow-400" />
                  {progress.coins.toLocaleString()}
                </span>
              </div>

              <button
                type="button"
                onClick={onOpenStory}
                aria-label="Story Codex"
                className="hidden sm:flex items-center gap-1.5 bg-violet-600 border-2 border-white shadow-[3px_3px_0px_0px_#000000] px-2.5 py-1.5 text-xs font-extrabold uppercase text-white hover:bg-violet-500 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-300" />
                Story
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Settings"
                className="flex items-center justify-center w-9 h-9 bg-rose-500 border-2 border-white shadow-[3px_3px_0px_0px_#000000] text-white hover:bg-rose-400 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleSound}
                aria-label={progress.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                className="flex items-center justify-center w-9 h-9 bg-[#0f172a] border-2 border-white shadow-[3px_3px_0px_0px_#06b6d4] text-white hover:border-cyan-400 cursor-pointer"
              >
                {progress.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-cyan-300" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-400" />
                )}
              </button>
            </div>
          </header>

          {/* Bottom Clean Neo-Brutalist Action Dock */}
          <div className="pointer-events-none fixed inset-x-0 bottom-3 sm:bottom-5 [@media(max-height:500px)]:bottom-2 z-20 flex flex-col items-center gap-2 px-3">
            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={onOpenArmory}
                className="flex items-center gap-2 bg-amber-400 text-black hover:bg-amber-300 border-2 border-black shadow-[4px_4px_0px_0px_#f97316] px-4 py-2.5 [@media(max-height:500px)]:py-2 text-xs font-extrabold uppercase active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4 text-black" />
                ME &amp; ARMORY
              </button>

              <button
                type="button"
                onClick={handleStartRun}
                className="flex items-center gap-2 bg-cyan-400 hover:bg-cyan-300 border-2 border-black shadow-[4px_4px_0px_0px_#facc15] px-7 py-2.5 [@media(max-height:500px)]:py-2 font-display text-sm sm:text-base font-bold uppercase tracking-wide text-black active:translate-x-[2px] active:translate-y-[2px] active:shadow-none cursor-pointer"
              >
                <Play className="w-5 h-5 fill-black" />
                TAP TO PLAY
              </button>
            </div>

            {progress.settings.showControlsHints && (
              <div className="text-[10px] sm:text-[11px] font-bold text-white bg-[#0f172a]/95 border-2 border-cyan-400 px-3 py-1 text-center [@media(max-height:500px)]:hidden">
                A/D or Swipe Steer · W/Space Jump · S Roll · Shift/Double-Tap Hoverboard
              </div>
            )}
          </div>
        </>
      )}

      {/* Live Gameplay HUD */}
      {(hud.phase === 'playing' || hud.phase === 'paused') && (
        <>
          <div className="pointer-events-none fixed inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-2.5 sm:p-4 [@media(max-height:500px)]:p-2">
            {/* Top-Left Pause & Live Sprint Mission Tracker */}
            <div className="pointer-events-auto flex items-start gap-2">
              <button
                type="button"
                onClick={() =>
                  hud.phase === 'playing'
                    ? engineRef.current?.pauseRun()
                    : engineRef.current?.resumeRun()
                }
                aria-label="Pause game"
                className="flex items-center justify-center w-10 h-10 bg-[#0f172a] border-2 border-white shadow-[3px_3px_0px_0px_#06b6d4] text-white hover:bg-cyan-400 hover:text-black cursor-pointer shrink-0"
              >
                <Pause className="w-4 h-4" />
              </button>

              <div className="bg-[#0f172a] border-2 border-white shadow-[3px_3px_0px_0px_#facc15] px-2.5 py-1.5 min-w-[122px] sm:min-w-[165px]">
                <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-cyan-300 tabular-nums">
                  <span className="flex items-center gap-1">
                    <Target className="w-3 h-3 text-yellow-400" />
                    RUN {missionTargetMeters}M
                  </span>
                  <span className="text-white">{hud.distance}m</span>
                </div>
                <div className="mt-1 h-2 w-full bg-white/15 border border-white/40 overflow-hidden">
                  <div className="h-full bg-gradient-to-r from-cyan-400 to-yellow-400" style={{width: `${missionPct}%`}} />
                </div>
              </div>
            </div>

            {/* Top-Right Score + Multiplier + Coins Bank */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-2">
                <div className="bg-amber-400 text-black border-2 border-black shadow-[4px_4px_0px_0px_#06b6d4] px-3 py-1.5 text-right tabular-nums">
                  <div className="flex items-baseline justify-end gap-2">
                    {hud.scoreMultiplier > 1 && (
                      <span className="font-display text-xs sm:text-sm font-bold text-rose-700">
                        {hud.scoreMultiplier}X
                      </span>
                    )}
                    <span className="font-display text-lg sm:text-2xl [@media(max-height:500px)]:text-lg font-bold text-black leading-none">
                      {hud.score.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-2 mt-0.5 text-[10px] sm:text-[11px] font-extrabold uppercase">
                    <span className="flex items-center gap-1 text-black">
                      <Coins className="w-3 h-3 text-black" />
                      {hud.runCoins}
                    </span>
                    {hud.isCarMode && (
                      <span className="text-red-700">· SMASH {hud.carTakedowns}</span>
                    )}
                    {hud.isNewRecord && <span className="text-emerald-800">· RECORD</span>}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onToggleSound}
                  aria-label={progress.soundEnabled ? 'Mute sound' : 'Unmute sound'}
                  className="hidden sm:flex items-center justify-center w-9 h-9 bg-[#0f172a] border-2 border-white shadow-[3px_3px_0px_0px_#000000] text-white hover:border-cyan-400 cursor-pointer"
                >
                  {progress.soundEnabled ? (
                    <Volume2 className="w-4 h-4 text-cyan-300" />
                  ) : (
                    <VolumeX className="w-4 h-4 text-slate-400" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Bottom-Left Active Hoverboard & Power-Up Timers */}
          <div className="pointer-events-none fixed bottom-3 sm:bottom-4 [@media(max-height:500px)]:bottom-2 left-3 sm:left-4 z-20 flex flex-col gap-1.5">
            {hud.hoverboardRemaining > 0 && (
              <div className="w-36 sm:w-44 bg-[#0f172a] border-2 border-cyan-400 shadow-[3px_3px_0px_0px_#06b6d4] px-2.5 py-1.5">
                <div className="flex items-center justify-between text-[11px] font-extrabold uppercase text-cyan-300">
                  <span className="flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5" />
                    Hoverboard
                  </span>
                  <span className="tabular-nums">{hud.hoverboardRemaining.toFixed(1)}s</span>
                </div>
                <div className="mt-1 h-1.5 w-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400"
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
                  className="w-36 sm:w-44 bg-[#0f172a] border-2 border-white shadow-[3px_3px_0px_0px_#000000] px-2.5 py-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] font-extrabold uppercase text-white">
                    <span className="flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5" style={{color: meta.color}} />
                      {meta.shortLabel}
                    </span>
                    <span className="tabular-nums text-slate-300">{p.remaining.toFixed(1)}s</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full bg-white/15 overflow-hidden">
                    <div
                      className="h-full"
                      style={{width: `${pct}%`, backgroundColor: meta.color}}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right Bottom Controls: Jump / Roll / Hoverboard (visible on mobile portrait AND mobile landscape) */}
          <div className="pointer-events-auto fixed bottom-3 sm:bottom-4 [@media(max-height:500px)]:bottom-2 right-3 sm:right-4 z-20 flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => engineRef.current?.jump()}
              aria-label="Jump"
              className="flex lg:hidden items-center justify-center w-11 h-11 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 bg-[#0f172a] border-2 border-white shadow-[3px_3px_0px_0px_#06b6d4] text-white active:bg-cyan-400 active:text-black cursor-pointer"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.roll()}
              aria-label="Roll"
              className="flex lg:hidden items-center justify-center w-11 h-11 [@media(max-height:500px)]:w-10 [@media(max-height:500px)]:h-10 bg-[#0f172a] border-2 border-white shadow-[3px_3px_0px_0px_#facc15] text-white active:bg-yellow-400 active:text-black cursor-pointer"
            >
              <ArrowDown className="w-5 h-5" />
            </button>
            <button
              type="button"
              disabled={progress.hoverboards <= 0 || hud.hoverboardRemaining > 0 || hud.isCarMode}
              onClick={() => engineRef.current?.activateHoverboard()}
              className="flex items-center gap-1.5 bg-cyan-400 hover:bg-cyan-300 disabled:bg-slate-800 disabled:text-slate-500 border-2 border-black disabled:border-white/40 shadow-[3px_3px_0px_0px_#facc15] px-3.5 py-2.5 [@media(max-height:500px)]:py-2 text-xs font-extrabold uppercase text-black cursor-pointer disabled:cursor-not-allowed tabular-nums"
            >
              <Shield className="w-4 h-4" />
              <span>
                {hud.hoverboardRemaining > 0
                  ? 'Active'
                  : `Board (${progress.hoverboards})`}
              </span>
            </button>
          </div>
        </>
      )}

      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-sm max-h-[92vh] overflow-y-auto bg-[#0f172a] border-2 border-white shadow-[6px_6px_0px_0px_#06b6d4] p-5 sm:p-6">
            <h2 className="font-display text-2xl font-bold uppercase text-white">Run Paused</h2>
            <p className="mt-1 text-xs font-bold text-cyan-300 tabular-nums">
              Score {hud.score.toLocaleString()} · {hud.distance} m · {hud.runCoins} Coins
            </p>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.resumeRun()}
                className="flex items-center justify-center gap-2 w-full bg-cyan-400 hover:bg-cyan-300 border-2 border-black shadow-[3px_3px_0px_0px_#facc15] py-2.5 font-display text-sm font-bold uppercase text-black cursor-pointer"
              >
                <Play className="w-4 h-4 fill-black" />
                Resume Run
              </button>
              <button
                type="button"
                onClick={handleStartRun}
                className="flex items-center justify-center gap-2 w-full bg-amber-400 text-black hover:bg-amber-300 border-2 border-black shadow-[3px_3px_0px_0px_#f97316] py-2.5 font-display text-sm font-bold uppercase cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Restart
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.returnToMenu()}
                className="flex items-center justify-center gap-2 w-full bg-[#1e293b] hover:bg-slate-700 border-2 border-white/70 py-2.5 text-sm font-bold uppercase text-white cursor-pointer"
              >
                <Home className="w-4 h-4 text-cyan-400" />
                Station Overview
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex items-center justify-center gap-2 w-full bg-black hover:bg-slate-900 border-2 border-white/50 py-2.5 text-sm font-bold uppercase text-slate-300 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Showroom
              </button>
            </div>
          </div>
        </div>
      )}

      {hud.phase === 'gameover' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[92vh] overflow-y-auto bg-[#0f172a] border-2 border-white shadow-[6px_6px_0px_0px_#06b6d4] p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold uppercase text-white">Run Complete</h2>
              {hud.isNewRecord && (
                <span className="bg-emerald-400 border-2 border-black px-2 py-0.5 font-display text-xs font-bold uppercase text-black">
                  New Best
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2.5 border-y-2 border-white/20 py-4">
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Score</div>
                <div className="mt-0.5 font-display text-xl font-bold text-white tabular-nums">
                  {(lastRunSummary?.score ?? hud.score).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Distance</div>
                <div className="mt-0.5 font-display text-xl font-bold text-cyan-300 tabular-nums">
                  {lastRunSummary?.distance ?? hud.distance} m
                </div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-slate-400">Coins</div>
                <div className="mt-0.5 font-display text-xl font-bold text-yellow-400 tabular-nums">
                  +{lastRunSummary?.coins ?? hud.runCoins}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-xs font-bold text-slate-300 tabular-nums">
              <span>All-Time Best: {progress.highScore.toLocaleString()}</span>
              <span className="text-amber-300">Bank: {progress.coins.toLocaleString()} Coins</span>
            </div>

            <div className="mt-5 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleStartRun}
                className="flex-1 flex items-center justify-center gap-2 bg-cyan-400 hover:bg-cyan-300 border-2 border-black shadow-[3px_3px_0px_0px_#facc15] py-2.5 font-display text-sm font-bold uppercase text-black cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Run Again
              </button>
              <button
                type="button"
                onClick={onOpenArmory}
                className="flex-1 flex items-center justify-center gap-2 bg-amber-400 text-black hover:bg-amber-300 border-2 border-black shadow-[3px_3px_0px_0px_#f97316] py-2.5 font-display text-sm font-bold uppercase cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
                Armory
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
