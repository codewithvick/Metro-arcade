import {ArrowLeft, Coins, Play, RotateCcw, Trophy} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {soundFX} from '../game/sound';

interface NeonBreakerProps {
  bestScore: number;
  coins: number;
  onFinishRun: (score: number, coinsEarned: number) => void;
  onExit: () => void;
}

export function NeonBreaker({bestScore, coins, onFinishRun, onExit}: NeonBreakerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [stats, setStats] = useState({score: 0, lives: 3, level: 1});
  const startRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 760;
    const H = 500;
    canvas.width = W;
    canvas.height = H;

    let paddleX = W / 2;
    let paddleW = 112;
    let wideTimer = 0;
    let running = false;
    let score = 0;
    let lives = 3;
    let level = 1;

    const balls: Array<{x: number; y: number; vx: number; vy: number}> = [];
    const bricks: Array<{x: number; y: number; w: number; h: number; hp: number; color: string}> = [];
    const drops: Array<{x: number; y: number; kind: 'wide' | 'multi'}> = [];

    const keys = {left: false, right: false};
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      paddleX = ((e.clientX - rect.left) / rect.width) * W;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointerMove);

    const buildLevel = (lvl: number) => {
      bricks.length = 0;
      const colors = ['#ec4899', '#f59e0b', '#06b6d4', '#10b981', '#a855f7'];
      const rows = Math.min(7, 4 + lvl);
      const cols = 10;
      const bw = (W - 80) / cols;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          bricks.push({
            x: 40 + c * bw + 3,
            y: 52 + r * 28,
            w: bw - 6,
            h: 20,
            hp: r === 0 && lvl > 1 ? 2 : 1,
            color: colors[r % colors.length],
          });
        }
      }
      balls.length = 0;
      balls.push({x: paddleX, y: H - 52, vx: 210, vy: -290 - lvl * 20});
    };

    const startGame = () => {
      score = 0;
      lives = 3;
      level = 1;
      wideTimer = 0;
      paddleW = 112;
      drops.length = 0;
      buildLevel(1);
      running = true;
      setPhase('playing');
    };
    startRef.current = startGame;

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.04);
      last = now;

      ctx.fillStyle = '#090e1a';
      ctx.fillRect(0, 0, W, H);

      if (running) {
        if (keys.left) paddleX -= 460 * dt;
        if (keys.right) paddleX += 460 * dt;
        if (wideTimer > 0) {
          wideTimer -= dt;
          paddleW = 168;
        } else {
          paddleW = 112;
        }
        paddleX = Math.max(paddleW / 2 + 8, Math.min(W - paddleW / 2 - 8, paddleX));

        // Drops
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i];
          d.y += 160 * dt;
          ctx.fillStyle = d.kind === 'wide' ? '#38bdf8' : '#f59e0b';
          ctx.fillRect(d.x - 10, d.y - 6, 20, 12);
          if (Math.abs(d.x - paddleX) < paddleW / 2 + 10 && Math.abs(d.y - (H - 30)) < 16) {
            if (d.kind === 'wide') wideTimer = 10;
            else if (balls.length > 0) {
              const b0 = balls[0];
              balls.push({x: b0.x, y: b0.y, vx: -b0.vx, vy: b0.vy});
            }
            soundFX.playPowerUp();
            drops.splice(i, 1);
          } else if (d.y > H) {
            drops.splice(i, 1);
          }
        }

        // Balls
        for (let i = balls.length - 1; i >= 0; i--) {
          const b = balls[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          if (b.x < 8) {
            b.x = 8;
            b.vx = Math.abs(b.vx);
          }
          if (b.x > W - 8) {
            b.x = W - 8;
            b.vx = -Math.abs(b.vx);
          }
          if (b.y < 8) {
            b.y = 8;
            b.vy = Math.abs(b.vy);
          }

          // Paddle bounce
          if (
            b.vy > 0 &&
            b.y >= H - 38 &&
            b.y <= H - 20 &&
            Math.abs(b.x - paddleX) <= paddleW / 2 + 6
          ) {
            const offset = (b.x - paddleX) / (paddleW / 2);
            const speed = Math.hypot(b.vx, b.vy);
            const angle = offset * (Math.PI / 3);
            b.vx = Math.sin(angle) * speed;
            b.vy = -Math.cos(angle) * speed;
            soundFX.playLaneSwitch();
          }

          // Brick collision
          for (let j = bricks.length - 1; j >= 0; j--) {
            const br = bricks[j];
            if (b.x + 7 > br.x && b.x - 7 < br.x + br.w && b.y + 7 > br.y && b.y - 7 < br.y + br.h) {
              b.vy = -b.vy;
              br.hp -= 1;
              if (br.hp <= 0) {
                score += 40;
                if (Math.random() < 0.16) {
                  drops.push({
                    x: br.x + br.w / 2,
                    y: br.y + br.h / 2,
                    kind: Math.random() < 0.5 ? 'wide' : 'multi',
                  });
                }
                bricks.splice(j, 1);
                soundFX.playCoin();
              } else {
                soundFX.playTone(380, 0.05);
              }
              break;
            }
          }

          if (b.y > H + 12) {
            balls.splice(i, 1);
          } else {
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.arc(b.x, b.y, 7, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (balls.length === 0) {
          lives -= 1;
          soundFX.playCrash();
          if (lives <= 0) {
            running = false;
            setPhase('gameover');
            onFinishRun(score, Math.max(5, Math.floor(score / 35)));
          } else {
            balls.push({x: paddleX, y: H - 52, vx: 210, vy: -290});
          }
        }

        if (running && bricks.length === 0) {
          level += 1;
          score += 300;
          buildLevel(level);
          soundFX.playUnlock();
        }

        setStats({score, lives, level});
      }

      // Draw bricks & paddle
      for (const br of bricks) {
        ctx.fillStyle = br.hp > 1 ? '#e2e8f0' : br.color;
        ctx.fillRect(br.x, br.y, br.w, br.h);
      }
      ctx.fillStyle = wideTimer > 0 ? '#38bdf8' : '#f59e0b';
      ctx.fillRect(paddleX - paddleW / 2, H - 32, paddleW, 12);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointermove', onPointerMove);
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
          <span className="text-white">Score: {stats.score}</span>
          <span className="text-cyan-300">Stage {stats.level}</span>
          <span className="text-rose-400">Lives {stats.lives}</span>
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

      <div className="relative w-full max-w-4xl aspect-[760/500] rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full" />

        {phase === 'menu' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/85 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Hexa Core Breaker</h2>
            <p className="mt-2 text-sm text-slate-300 max-w-md">
              Move the deflector with your pointer or Left/Right arrows. Catch cyan Wide-Paddle and amber Multi-Ball cores.
            </p>
            <button
              type="button"
              onClick={() => startRef.current?.()}
              className="mt-5 flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              Start Breaker
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/88 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Stage Over</h2>
            <p className="mt-2 text-sm text-slate-300 tabular-nums">
              Final Score {stats.score} · +{Math.max(5, Math.floor(stats.score / 35))} Coins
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
