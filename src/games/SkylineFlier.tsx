import {ArrowLeft, Coins, Play, RotateCcw, Trophy} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {soundFX} from '../game/sound';

interface SkylineFlierProps {
  bestScore: number;
  coins: number;
  onFinishRun: (score: number, coinsEarned: number) => void;
  onExit: () => void;
}

export function SkylineFlier({bestScore, coins, onFinishRun, onExit}: SkylineFlierProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [score, setScore] = useState(0);
  const startRef = useRef<(() => void) | null>(null);
  const thrustRef = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 760;
    const H = 460;
    canvas.width = W;
    canvas.height = H;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        thrustRef.current = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        thrustRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let running = false;
    let py = H / 2;
    let vy = 0;
    let pts = 0;
    let spawnTimer = 0;
    const gates: Array<{x: number; gapY: number; gapH: number; passed: boolean}> = [];
    const rings: Array<{x: number; y: number; collected: boolean}> = [];

    const startGame = () => {
      py = H / 2;
      vy = 0;
      pts = 0;
      spawnTimer = 0.4;
      gates.length = 0;
      rings.length = 0;
      running = true;
      setScore(0);
      setPhase('playing');
    };
    startRef.current = startGame;

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;

      ctx.fillStyle = '#0a1224';
      ctx.fillRect(0, 0, W, H);

      // Skyline silhouette
      ctx.fillStyle = '#131d36';
      for (let i = 0; i < 12; i++) {
        const bh = 80 + ((i * 53) % 140);
        ctx.fillRect(i * 68, H - bh, 58, bh);
      }

      if (running) {
        if (thrustRef.current) {
          vy -= 1150 * dt;
        } else {
          vy += 880 * dt;
        }
        vy = Math.max(-380, Math.min(420, vy));
        py += vy * dt;

        pts += dt * 15;
        spawnTimer -= dt;
        if (spawnTimer <= 0) {
          spawnTimer = 1.35;
          const gapH = Math.max(125, 165 - pts * 0.06);
          const gapY = 70 + Math.random() * (H - 140 - gapH);
          gates.push({x: W + 40, gapY, gapH, passed: false});
          rings.push({x: W + 40, y: gapY + gapH / 2, collected: false});
        }

        const speed = Math.min(340, 220 + pts * 0.12);
        for (let i = gates.length - 1; i >= 0; i--) {
          const g = gates[i];
          g.x -= speed * dt;
          ctx.fillStyle = '#334155';
          ctx.fillRect(g.x - 18, 0, 36, g.gapY);
          ctx.fillRect(g.x - 18, g.gapY + g.gapH, 36, H - (g.gapY + g.gapH));
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(g.x - 20, g.gapY - 6, 40, 6);
          ctx.fillRect(g.x - 20, g.gapY + g.gapH, 40, 6);

          if (Math.abs(140 - g.x) < 28 && (py - 12 < g.gapY || py + 12 > g.gapY + g.gapH)) {
            running = false;
            const finalS = Math.floor(pts);
            setScore(finalS);
            setPhase('gameover');
            soundFX.playCrash();
            onFinishRun(finalS, Math.max(4, Math.floor(finalS / 25)));
          }
          if (!g.passed && g.x < 140) {
            g.passed = true;
            pts += 25;
            soundFX.playLaneSwitch();
          }
          if (g.x < -50) gates.splice(i, 1);
        }

        for (let i = rings.length - 1; i >= 0; i--) {
          const r = rings[i];
          r.x -= speed * dt;
          if (!r.collected && Math.hypot(140 - r.x, py - r.y) < 24) {
            r.collected = true;
            pts += 40;
            soundFX.playCoin();
          }
          if (!r.collected) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(r.x, r.y, 12, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (r.x < -40) rings.splice(i, 1);
        }

        if (py < 12 || py > H - 12) {
          running = false;
          const finalS = Math.floor(pts);
          setScore(finalS);
          setPhase('gameover');
          soundFX.playCrash();
          onFinishRun(finalS, Math.max(4, Math.floor(finalS / 25)));
        }

        setScore(Math.floor(pts));
      }

      // Draw Jetpack Flier
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(140, py, 13, 0, Math.PI * 2);
      ctx.fill();
      if (thrustRef.current && running) {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(132, py + 8);
        ctx.lineTo(126, py + 28);
        ctx.lineTo(140, py + 12);
        ctx.fill();
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onFinishRun]);

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#0b1020] p-4">
      <div className="w-full max-w-4xl flex items-center justify-between gap-4 mb-3">
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Arcade Hub
        </button>
        <div className="flex items-center gap-4 text-xs font-semibold tabular-nums">
          <span className="text-white">Score: {score}</span>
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

      <div
        className="relative w-full max-w-4xl aspect-[760/460] rounded-xl overflow-hidden border border-slate-800 bg-slate-950"
        onPointerDown={() => (thrustRef.current = true)}
        onPointerUp={() => (thrustRef.current = false)}
        onPointerLeave={() => (thrustRef.current = false)}
      >
        <canvas ref={canvasRef} className="w-full h-full" />

        {phase === 'menu' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/85 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Skyline Flier</h2>
            <p className="mt-2 text-sm text-slate-300 max-w-md">
              Hold Space, Up Arrow, or Press & Hold anywhere to fire your jetpack thrusters through the steel girders.
            </p>
            <button
              type="button"
              onClick={() => startRef.current?.()}
              className="mt-5 flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              Launch Jetpack
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/88 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Flight Ended</h2>
            <p className="mt-2 text-sm text-slate-300 tabular-nums">
              Score {score} · +{Math.max(4, Math.floor(score / 25))} Coins
            </p>
            <button
              type="button"
              onClick={() => startRef.current?.()}
              className="mt-5 flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Fly Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
