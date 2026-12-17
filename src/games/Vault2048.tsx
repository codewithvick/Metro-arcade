import {ArrowLeft, Coins, RotateCcw, Trophy, Undo2} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {soundFX} from '../game/sound';

type Board = number[][];

function emptyBoard(): Board {
  return Array.from({length: 4}, () => [0, 0, 0, 0]);
}

function addRandomTile(board: Board): Board {
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return board;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  const next = board.map((row) => [...row]);
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function initBoard(): Board {
  return addRandomTile(addRandomTile(emptyBoard()));
}

function slideRowLeft(row: number[]): {row: number[]; gained: number; moved: boolean} {
  const nonZero = row.filter((v) => v !== 0);
  const out: number[] = [];
  let gained = 0;
  for (let i = 0; i < nonZero.length; i++) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const merged = nonZero[i] * 2;
      out.push(merged);
      gained += merged;
      i++;
    } else {
      out.push(nonZero[i]);
    }
  }
  while (out.length < 4) out.push(0);
  const moved = out.some((v, idx) => v !== row[idx]);
  return {row: out, gained, moved};
}

function rotateCW(board: Board): Board {
  const next = emptyBoard();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      next[c][3 - r] = board[r][c];
    }
  }
  return next;
}

function canMove(board: Board): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
    }
  }
  return false;
}

const TILE_COLORS: Record<number, string> = {
  0: 'bg-slate-950 text-transparent border-slate-800',
  2: 'bg-slate-800 text-slate-100 border-slate-700',
  4: 'bg-slate-700 text-white border-slate-600',
  8: 'bg-amber-600 text-white border-amber-500',
  16: 'bg-orange-600 text-white border-orange-500',
  32: 'bg-rose-600 text-white border-rose-500',
  64: 'bg-red-600 text-white border-red-400',
  128: 'bg-cyan-600 text-white border-cyan-400',
  256: 'bg-blue-600 text-white border-blue-400',
  512: 'bg-indigo-600 text-white border-indigo-400',
  1024: 'bg-purple-600 text-white border-purple-400',
  2048: 'bg-amber-400 text-slate-950 border-amber-200',
};

interface Vault2048Props {
  bestScore: number;
  coins: number;
  onFinishRun: (score: number, coinsEarned: number) => void;
  onExit: () => void;
}

export function Vault2048({bestScore, coins, onFinishRun, onExit}: Vault2048Props) {
  const [board, setBoard] = useState<Board>(() => initBoard());
  const [prevState, setPrevState] = useState<{board: Board; score: number} | null>(null);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const touchRef = useRef<{x: number; y: number} | null>(null);

  const move = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (gameOver) return;
      let b = board.map((r) => [...r]);
      const rotations = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
      for (let i = 0; i < rotations; i++) b = rotateCW(b);

      let anyMoved = false;
      let gainedTotal = 0;
      const slid = b.map((row) => {
        const res = slideRowLeft(row);
        if (res.moved) anyMoved = true;
        gainedTotal += res.gained;
        return res.row;
      });

      if (!anyMoved) return;
      let restored = slid;
      for (let i = 0; i < (4 - rotations) % 4; i++) restored = rotateCW(restored);

      const withTile = addRandomTile(restored);
      const nextScore = score + gainedTotal;
      setPrevState({board, score});
      setBoard(withTile);
      setScore(nextScore);

      if (gainedTotal > 0) soundFX.playCoin();
      else soundFX.playLaneSwitch();

      if (!canMove(withTile)) {
        setGameOver(true);
        soundFX.playCrash();
        onFinishRun(nextScore, Math.max(5, Math.floor(nextScore / 150)));
      }
    },
    [board, gameOver, onFinishRun, score],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        move('left');
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        move('right');
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        move('up');
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        move('down');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [move]);

  const restart = () => {
    if (score > 0 && !gameOver) {
      onFinishRun(score, Math.floor(score / 200));
    }
    setBoard(initBoard());
    setPrevState(null);
    setScore(0);
    setGameOver(false);
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#0b1020] p-4">
      <div className="w-full max-w-md flex items-center justify-between gap-3 mb-4">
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

      <div
        className="w-full max-w-md rounded-xl bg-slate-900 border border-slate-800 p-4 shadow-2xl"
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchRef.current = {x: t.clientX, y: t.clientY};
        }}
        onTouchEnd={(e) => {
          const start = touchRef.current;
          const t = e.changedTouches[0];
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) {
            if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
            else move(dy > 0 ? 'down' : 'up');
          }
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Vault 2048</h2>
            <p className="text-xs text-slate-400">Merge matching hex-cells with Arrows or Swipe.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!prevState || gameOver}
              onClick={() => {
                if (prevState) {
                  setBoard(prevState.board);
                  setScore(prevState.score);
                  setPrevState(null);
                }
              }}
              className="flex items-center gap-1 rounded-md bg-slate-800 hover:bg-slate-700 disabled:opacity-40 px-2.5 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Undo
            </button>
            <button
              type="button"
              onClick={restart}
              className="flex items-center gap-1 rounded-md bg-amber-500 hover:bg-amber-400 px-2.5 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-2 bg-slate-950 p-2.5 rounded-lg border border-slate-800">
          {board.map((row, r) =>
            row.map((val, c) => (
              <div
                key={`${r}-${c}`}
                className={`aspect-square rounded-md border flex items-center justify-center font-display text-2xl font-bold tabular-nums ${
                  TILE_COLORS[val] || 'bg-amber-300 text-slate-950 border-amber-100'
                }`}
              >
                {val > 0 ? val : ''}
              </div>
            )),
          )}
        </div>

        {gameOver && (
          <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-950 border border-amber-500/60 p-3">
            <span className="text-xs font-semibold text-amber-300 tabular-nums">
              No Moves Left · Final Score {score}
            </span>
            <button
              type="button"
              onClick={restart}
              className="rounded-md bg-amber-500 hover:bg-amber-400 px-4 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
            >
              Play Again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
