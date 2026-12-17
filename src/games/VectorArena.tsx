import {ArrowLeft, Coins, Play, RotateCcw, Trophy} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {soundFX} from '../game/sound';

interface VectorArenaProps {
  bestScore: number;
  coins: number;
  onFinishRun: (score: number, coinsEarned: number) => void;
  onExit: () => void;
}

export function VectorArena({bestScore, coins, onFinishRun, onExit}: VectorArenaProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [stats, setStats] = useState({score: 0, wave: 1, hp: 100, coinsEarned: 0});
  const startRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 800;
    const H = 520;
    canvas.width = W;
    canvas.height = H;

    const keys = {up: false, down: false, left: false, right: false, dash: false};
    const pointer = {x: W / 2, y: H / 3, active: false};

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = true;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = true;
      if (e.code === 'Space' || e.code === 'ShiftLeft') keys.dash = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') keys.up = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') keys.down = false;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') keys.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') keys.right = false;
      if (e.code === 'Space' || e.code === 'ShiftLeft') keys.dash = false;
    };
    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * W;
      pointer.y = ((e.clientY - rect.top) / rect.height) * H;
      pointer.active = true;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointermove', onPointerMove);

    let running = false;
    let px = W / 2;
    let py = H / 2;
    let hp = 100;
    let score = 0;
    let wave = 1;
    let fireCooldown = 0;
    let dashCooldown = 0;
    let invuln = 0;

    const bullets: Array<{x: number; y: number; vx: number; vy: number}> = [];
    const enemies: Array<{x: number; y: number; r: number; hp: number; speed: number; color: string}> = [];
    const particles: Array<{x: number; y: number; vx: number; vy: number; life: number; color: string}> = [];

    const spawnWave = (wNum: number) => {
      const count = 5 + wNum * 3;
      for (let i = 0; i < count; i++) {
        const edge = Math.floor(Math.random() * 4);
        const x = edge === 0 ? 0 : edge === 1 ? W : Math.random() * W;
        const y = edge === 2 ? 0 : edge === 3 ? H : Math.random() * H;
        const heavy = i % 5 === 0 && wNum > 1;
        enemies.push({
          x,
          y,
          r: heavy ? 18 : 12,
          hp: heavy ? 3 : 1,
          speed: (heavy ? 72 : 105) + wNum * 8,
          color: heavy ? '#f97316' : '#ec4899',
        });
      }
    };

    const startGame = () => {
      px = W / 2;
      py = H / 2;
      hp = 100;
      score = 0;
      wave = 1;
      fireCooldown = 0;
      dashCooldown = 0;
      invuln = 0;
      bullets.length = 0;
      enemies.length = 0;
      particles.length = 0;
      spawnWave(1);
      running = true;
      setPhase('playing');
      setStats({score: 0, wave: 1, hp: 100, coinsEarned: 0});
    };
    startRef.current = startGame;

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      ctx.fillStyle = '#090e1a';
      ctx.fillRect(0, 0, W, H);

      // Subtle arena grid
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
        ctx.stroke();
      }
      for (let y = 0; y <= H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }

      if (running) {
        let mx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        let my = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
        const len = Math.hypot(mx, my);
        if (len > 0) {
          mx /= len;
          my /= len;
        }

        if (dashCooldown > 0) dashCooldown -= dt;
        if (invuln > 0) invuln -= dt;

        let moveSpeed = 240;
        if (keys.dash && dashCooldown <= 0 && len > 0) {
          moveSpeed = 880;
          dashCooldown = 1.1;
          invuln = 0.25;
          soundFX.playLaneSwitch();
        }
        px = Math.max(20, Math.min(W - 20, px + mx * moveSpeed * dt));
        py = Math.max(20, Math.min(H - 20, py + my * moveSpeed * dt));

        // Aim toward pointer or nearest enemy
        let aimAngle = -Math.PI / 2;
        if (pointer.active) {
          aimAngle = Math.atan2(pointer.y - py, pointer.x - px);
        } else if (enemies.length > 0) {
          let best = enemies[0];
          let bestD = Infinity;
          for (const en of enemies) {
            const d = (en.x - px) ** 2 + (en.y - py) ** 2;
            if (d < bestD) {
              bestD = d;
              best = en;
            }
          }
          aimAngle = Math.atan2(best.y - py, best.x - px);
        }

        fireCooldown -= dt;
        if (fireCooldown <= 0) {
          fireCooldown = Math.max(0.11, 0.22 - wave * 0.012);
          bullets.push({
            x: px + Math.cos(aimAngle) * 16,
            y: py + Math.sin(aimAngle) * 16,
            vx: Math.cos(aimAngle) * 520,
            vy: Math.sin(aimAngle) * 520,
          });
          soundFX.playTone(620, 0.04, 'triangle');
        }

        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < 0 || b.x > W || b.y < 0 || b.y > H) {
            bullets.splice(i, 1);
            continue;
          }
          ctx.fillStyle = '#38bdf8';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }

        for (let i = enemies.length - 1; i >= 0; i--) {
          const en = enemies[i];
          const ang = Math.atan2(py - en.y, px - en.x);
          en.x += Math.cos(ang) * en.speed * dt;
          en.y += Math.sin(ang) * en.speed * dt;

          // Bullet hits
          let destroyed = false;
          for (let j = bullets.length - 1; j >= 0; j--) {
            const b = bullets[j];
            if (Math.hypot(b.x - en.x, b.y - en.y) < en.r + 5) {
              bullets.splice(j, 1);
              en.hp -= 1;
              if (en.hp <= 0) {
                score += 50;
                for (let k = 0; k < 8; k++) {
                  const a = Math.random() * Math.PI * 2;
                  particles.push({
                    x: en.x,
                    y: en.y,
                    vx: Math.cos(a) * (60 + Math.random() * 120),
                    vy: Math.sin(a) * (60 + Math.random() * 120),
                    life: 0.35,
                    color: en.color,
                  });
                }
                enemies.splice(i, 1);
                destroyed = true;
                soundFX.playCoin();
                break;
              }
            }
          }
          if (destroyed) continue;

          // Player hit
          if (invuln <= 0 && Math.hypot(en.x - px, en.y - py) < en.r + 14) {
            hp = Math.max(0, hp - 25);
            invuln = 0.8;
            enemies.splice(i, 1);
            soundFX.playCrash();
            if (hp <= 0) {
              running = false;
              const coinsEarned = Math.max(5, Math.floor(score / 40));
              setPhase('gameover');
              setStats({score, wave, hp: 0, coinsEarned});
              onFinishRun(score, coinsEarned);
              break;
            }
            continue;
          }

          ctx.strokeStyle = en.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(en.x, en.y, en.r, 0, Math.PI * 2);
          ctx.stroke();
        }

        if (running && enemies.length === 0) {
          wave += 1;
          score += 200;
          spawnWave(wave);
          soundFX.playPowerUp();
        }

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i];
          p.life -= dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.life <= 0) {
            particles.splice(i, 1);
            continue;
          }
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
        }

        // Draw Player Ship
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(aimAngle);
        ctx.fillStyle = invuln > 0 ? '#fde047' : '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-12, -11);
        ctx.lineTo(-7, 0);
        ctx.lineTo(-12, 11);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        setStats({score, wave, hp, coinsEarned: Math.floor(score / 40)});
      }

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
          <span className="text-cyan-300">Wave {stats.wave}</span>
          <span className="text-emerald-400">Hull {stats.hp}%</span>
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

      <div className="relative w-full max-w-4xl aspect-[800/520] rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full" />

        {phase === 'menu' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/85 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Vector Drift Arena</h2>
            <p className="mt-2 text-sm text-slate-300 max-w-md">
              Move with WASD or Arrow Keys, aim with your pointer (or auto-target), and press Space to Dash through enemy waves.
            </p>
            <button
              type="button"
              onClick={() => startRef.current?.()}
              className="mt-5 flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              Deploy Ship
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/88 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Hull Breached</h2>
            <p className="mt-2 text-sm text-slate-300 tabular-nums">
              Score {stats.score} · Wave {stats.wave} · +{stats.coinsEarned} Coins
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
