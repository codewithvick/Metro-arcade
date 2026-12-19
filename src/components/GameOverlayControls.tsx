import {ArrowLeft, Home, Play, RotateCcw} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {soundFX} from '../game/sound';

export type CountdownStep = 3 | 2 | 1 | 'GO' | null;

export function useGameCountdown() {
  const [step, setStep] = useState<CountdownStep>(null);
  const timersRef = useRef<number[]>([]);
  const stepRef = useRef<CountdownStep>(null);

  const cancel = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    stepRef.current = null;
    setStep(null);
  }, []);

  const start = useCallback(
    (onGo: () => void, options?: {onStart?: () => void}) => {
      cancel();
      options?.onStart?.();

      const setBoth = (val: CountdownStep) => {
        stepRef.current = val;
        setStep(val);
      };

      setBoth(3);
      soundFX.playTone(440, 0.14, 'triangle');

      timersRef.current.push(
        window.setTimeout(() => {
          setBoth(2);
          soundFX.playTone(440, 0.14, 'triangle');
        }, 720),
      );
      timersRef.current.push(
        window.setTimeout(() => {
          setBoth(1);
          soundFX.playTone(554.37, 0.15, 'triangle');
        }, 1440),
      );
      timersRef.current.push(
        window.setTimeout(() => {
          setBoth('GO');
          soundFX.playTone(880, 0.28, 'sine');
          onGo();
        }, 2160),
      );
      timersRef.current.push(
        window.setTimeout(() => {
          setBoth(null);
          timersRef.current = [];
        }, 2680),
      );
    },
    [cancel],
  );

  useEffect(() => cancel, [cancel]);

  return {
    countdownStep: step,
    isCountingDown: step !== null && step !== 'GO',
    isShowingGo: step === 'GO',
    countdownStepRef: stepRef,
    startCountdown: start,
    cancelCountdown: cancel,
  };
}

interface CountdownOverlayProps {
  step: CountdownStep;
  label?: string;
  accentGradient?: string;
}

export function CountdownOverlay({
  step,
  label = 'Get Ready',
  accentGradient = 'from-cyan-400 via-sky-500 to-blue-600',
}: CountdownOverlayProps) {
  if (step === null) return null;
  const isGo = step === 'GO';

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-40 flex items-center justify-center transition-opacity duration-200 ${
        isGo ? 'bg-transparent' : 'bg-slate-950/32 backdrop-blur-[3px]'
      }`}
    >
      <div
        key={String(step)}
        className="flex flex-col items-center gap-3 animate-[countdownPop_0.42s_cubic-bezier(0.22,1,0.36,1)]"
      >
        {!isGo && (
          <div className="rounded-full bg-slate-950/60 backdrop-blur-md border border-white/25 px-4 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-sky-100 shadow-lg">
            {label}
          </div>
        )}
        <div
          className={`relative flex items-center justify-center rounded-full border border-white/35 bg-slate-950/55 backdrop-blur-xl shadow-[0_24px_80px_rgba(2,6,23,0.55)] ${
            isGo
              ? 'w-36 h-36 sm:w-44 sm:h-44 [@media(max-height:500px)]:w-28 [@media(max-height:500px)]:h-28'
              : 'w-28 h-28 sm:w-36 sm:h-36 [@media(max-height:500px)]:w-24 [@media(max-height:500px)]:h-24'
          }`}
        >
          <div
            className={`absolute inset-1.5 rounded-full bg-gradient-to-br ${accentGradient} ${
              isGo ? 'opacity-90' : 'opacity-25'
            } transition-opacity`}
          />
          <span
            className={`relative font-black tracking-tight text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.4)] tabular-nums ${
              isGo
                ? 'text-5xl sm:text-6xl [@media(max-height:500px)]:text-4xl'
                : 'text-6xl sm:text-7xl [@media(max-height:500px)]:text-5xl'
            }`}
          >
            {isGo ? 'GO!' : step}
          </span>
        </div>
      </div>
    </div>
  );
}

interface PauseStat {
  label: string;
  value: string;
}

interface PauseModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  stats?: PauseStat[];
  accentGradient?: string;
  menuLabel?: string;
  onResume: () => void;
  onRestart: () => void;
  onMenu?: () => void;
  onExit: () => void;
}

export function PauseModal({
  open,
  title = 'Paused',
  subtitle,
  stats,
  accentGradient = 'from-sky-400 to-blue-600',
  menuLabel = 'Overview',
  onResume,
  onRestart,
  onMenu,
  onExit,
}: PauseModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/62 backdrop-blur-md p-3 sm:p-4 safe-p">
      <div className="w-full max-w-sm max-h-[92dvh] overflow-y-auto rounded-3xl bg-slate-900/86 backdrop-blur-xl border border-white/20 shadow-[0_24px_80px_rgba(2,6,23,0.6)] p-5 sm:p-6 text-white">
        <div className="text-center">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300">
            Game Paused
          </div>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-white">{title}</h2>
          {subtitle && <p className="mt-1 text-xs text-slate-300">{subtitle}</p>}
        </div>

        {stats && stats.length > 0 && (
          <div
            className={`mt-4 grid gap-2 rounded-2xl bg-white/[0.06] border border-white/10 p-3 text-center tabular-nums ${
              stats.length === 2 ? 'grid-cols-2' : 'grid-cols-3'
            }`}
          >
            {stats.map((s) => (
              <div key={s.label} className="min-w-0">
                <div className="text-[10px] font-medium text-slate-400 truncate">{s.label}</div>
                <div className="mt-0.5 text-sm sm:text-base font-bold text-white truncate">
                  {s.value}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className={`flex items-center justify-center gap-2 w-full rounded-full bg-gradient-to-r ${accentGradient} shadow-lg shadow-sky-500/25 py-3 text-sm font-bold text-white hover:scale-[1.02] active:scale-[0.98] transition cursor-pointer`}
          >
            <Play className="w-4 h-4 fill-white" />
            Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex items-center justify-center gap-2 w-full rounded-full bg-white/12 hover:bg-white/20 border border-white/15 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Restart
          </button>
          {onMenu && (
            <button
              type="button"
              onClick={onMenu}
              className="flex items-center justify-center gap-2 w-full rounded-full bg-white/10 hover:bg-white/18 border border-white/15 py-2.5 text-sm font-semibold text-white transition cursor-pointer"
            >
              <Home className="w-4 h-4 text-sky-300" />
              {menuLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onExit}
            className="flex items-center justify-center gap-2 w-full rounded-full bg-white/5 hover:bg-white/12 border border-white/10 py-2.5 text-sm font-medium text-slate-300 transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Hub
          </button>
        </div>

        <p className="mt-3 text-center text-[11px] text-slate-400 hidden sm:block">
          Press P or Esc to resume
        </p>
      </div>
    </div>
  );
}
