import type {DailyMissionState, DailyMissionStats, PlayerProgress} from './types';

export type MissionMetric = keyof DailyMissionStats;
export type MissionGameLink =
  | 'metro-sprint'
  | 'apex-nitro'
  | 'cobalt-gp'
  | 'strike-fps'
  | 'detective'
  | 'any';

export interface DailyMissionDef {
  id: string;
  title: string;
  description: string;
  metric: MissionMetric;
  target: number;
  reward: number;
  gameLink: MissionGameLink;
  accent: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: 'Racing' | 'Action' | 'Collection' | 'Mastery';
  target: number;
  reward: number;
  accent: string;
  getValue: (p: PlayerProgress) => number;
}

export const DAILY_BONUS_REWARD = 250;

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getResetCountdownLabel(): string {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const diffMs = Math.max(0, tomorrow.getTime() - now.getTime());
  const hours = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function createEmptyDailyStats(): DailyMissionStats {
  return {
    runs: 0,
    distance: 0,
    takedowns: 0,
    eliminations: 0,
    raceWins: 0,
    casesSolved: 0,
    coinsEarned: 0,
  };
}

export function createEmptyDailyState(dateKey = getLocalDateKey()): DailyMissionState {
  return {
    dateKey,
    stats: createEmptyDailyStats(),
    claimedIds: [],
    bonusClaimed: false,
  };
}

const MISSION_POOL: DailyMissionDef[] = [
  {
    id: 'dm-runs-3',
    title: 'Warm-Up Circuit',
    description: 'Complete 3 runs in any arcade mode.',
    metric: 'runs',
    target: 3,
    reward: 120,
    gameLink: 'any',
    accent: '#0ea5e9',
  },
  {
    id: 'dm-dist-600',
    title: 'Coastal Stride',
    description: 'Cover 600 m total in Metro Sprint 3D.',
    metric: 'distance',
    target: 600,
    reward: 140,
    gameLink: 'metro-sprint',
    accent: '#38bdf8',
  },
  {
    id: 'dm-takedowns-2',
    title: 'Clean Shunt',
    description: 'Land 2 highway takedowns in Apex Nitro 8.',
    metric: 'takedowns',
    target: 2,
    reward: 160,
    gameLink: 'apex-nitro',
    accent: '#f97316',
  },
  {
    id: 'dm-elims-8',
    title: 'Sharp Reflexes',
    description: 'Score 8 eliminations in Strike Protocol.',
    metric: 'eliminations',
    target: 8,
    reward: 180,
    gameLink: 'strike-fps',
    accent: '#ef4444',
  },
  {
    id: 'dm-win-1',
    title: 'Checkered Flag',
    description: 'Win a 3-lap championship in Cobalt GP 3D.',
    metric: 'raceWins',
    target: 1,
    reward: 220,
    gameLink: 'cobalt-gp',
    accent: '#06b6d4',
  },
  {
    id: 'dm-coins-150',
    title: 'Prize Hunter',
    description: 'Earn 150 coins across matches today.',
    metric: 'coinsEarned',
    target: 150,
    reward: 150,
    gameLink: 'any',
    accent: '#eab308',
  },
  {
    id: 'dm-case-1',
    title: 'Cold Case Lead',
    description: 'Solve 1 mystery file in Casefile Zero 3D.',
    metric: 'casesSolved',
    target: 1,
    reward: 200,
    gameLink: 'detective',
    accent: '#10b981',
  },
];

function hashDate(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Deterministic daily rotation of 5 distinct missions per calendar day. */
export function getDailyMissions(dateKey = getLocalDateKey()): DailyMissionDef[] {
  const seed = hashDate(dateKey);
  // Always keep at least one general run mission, one Cobalt GP or Apex mission, plus 3 rotated.
  const fixedWin = MISSION_POOL.find((m) => m.id === 'dm-win-1')!;
  const fixedRun = MISSION_POOL.find((m) => m.id === 'dm-runs-3')!;
  const rest = MISSION_POOL.filter((m) => m.id !== 'dm-win-1' && m.id !== 'dm-runs-3');
  const picked: DailyMissionDef[] = [fixedRun, fixedWin];
  const remaining = [...rest];
  let idx = seed;
  while (picked.length < 5 && remaining.length > 0) {
    const take = idx % remaining.length;
    picked.push(remaining.splice(take, 1)[0]);
    idx = Math.floor(idx / 3) + 7;
  }
  return picked;
}

export function ensureDailyState(progress: PlayerProgress): PlayerProgress {
  const today = getLocalDateKey();
  const prevVisit = progress.lastVisitDate || '';
  let nextStreak = progress.loginStreak || 0;

  if (prevVisit !== today) {
    if (prevVisit) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      const yesterday = getLocalDateKey(y);
      nextStreak = prevVisit === yesterday ? Math.min(30, nextStreak + 1) : 1;
    } else {
      nextStreak = 1;
    }
  }

  const daily = progress.dailyMissions;
  if (!daily || daily.dateKey !== today) {
    return {
      ...progress,
      dailyMissions: createEmptyDailyState(today),
      claimedAchievements: Array.isArray(progress.claimedAchievements)
        ? progress.claimedAchievements
        : [],
      loginStreak: Math.max(1, nextStreak),
      lastVisitDate: today,
    };
  }

  if (prevVisit !== today) {
    return {
      ...progress,
      loginStreak: Math.max(1, nextStreak),
      lastVisitDate: today,
    };
  }

  return progress;
}

export function recordMissionProgress(
  progress: PlayerProgress,
  delta: Partial<DailyMissionStats>
): PlayerProgress {
  const base = ensureDailyState(progress);
  const s = base.dailyMissions.stats;
  return {
    ...base,
    dailyMissions: {
      ...base.dailyMissions,
      stats: {
        runs: s.runs + (delta.runs || 0),
        distance: s.distance + Math.round(delta.distance || 0),
        takedowns: s.takedowns + (delta.takedowns || 0),
        eliminations: s.eliminations + (delta.eliminations || 0),
        raceWins: s.raceWins + (delta.raceWins || 0),
        casesSolved: s.casesSolved + (delta.casesSolved || 0),
        coinsEarned: s.coinsEarned + Math.round(delta.coinsEarned || 0),
      },
    },
  };
}

export function getClaimableDailyCount(progress: PlayerProgress): number {
  const today = getLocalDateKey();
  const daily = progress.dailyMissions?.dateKey === today ? progress.dailyMissions : createEmptyDailyState(today);
  const missions = getDailyMissions(today);
  let count = 0;
  let allDone = true;
  for (const m of missions) {
    const val = daily.stats[m.metric] || 0;
    const done = val >= m.target;
    if (!done) allDone = false;
    if (done && !daily.claimedIds.includes(m.id)) count += 1;
  }
  if (allDone && !daily.bonusClaimed) count += 1;
  return count;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach-first-run',
    title: 'First Ignition',
    description: 'Complete your very first arcade run.',
    category: 'Mastery',
    target: 1,
    reward: 50,
    accent: '#0ea5e9',
    getValue: (p) => p.totalRuns,
  },
  {
    id: 'ach-vet-runner',
    title: 'Arcade Regular',
    description: 'Finish 15 total runs across all modes.',
    category: 'Mastery',
    target: 15,
    reward: 180,
    accent: '#0284c7',
    getValue: (p) => p.totalRuns,
  },
  {
    id: 'ach-dist-1k',
    title: 'Kilometer Club',
    description: 'Accumulate 1,000 m in Metro Sprint 3D.',
    category: 'Action',
    target: 1000,
    reward: 120,
    accent: '#38bdf8',
    getValue: (p) => Math.round(p.totalDistance),
  },
  {
    id: 'ach-dist-5k',
    title: 'Metro Phantom',
    description: 'Accumulate 5,000 m in Metro Sprint 3D.',
    category: 'Action',
    target: 5000,
    reward: 320,
    accent: '#2563eb',
    getValue: (p) => Math.round(p.totalDistance),
  },
  {
    id: 'ach-gp-win-1',
    title: 'Podium Debut',
    description: 'Win your first Cobalt GP 3D championship.',
    category: 'Racing',
    target: 1,
    reward: 150,
    accent: '#06b6d4',
    getValue: (p) => p.raceWins,
  },
  {
    id: 'ach-gp-win-5',
    title: 'Coastal Champion',
    description: 'Claim 5 victories in Cobalt GP 3D.',
    category: 'Racing',
    target: 5,
    reward: 350,
    accent: '#0891b2',
    getValue: (p) => p.raceWins,
  },
  {
    id: 'ach-apex-score',
    title: 'Nitro Junkie',
    description: 'Score 15,000 or higher in Apex Nitro 8.',
    category: 'Racing',
    target: 15000,
    reward: 200,
    accent: '#f97316',
    getValue: (p) => p.gameScores['apex-nitro'] || 0,
  },
  {
    id: 'ach-takedowns-10',
    title: 'Highway Enforcer',
    description: 'Score 10 nitro takedowns across highway runs.',
    category: 'Racing',
    target: 10,
    reward: 220,
    accent: '#ea580c',
    getValue: (p) => p.totalTakedowns,
  },
  {
    id: 'ach-elims-15',
    title: 'Point Operator',
    description: 'Record 15 eliminations in Strike Protocol.',
    category: 'Action',
    target: 15,
    reward: 160,
    accent: '#ef4444',
    getValue: (p) => p.totalEliminations,
  },
  {
    id: 'ach-elims-50',
    title: 'Apex Marksman',
    description: 'Record 50 eliminations in Strike Protocol.',
    category: 'Action',
    target: 50,
    reward: 380,
    accent: '#dc2626',
    getValue: (p) => p.totalEliminations,
  },
  {
    id: 'ach-case-1',
    title: 'Junior Sleuth',
    description: 'Close your first file in Casefile Zero 3D.',
    category: 'Mastery',
    target: 1,
    reward: 140,
    accent: '#10b981',
    getValue: (p) => p.solvedCases.length,
  },
  {
    id: 'ach-case-4',
    title: 'Lead Investigator',
    description: 'Solve all 4 cases in Casefile Zero 3D.',
    category: 'Mastery',
    target: 4,
    reward: 400,
    accent: '#059669',
    getValue: (p) => p.solvedCases.length,
  },
  {
    id: 'ach-cars-5',
    title: 'Garage Curator',
    description: 'Own 5 vehicles including cars or Kekes.',
    category: 'Collection',
    target: 5,
    reward: 220,
    accent: '#eab308',
    getValue: (p) => p.unlockedCars.length,
  },
  {
    id: 'ach-cars-9',
    title: 'Concours Legend',
    description: 'Own 9 vehicles in your Coastal Garage.',
    category: 'Collection',
    target: 9,
    reward: 500,
    accent: '#f59e0b',
    getValue: (p) => p.unlockedCars.length,
  },
  {
    id: 'ach-skins-3',
    title: 'Wardrobe Ready',
    description: 'Unlock 3 runner character outfits.',
    category: 'Collection',
    target: 3,
    reward: 150,
    accent: '#8b5cf6',
    getValue: (p) => p.unlockedSkins.length,
  },
  {
    id: 'ach-high-score',
    title: 'Arcade Royalty',
    description: 'Set a Metro Sprint best score of 5,000+.',
    category: 'Mastery',
    target: 5000,
    reward: 260,
    accent: '#3b82f6',
    getValue: (p) => p.highScore,
  },
];

export function getClaimableAchievementCount(progress: PlayerProgress): number {
  const claimed = new Set(progress.claimedAchievements || []);
  return ACHIEVEMENTS.filter((a) => !claimed.has(a.id) && a.getValue(progress) >= a.target).length;
}
