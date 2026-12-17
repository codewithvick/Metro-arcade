import {ArrowLeft, Coins, Play, RotateCcw, Trophy} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {soundFX} from '../game/sound';

interface ShadowTilesProps {
  bestScore: number;
  coins: number;
  onFinishRun: (score: number, coinsEarned: number) => void;
  onExit: () => void;
}

const LANE_FREQS = [329.63, 392.0, 440.0, 523.25];
const LANE_KEYS = ['KeyD', 'KeyF', 'KeyJ', 'KeyK'];
const LANE_LABELS = ['D', 'F', 'J', 'K'];
const LANE_COLORS = ['#06b6d4', '#ec4899', '#f59e0b', '#10b981'];

export function ShadowTiles({bestScore, coins, onFinishRun, onExit}: ShadowTilesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [stats, setStats] = useState({score: 0, combo: 0, lives: 5, feedback: ''});
  const startRef = useRef<(() => void) | null>(null);
  const hitLaneRef = useRef<((lane: number) => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 520;
    const H = 520;
    canvas.width = W;
    canvas.height = H;
    const hitY = H - 72;
    const laneW = W / 4;

    let running = false;
    let score = 0;
    let combo = 0;
    let lives = 5;
    let feedback = '';
    let fbTimer = 0;
    let spawnTimer = 0;
    let elapsed = 0;
    const laneFlash = [0, 0, 0, 0];

    const notes: Array<{lane: number; y: number; hit: boolean}> = [];

    const triggerLane = (lane: number) => {
      if (!running) return;
      laneFlash[lane] = 0.14;
      let hitIdx = -1;
      let bestDist = 52;
      for (let i = 0; i < notes.length; i++) {
        const n = notes[i];
        if (!n.hit && n.lane === lane) {
          const d = Math.abs(n.y - hitY);
          if (d < bestDist) {
            bestDist = d;
            hitIdx = i;
          }
        }
      }

      if (hitIdx >= 0) {
        notes[hitIdx].hit = true;
        combo += 1;
        const mult = 1 + Math.floor(combo / 8);
        const perfect = bestDist < 20;
        score += (perfect ? 100 : 60) * mult;
        feedback = perfect ? `PERFECT x${mult}` : `GOOD x${mult}`;
        fbTimer = 0.55;
        soundFX.playTone(LANE_FREQS[lane], 0.14, 'triangle');
      } else {
        combo = 0;
        feedback = 'MISS';
        fbTimer = 0.45;
        soundFX.playTone(130, 0.08, 'sawtooth');
      }
    };
    hitLaneRef.current = triggerLane;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const idx = LANE_KEYS.indexOf(e.code);
      if (idx >= 0) triggerLane(idx);
    };
    window.addEventListener('keydown', onKeyDown);

    const startGame = () => {
      score = 0;
      combo = 0;
      lives = 5;
      elapsed = 0;
      spawnTimer = 0.3;
      feedback = '';
      notes.length = 0;
      running = true;
      setPhase('playing');
      setStats({score: 0, combo: 0, lives: 5, feedback: ''});
    };
    startRef.current = startGame;

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      ctx.fillStyle = '#090e1a';
      ctx.fillRect(0, 0, W, H);

      // Lanes
      for (let i = 0; i < 4; i++) {
        if (laneFlash[i] > 0) {
          laneFlash[i] -= dt;
          ctx.fillStyle = 'rgba(255,255,255,0.08)';
          ctx.fillRect(i * laneW, 0, laneW, H);
        }
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
        ctx.beginPath();
        ctx.moveTo(i * laneW, 0);
        ctx.lineTo(i * laneW, H);
        ctx.stroke();

        // Hit receptor pad
        ctx.strokeStyle = LANE_COLORS[i];
        ctx.lineWidth = 3;
        ctx.strokeRect(i * laneW + 12, hitY - 14, laneW - 24, 28);
      }

      if (running) {
        elapsed += dt;
        const speed = Math.min(460, 230 + elapsed * 4.5);
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = Math.max(0.28, 0.56 - elapsed * 0.004);
          notes.push({lane: Math.floor(Math.random() * 4), y: -20, hit: false});
        }

        if (fbTimer > 0) {
          fbTimer -= dt;
          if (fbTimer <= 0) feedback = '';
        }

        for (let i = notes.length - 1; i >= 0; i--) {
          const n = notes[i];
          n.y += speed * dt;
          if (n.hit) {
            notes.splice(i, 1);
            continue;
          }
          if (n.y > H + 15) {
            notes.splice(i, 1);
            lives -= 1;
            combo = 0;
            feedback = 'DROPPED';
            fbTimer = 0.5;
            soundFX.playCrash();
            if (lives <= 0) {
              running = false;
              setPhase('gameover');
              onFinishRun(score, Math.max(5, Math.floor(score / 120)));
              break;
            }
            continue;
          }

          ctx.fillStyle = LANE_COLORS[n.lane];
          ctx.fillRect(n.lane * laneW + 14, n.y - 12, laneW - 28, 24);
        }

        setStats({score, combo, lives, feedback});
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onFinishRun]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#0b1020] p-4">
      <div className="w-full max-w-xl flex items-center justify-between gap-4 mb-3">
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Arcade Hub
        </button>
        <div className="flex items-center gap-4 text-xs font-semibold tabular-nums">
          <span className="text-white">Score: {stats.score}</span>
          <span className="text-cyan-300">Combo {stats.combo}</span>
          <span className="text-rose-400">HP {stats.lives}</span>
          <span className="flex items-center gap-1 text-amber-400">
            <Trophy className="w-3.5 h-3.5" />
            {bestScore}
          </span>
          <span className="flex items-center gap-1 text-amber-300">
            <Coins className="w-3.5 h-3.5" />
            {coins}
          </span>
        </div>
      </div>

      <div className="relative w-full max-w-[520px] aspect-square rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full" />

        {phase === 'playing' && (
          <>
            {stats.feedback && (
              <div className="pointer-events-none absolute top-6 left-1/2 -translate-x-1/2 font-display text-lg font-bold text-amber-300">
                {stats.feedback}
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 grid grid-cols-4 h-16">
              {LANE_LABELS.map((lbl, idx) => (
                <button
                  key={lbl}
                  type="button"
                  onPointerDown={() => hitLaneRef.current?.(idx)}
                  className="border-t border-slate-800 bg-slate-900/75 hover:bg-slate-800/80 font-display text-sm font-bold text-white cursor-pointer"
                >
                  {lbl}
                </button>
              ))}
            </div>
          </>
        )}

        {phase === 'menu' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/85 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Pulse Tiles</h2>
            <p className="mt-2 text-sm text-slate-300 max-w-sm">
              Hit falling synth beats using keys D, F, J, K or tap the 4 lane pads as notes cross the receptors.
            </p>
            <button
              type="button"
              onClick={() => startRef.current?.()}
              className="mt-5 flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              Start Track
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/88 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Track Complete</h2>
            <p className="mt-2 text-sm text-slate-300 tabular-nums">
              Score {stats.score} · +{Math.max(5, Math.floor(stats.score / 120))} Coins
            </p>
            <button
              type="button"
              onClick={() => startRef.current?.()}
              className="mt-5 flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
