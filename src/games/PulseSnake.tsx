import {ArrowLeft, Coins, Play, RotateCcw, Trophy} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {soundFX} from '../game/sound';

interface PulseSnakeProps {
  bestScore: number;
  coins: number;
  onFinishRun: (score: number, coinsEarned: number) => void;
  onExit: () => void;
}

export function PulseSnake({bestScore, coins, onFinishRun, onExit}: PulseSnakeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [phase, setPhase] = useState<'menu' | 'playing' | 'gameover'>('menu');
  const [score, setScore] = useState(0);
  const [wrapWalls, setWrapWalls] = useState(true);
  const wrapRef = useRef(true);
  const startRef = useRef<(() => void) | null>(null);
  const dirSetterRef = useRef<((dx: number, dy: number) => void) | null>(null);

  useEffect(() => {
    wrapRef.current = wrapWalls;
  }, [wrapWalls]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const COLS = 24;
    const ROWS = 24;
    const CELL = 22;
    canvas.width = COLS * CELL;
    canvas.height = ROWS * CELL;

    let running = false;
    let snake: Array<{x: number; y: number}> = [];
    let dir = {x: 1, y: 0};
    let nextDir = {x: 1, y: 0};
    let food = {x: 16, y: 12, gold: false};
    let pts = 0;
    let stepAcc = 0;
    let boost = false;

    const spawnFood = () => {
      let fx = 0;
      let fy = 0;
      do {
        fx = Math.floor(Math.random() * COLS);
        fy = Math.floor(Math.random() * ROWS);
      } while (snake.some((s) => s.x === fx && s.y === fy));
      food = {x: fx, y: fy, gold: Math.random() < 0.25};
    };

    const setDir = (dx: number, dy: number) => {
      if (dx !== -dir.x || dy !== -dir.y) {
        nextDir = {x: dx, y: dy};
      }
    };
    dirSetterRef.current = setDir;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        setDir(0, -1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        setDir(0, 1);
      } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        setDir(-1, 0);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        setDir(1, 0);
      } else if (e.code === 'ShiftLeft' || e.code === 'Space') {
        boost = true;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ShiftLeft' || e.code === 'Space') {
        boost = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const startGame = () => {
      snake = [
        {x: 8, y: 12},
        {x: 7, y: 12},
        {x: 6, y: 12},
      ];
      dir = {x: 1, y: 0};
      nextDir = {x: 1, y: 0};
      pts = 0;
      stepAcc = 0;
      spawnFood();
      running = true;
      setScore(0);
      setPhase('playing');
    };
    startRef.current = startGame;

    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      ctx.fillStyle = '#090e1a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
      for (let i = 0; i <= COLS; i++) {
        ctx.beginPath();
        ctx.moveTo(i * CELL, 0);
        ctx.lineTo(i * CELL, canvas.height);
        ctx.stroke();
      }
      for (let j = 0; j <= ROWS; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * CELL);
        ctx.lineTo(canvas.width, j * CELL);
        ctx.stroke();
      }

      if (running) {
        const stepTime = boost ? 0.055 : Math.max(0.07, 0.115 - snake.length * 0.0012);
        stepAcc += dt;
        if (stepAcc >= stepTime) {
          stepAcc -= stepTime;
          dir = nextDir;
          let nx = snake[0].x + dir.x;
          let ny = snake[0].y + dir.y;

          if (wrapRef.current) {
            nx = (nx + COLS) % COLS;
            ny = (ny + ROWS) % ROWS;
          } else if (nx < 0 || nx >= COLS || ny < 0 || ny >= ROWS) {
            running = false;
            setPhase('gameover');
            soundFX.playCrash();
            onFinishRun(pts, Math.max(4, Math.floor(pts / 40)));
          }

          if (running && snake.some((s) => s.x === nx && s.y === ny)) {
            running = false;
            setPhase('gameover');
            soundFX.playCrash();
            onFinishRun(pts, Math.max(4, Math.floor(pts / 40)));
          }

          if (running) {
            snake.unshift({x: nx, y: ny});
            if (nx === food.x && ny === food.y) {
              pts += food.gold ? 60 : 20;
              setScore(pts);
              soundFX.playCoin();
              spawnFood();
            } else {
              snake.pop();
            }
          }
        }
      }

      // Draw Food
      ctx.fillStyle = food.gold ? '#f59e0b' : '#ec4899';
      ctx.beginPath();
      ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.36, 0, Math.PI * 2);
      ctx.fill();

      // Draw Snake
      snake.forEach((seg, idx) => {
        ctx.fillStyle = idx === 0 ? '#38bdf8' : '#0284c7';
        ctx.fillRect(seg.x * CELL + 2, seg.y * CELL + 2, CELL - 4, CELL - 4);
      });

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
      <div className="w-full max-w-xl flex items-center justify-between gap-4 mb-3">
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Arcade Hub
        </button>

        <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
          <span className="text-white">Score {score}</span>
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

      <div className="relative w-full max-w-[528px] aspect-square rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
        <canvas ref={canvasRef} className="w-full h-full" />

        {phase === 'menu' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/85 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Pulse Snake DX</h2>
            <p className="mt-2 text-sm text-slate-300 max-w-sm">
              Steer with WASD or Arrows, hold Space for Turbo Boost, and collect pink & gold energy orbs.
            </p>
            <button
              type="button"
              onClick={() => setWrapWalls((w) => !w)}
              className="mt-3 rounded-lg bg-slate-800 border border-slate-700 px-3.5 py-1.5 text-xs font-semibold text-cyan-300 cursor-pointer"
            >
              Portal Walls: {wrapWalls ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => startRef.current?.()}
              className="mt-4 flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 px-6 py-2.5 font-display text-sm font-bold text-slate-950 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              Start Snake
            </button>
          </div>
        )}

        {phase === 'gameover' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0b1020]/88 p-6 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Circuit Broken</h2>
            <p className="mt-2 text-sm text-slate-300 tabular-nums">
              Score {score} · +{Math.max(4, Math.floor(score / 40))} Coins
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

      {/* Compact Mobile D-Pad */}
      {phase === 'playing' && (
        <div className="mt-3 flex sm:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => dirSetterRef.current?.(-1, 0)}
            className="w-11 h-11 rounded-lg bg-slate-800 border border-slate-700 font-bold text-white"
          >
            ◀
          </button>
          <button
            type="button"
            onClick={() => dirSetterRef.current?.(0, -1)}
            className="w-11 h-11 rounded-lg bg-slate-800 border border-slate-700 font-bold text-white"
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => dirSetterRef.current?.(0, 1)}
            className="w-11 h-11 rounded-lg bg-slate-800 border border-slate-700 font-bold text-white"
          >
            ▼
          </button>
          <button
            type="button"
            onClick={() => dirSetterRef.current?.(1, 0)}
            className="w-11 h-11 rounded-lg bg-slate-800 border border-slate-700 font-bold text-white"
          >
            ▶
          </button>
        </div>
      )}
    </div>
  );
}
