import {ArrowLeft, Coins, RotateCcw, Trophy, Zap} from 'lucide-react';
import {useCallback, useMemo, useState} from 'react';
import {soundFX} from '../game/sound';

type PipeShape = 'straight' | 'corner' | 'tee' | 'cross';

interface Cell {
  shape: PipeShape;
  rot: number; // 0..3 (90deg steps)
  fixed?: boolean;
}

// Bitmask directions: 0=Top(1), 1=Right(2), 2=Bottom(4), 3=Left(8)
function getOpenings(shape: PipeShape, rot: number): [boolean, boolean, boolean, boolean] {
  const base: Record<PipeShape, [boolean, boolean, boolean, boolean]> = {
    straight: [true, false, true, false],
    corner: [true, true, false, false],
    tee: [true, true, false, true],
    cross: [true, true, true, true],
  };
  const b = base[shape];
  const r = ((rot % 4) + 4) % 4;
  return [
    b[(0 - r + 4) % 4],
    b[(1 - r + 4) % 4],
    b[(2 - r + 4) % 4],
    b[(3 - r + 4) % 4],
  ];
}

function generateGrid(size: number): Cell[][] {
  // Carve a guaranteed path from (0,0) to (size-1, size-1) then scramble rotations
  const grid: Cell[][] = Array.from({length: size}, () =>
    Array.from({length: size}, () => ({
      shape: (['straight', 'corner', 'tee'][Math.floor(Math.random() * 3)] as PipeShape),
      rot: Math.floor(Math.random() * 4),
    })),
  );

  // Build path coords
  const path: Array<[number, number]> = [[0, 0]];
  let r = 0;
  let c = 0;
  while (r < size - 1 || c < size - 1) {
    if (r === size - 1) c++;
    else if (c === size - 1) r++;
    else if (Math.random() < 0.5) c++;
    else r++;
    path.push([r, c]);
  }

  for (let i = 0; i < path.length; i++) {
    const [cr, cc] = path[i];
    const prev = i > 0 ? path[i - 1] : [cr, cc - 1];
    const next = i < path.length - 1 ? path[i + 1] : [cr, cc + 1];

    const dirs = [
      prev[0] < cr || next[0] < cr, // top
      prev[1] > cc || next[1] > cc, // right
      prev[0] > cr || next[0] > cr, // bottom
      prev[1] < cc || next[1] < cc, // left
    ];

    const isStraight = (dirs[0] && dirs[2]) || (dirs[1] && dirs[3]);
    grid[cr][cc] = {
      shape: isStraight ? 'straight' : 'corner',
      rot: Math.floor(Math.random() * 4),
    };
  }
  grid[0][0] = {shape: 'cross', rot: 0, fixed: true};
  grid[size - 1][size - 1] = {shape: 'cross', rot: 0, fixed: true};
  return grid;
}

interface CircuitMatchProps {
  bestScore: number;
  coins: number;
  onFinishRun: (score: number, coinsEarned: number) => void;
  onExit: () => void;
}

export function CircuitMatch({bestScore, coins, onFinishRun, onExit}: CircuitMatchProps) {
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(0);
  const size = level < 3 ? 5 : level < 6 ? 6 : 7;
  const [grid, setGrid] = useState<Cell[][]>(() => generateGrid(5));

  const {powered, solved} = useMemo(() => {
    const n = grid.length;
    const vis = Array.from({length: n}, () => Array(n).fill(false));
    const q: Array<[number, number]> = [[0, 0]];
    vis[0][0] = true;
    const dr = [-1, 0, 1, 0];
    const dc = [0, 1, 0, -1];
    const opp = [2, 3, 0, 1];

    while (q.length > 0) {
      const [r, c] = q.shift()!;
      const open = getOpenings(grid[r][c].shape, grid[r][c].rot);
      for (let d = 0; d < 4; d++) {
        if (!open[d]) continue;
        const nr = r + dr[d];
        const nc = c + dc[d];
        if (nr < 0 || nr >= n || nc < 0 || nc >= n || vis[nr][nc]) continue;
        const nOpen = getOpenings(grid[nr][nc].shape, grid[nr][nc].rot);
        if (nOpen[opp[d]]) {
          vis[nr][nc] = true;
          q.push([nr, nc]);
        }
      }
    }
    return {powered: vis, solved: vis[n - 1][n - 1]};
  }, [grid]);

  const rotateCell = useCallback(
    (r: number, c: number) => {
      if (solved) return;
      if (grid[r][c].fixed) return;
      soundFX.playLaneSwitch();
      setMoves((m) => m + 1);
      setGrid((prev) =>
        prev.map((row, ri) =>
          ri === r
            ? row.map((cell, ci) => (ci === c ? {...cell, rot: (cell.rot + 1) % 4} : cell))
            : row,
        ),
      );
    },
    [grid, solved],
  );

  const nextLevel = () => {
    const bonus = Math.max(100, 350 - moves * 8);
    const nextScore = score + bonus;
    const nextLvl = level + 1;
    const nextSize = nextLvl < 3 ? 5 : nextLvl < 6 ? 6 : 7;
    setScore(nextScore);
    setLevel(nextLvl);
    setMoves(0);
    setGrid(generateGrid(nextSize));
    soundFX.playUnlock();
    onFinishRun(nextScore, 25);
  };

  return (
    <div className="w-full h-full flex flex-col items-center justify-center bg-[#0b1020] p-4">
      <div className="w-full max-w-2xl flex items-center justify-between gap-4 mb-4">
        <button
          type="button"
          onClick={onExit}
          className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Arcade Hub
        </button>

        <div className="flex items-center gap-4 text-xs font-semibold tabular-nums">
          <span className="text-cyan-300">Grid {level}</span>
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

      <div className="w-full max-w-xl rounded-xl bg-slate-900 border border-slate-800 p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Circuit Flow</h2>
            <p className="text-xs text-slate-400">
              Click conduits to route Hextech power from Top-Left Source to Bottom-Right Core.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setMoves(0);
              setGrid(generateGrid(size));
            }}
            className="flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Grid
          </button>
        </div>

        <div
          className="grid gap-1.5 mx-auto"
          style={{gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, maxWidth: '420px'}}
        >
          {grid.map((row, r) =>
            row.map((cell, c) => {
              const isPow = powered[r][c];
              const isStart = r === 0 && c === 0;
              const isEnd = r === size - 1 && c === size - 1;
              const open = getOpenings(cell.shape, cell.rot);
              return (
                <button
                  key={`${r}-${c}`}
                  type="button"
                  onClick={() => rotateCell(r, c)}
                  className={`relative aspect-square rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                    isStart
                      ? 'bg-cyan-950 border-cyan-400'
                      : isEnd
                        ? isPow
                          ? 'bg-emerald-950 border-emerald-400'
                          : 'bg-amber-950/60 border-amber-500'
                        : isPow
                          ? 'bg-slate-800 border-cyan-500/60'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  {/* Conduit bars */}
                  <div
                    className={`w-3 h-3 rounded-xs ${
                      isEnd ? 'bg-amber-400' : isPow ? 'bg-cyan-400' : 'bg-slate-600'
                    }`}
                  />
                  {open[0] && (
                    <div
                      className={`absolute top-0 w-2.5 h-1/2 ${
                        isPow ? 'bg-cyan-400' : 'bg-slate-600'
                      }`}
                    />
                  )}
                  {open[1] && (
                    <div
                      className={`absolute right-0 h-2.5 w-1/2 ${
                        isPow ? 'bg-cyan-400' : 'bg-slate-600'
                      }`}
                    />
                  )}
                  {open[2] && (
                    <div
                      className={`absolute bottom-0 w-2.5 h-1/2 ${
                        isPow ? 'bg-cyan-400' : 'bg-slate-600'
                      }`}
                    />
                  )}
                  {open[3] && (
                    <div
                      className={`absolute left-0 h-2.5 w-1/2 ${
                        isPow ? 'bg-cyan-400' : 'bg-slate-600'
                      }`}
                    />
                  )}
                  {(isStart || isEnd) && (
                    <Zap className="relative z-10 w-4 h-4 text-white" />
                  )}
                </button>
              );
            }),
          )}
        </div>

        {solved && (
          <div className="mt-4 flex items-center justify-between rounded-lg bg-emerald-950/50 border border-emerald-600/70 px-4 py-3">
            <div className="text-xs font-semibold text-emerald-200">
              Reactor Linked in {moves} rotations! +25 Coins
            </div>
            <button
              type="button"
              onClick={nextLevel}
              className="rounded-md bg-emerald-500 hover:bg-emerald-400 px-4 py-1.5 text-xs font-bold text-slate-950 cursor-pointer"
            >
              Next Grid
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
