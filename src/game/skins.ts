import type {
  BoardStyle,
  CarStyle,
  GameSettings,
  PlayerProgress,
  PowerUpType,
  SkinDefinition,
  SkyTheme,
  WeaponDefinition,
  WeaponId,
} from './types';
import {createEmptyDailyState, getLocalDateKey} from './missions';

export const HOVERBOARD_PACK_COST = 40;
export const KEY_PACK_COST = 120;
export const KEY_PACK_AMOUNT = 3;
export const REVIVE_COIN_COST = 50;
export const MAX_UPGRADE_LEVEL = 5;

export const WEAPON_DEFINITIONS: WeaponDefinition[] = [
  {
    id: 'm4-vanguard',
    name: 'M4A-Vanguard',
    role: 'Assault Rifle',
    fireRateMs: 115,
    magSize: 30,
    reloadSec: 1.55,
    damage: 34,
    adsFov: 52,
    spread: 0.012,
    automatic: true,
    description: 'Full-auto 5.56mm service rifle balanced for mid-range sector sweeps.',
  },
  {
    id: 'vx9-smg',
    name: 'VX-9 Stinger',
    role: 'Tactical SMG',
    fireRateMs: 78,
    magSize: 36,
    reloadSec: 1.15,
    damage: 24,
    adsFov: 58,
    spread: 0.022,
    automatic: true,
    description: 'Ultra-high cyclic fire rate and rapid magazine swap for close combat.',
  },
  {
    id: 'lr50-rail',
    name: 'LR-50 Rail',
    role: 'Precision Marksman',
    fireRateMs: 560,
    magSize: 8,
    reloadSec: 1.85,
    damage: 105,
    adsFov: 32,
    spread: 0.002,
    automatic: false,
    description: 'High-velocity cobalt rail carbine capable of single-shot eliminations.',
  },
];

export const CHARACTER_SKINS: SkinDefinition[] = [
  {
    id: 'jett-rebel',
    name: 'Jinxed',
    title: 'Arctic Dash',
    faction: 'Apex Division',
    cost: 0,
    headgear: 'rebel',
    primaryColor: '#f8fafc',
    secondaryColor: '#0284c7',
    accentColor: '#38bdf8',
    skinTone: '#e8c4b4',
    pantsColor: '#1e293b',
    shoeColor: '#38bdf8',
    metalness: 0.24,
    roughness: 0.36,
    emissiveAccent: '#38bdf8',
  },
  {
    id: 'vex-brawler',
    name: 'Vex',
    title: 'Crimson Striker',
    faction: 'Sector Spec-Ops',
    cost: 150,
    headgear: 'brawler',
    primaryColor: '#ef4444',
    secondaryColor: '#f8fafc',
    accentColor: '#fbbf24',
    skinTone: '#dfab8e',
    pantsColor: '#1e293b',
    shoeColor: '#f8fafc',
    metalness: 0.28,
    roughness: 0.34,
    emissiveAccent: '#f59e0b',
    hasGauntlets: true,
    hasPauldrons: true,
  },
  {
    id: 'ekko-chrono',
    name: 'Kairo',
    title: 'Emerald Velocity',
    faction: 'Velocity Unit',
    cost: 300,
    headgear: 'chrono',
    primaryColor: '#10b981',
    secondaryColor: '#f8fafc',
    accentColor: '#6ee7b7',
    skinTone: '#8d5524',
    pantsColor: '#0f172a',
    shoeColor: '#f8fafc',
    metalness: 0.25,
    roughness: 0.34,
    emissiveAccent: '#34d399',
  },
  {
    id: 'cait-enforcer',
    name: 'Cait',
    title: 'Cobalt Sentinel',
    faction: 'High Spire',
    cost: 450,
    headgear: 'enforcer',
    primaryColor: '#2563eb',
    secondaryColor: '#facc15',
    accentColor: '#38bdf8',
    skinTone: '#eec9b2',
    pantsColor: '#0f172a',
    shoeColor: '#facc15',
    metalness: 0.28,
    roughness: 0.32,
    emissiveAccent: '#60a5fa',
    hasPauldrons: true,
  },
  {
    id: 'vikt-automaton',
    name: 'Vikt',
    title: 'Violet Chrome',
    faction: 'Core Lab',
    cost: 700,
    headgear: 'automaton',
    primaryColor: '#e2e8f0',
    secondaryColor: '#7c3aed',
    accentColor: '#22d3ee',
    skinTone: '#94a3b8',
    pantsColor: '#312e81',
    shoeColor: '#22d3ee',
    metalness: 0.48,
    roughness: 0.24,
    emissiveAccent: '#22d3ee',
    hasPauldrons: true,
  },
  {
    id: 'mel-sovereign',
    name: 'Solara',
    title: 'Solar Sovereign',
    faction: 'Command',
    cost: 1000,
    headgear: 'sovereign',
    primaryColor: '#f59e0b',
    secondaryColor: '#ffffff',
    accentColor: '#38bdf8',
    skinTone: '#8d5524',
    pantsColor: '#1e293b',
    shoeColor: '#ffffff',
    metalness: 0.42,
    roughness: 0.26,
    emissiveAccent: '#fbbf24',
    hasPauldrons: true,
  },
];

export const HOVERBOARD_STYLES: BoardStyle[] = [
  {
    id: 'classic-amber',
    name: 'Cobalt Edge',
    cost: 0,
    deckColor: '#0f172a',
    stripeColor: '#3b82f6',
    glowColor: '#38bdf8',
    metalness: 0.65,
  },
  {
    id: 'cyan-surge',
    name: 'Arctic Blade',
    cost: 120,
    deckColor: '#f8fafc',
    stripeColor: '#2563eb',
    glowColor: '#60a5fa',
    metalness: 0.78,
  },
  {
    id: 'shimmer-blade',
    name: 'Obsidian Wing',
    cost: 240,
    deckColor: '#090d16',
    stripeColor: '#ffffff',
    glowColor: '#38bdf8',
    metalness: 0.85,
  },
  {
    id: 'titanium-gold',
    name: 'Apex Carbon',
    cost: 420,
    deckColor: '#1e293b',
    stripeColor: '#93c5fd',
    glowColor: '#ffffff',
    metalness: 0.92,
  },
];

export const CAR_STYLES: CarStyle[] = [
  {
    id: 'lambo-gt',
    name: 'Lambo GT',
    category: 'V12 Supercar',
    modelId: 'lambo',
    cost: 0,
    bodyColor: '#facc15',
    accentColor: '#18181b',
    glowColor: '#facc15',
  },
  {
    id: 'crimson-gt',
    name: '458 Italia Blue',
    category: 'Supercar',
    modelId: 'ferrari',
    cost: 0,
    bodyColor: '#1d4ed8',
    accentColor: '#ffffff',
    glowColor: '#38bdf8',
  },
  {
    id: 'hex-cobalt',
    name: 'Hyperion Proto',
    category: 'Concept GT',
    modelId: 'future',
    cost: 180,
    bodyColor: '#0f172a',
    accentColor: '#3b82f6',
    glowColor: '#38bdf8',
  },
  {
    id: 'police-unit',
    name: 'Precinct Pursuit',
    category: 'Interceptor',
    modelId: 'police',
    cost: 260,
    bodyColor: '#0b1120',
    accentColor: '#ffffff',
    glowColor: '#2563eb',
  },
  {
    id: 'shimmer-purple',
    name: 'Alpine Touring',
    category: 'Sports Sedan',
    modelId: 'sports-sedan',
    cost: 340,
    bodyColor: '#f8fafc',
    accentColor: '#2563eb',
    glowColor: '#60a5fa',
  },
  {
    id: 'titan-suv',
    name: 'Titan Urban SUV',
    category: 'Heavy 4x4',
    modelId: 'suv',
    cost: 440,
    bodyColor: '#111827',
    accentColor: '#93c5fd',
    glowColor: '#38bdf8',
  },
  {
    id: 'gilded-apex',
    name: 'Cobalt Le Mans',
    category: 'Track Racer',
    modelId: 'race',
    cost: 550,
    bodyColor: '#2563eb',
    accentColor: '#ffffff',
    glowColor: '#e0f2fe',
  },
  {
    id: 'cobalt-tank',
    name: 'Apex Rhino Tank',
    category: 'Armored Tank 3D',
    modelId: 'tank',
    cost: 180,
    bodyColor: '#1e293b',
    accentColor: '#2563eb',
    glowColor: '#f97316',
  },
  {
    id: 'formula-gp',
    name: 'Cobalt SF-24 Formula',
    category: 'Open-Wheel Formula',
    modelId: 'formula',
    cost: 0,
    bodyColor: '#0284c7',
    accentColor: '#f8fafc',
    glowColor: '#38bdf8',
  },
  {
    id: 'coastal-buggy',
    name: 'Sunset Dune Buggy',
    category: 'Coastal Buggy',
    modelId: 'buggy',
    cost: 220,
    bodyColor: '#f97316',
    accentColor: '#facc15',
    glowColor: '#fb923c',
  },
  {
    id: 'rally-coupe',
    name: 'Apex WRC Rally',
    category: 'Rally Coupe',
    modelId: 'rally',
    cost: 320,
    bodyColor: '#1d4ed8',
    accentColor: '#facc15',
    glowColor: '#38bdf8',
  },
  {
    id: 'keke-classic',
    name: 'Lagos Classic Keke',
    category: 'Auto-Rickshaw / Keke',
    modelId: 'keke',
    cost: 120,
    bodyColor: '#facc15',
    accentColor: '#16a34a',
    glowColor: '#fde047',
  },
  {
    id: 'keke-turbo',
    name: 'Nitro Street Keke',
    category: 'Turbo Keke 3D',
    modelId: 'keke-turbo',
    cost: 360,
    bodyColor: '#0ea5e9',
    accentColor: '#f43f5e',
    glowColor: '#38bdf8',
  },
];

export const POWERUP_METADATA: Record<
  PowerUpType,
  {label: string; shortLabel: string; baseDuration: number; perLevelBonus: number; color: string}
> = {
  magnet: {
    label: 'Coin Magnet',
    shortLabel: 'Magnet',
    baseDuration: 9,
    perLevelBonus: 2,
    color: '#3b82f6',
  },
  jetpack: {
    label: 'Sky Jetpack',
    shortLabel: 'Jetpack',
    baseDuration: 7,
    perLevelBonus: 1.5,
    color: '#60a5fa',
  },
  sneakers: {
    label: 'Kinetic Boots',
    shortLabel: 'Boots',
    baseDuration: 10,
    perLevelBonus: 2,
    color: '#ffffff',
  },
  multiplier: {
    label: '2x Multiplier',
    shortLabel: '2x Score',
    baseDuration: 11,
    perLevelBonus: 2.5,
    color: '#93c5fd',
  },
  car: {
    label: 'Getaway Coupe',
    shortLabel: 'Car Boost',
    baseDuration: 8.5,
    perLevelBonus: 1.5,
    color: '#38bdf8',
  },
};

export const SKY_THEME_CONFIG: Record<
  SkyTheme,
  {
    label: string;
    skyHex: number;
    zenithHex: number;
    horizonHex: number;
    fogDensity: number;
    keyColor: number;
    hemiSky: number;
    rimColor: number;
  }
> = {
  'cyber-dusk': {
    label: 'Cobalt Daylight',
    skyHex: 0x3b82f6,
    zenithHex: 0x1d4ed8,
    horizonHex: 0xdbeafe,
    fogDensity: 0.0048,
    keyColor: 0xfffbeb,
    hemiSky: 0xbfdbfe,
    rimColor: 0x38bdf8,
  },
  'golden-underpass': {
    label: 'Coastal Azure',
    skyHex: 0x38bdf8,
    zenithHex: 0x0284c7,
    horizonHex: 0xe0f2fe,
    fogDensity: 0.0045,
    keyColor: 0xffffff,
    hemiSky: 0xe0f2fe,
    rimColor: 0x60a5fa,
  },
  'hex-midnight': {
    label: 'Midnight Cobalt',
    skyHex: 0x0b1630,
    zenithHex: 0x050914,
    horizonHex: 0x1e3a8a,
    fogDensity: 0.0072,
    keyColor: 0xf8fafc,
    hemiSky: 0x60a5fa,
    rimColor: 0x2563eb,
  },
};

export function getUpgradeCost(currentLevel: number): number {
  return 100 * (currentLevel + 1);
}

export function getPowerUpDuration(type: PowerUpType, level: number): number {
  const meta = POWERUP_METADATA[type];
  return meta.baseDuration + level * meta.perLevelBonus;
}

const STORAGE_KEY = 'metro_arcade10_progress_v2';
const LEGACY_KEY = 'metro_sprint_progress_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'high',
  skyTheme: 'cyber-dusk',
  soundVolume: 0.85,
  cameraShake: true,
  mouseSensitivity: 1.0,
  touchSensitivity: 1.0,
  invertY: false,
  fov: 75,
  autoSprint: false,
  showControlsHints: true,
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  highScore: 0,
  bestDistance: 0,
  totalDistance: 0,
  totalRuns: 0,
  totalTakedowns: 0,
  totalEliminations: 0,
  raceWins: 0,
  coins: 200,
  unlockedSkins: ['jett-rebel'],
  selectedSkinId: 'jett-rebel',
  unlockedBoards: ['classic-amber'],
  selectedBoardId: 'classic-amber',
  unlockedCars: ['lambo-gt', 'crimson-gt', 'formula-gp'],
  selectedCarId: 'lambo-gt',
  selectedWeaponId: 'm4-vanguard',
  weaponUpgrades: {
    'm4-vanguard': 0,
    'vx9-smg': 0,
    'lr50-rail': 0,
  },
  hoverboards: 3,
  keys: 5,
  soundEnabled: true,
  upgrades: {
    magnet: 0,
    jetpack: 0,
    sneakers: 0,
    multiplier: 0,
    car: 0,
  },
  settings: {...DEFAULT_SETTINGS},
  gameScores: {},
  solvedCases: [],
  dailyMissions: createEmptyDailyState(),
  claimedAchievements: [],
  loginStreak: 1,
  lastVisitDate: getLocalDateKey(),
};

export function loadProgress(): PlayerProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY);
    if (!raw) {
      return {
        ...DEFAULT_PROGRESS,
        upgrades: {...DEFAULT_PROGRESS.upgrades},
        weaponUpgrades: {...DEFAULT_PROGRESS.weaponUpgrades},
        settings: {...DEFAULT_SETTINGS},
        gameScores: {},
        solvedCases: [],
        dailyMissions: createEmptyDailyState(),
        claimedAchievements: [],
      };
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const validSkinIds = new Set(CHARACTER_SKINS.map((s) => s.id));
    const unlockedSkins = Array.isArray(parsed.unlockedSkins)
      ? parsed.unlockedSkins.filter((id) => validSkinIds.has(id))
      : [];
    if (!unlockedSkins.includes('jett-rebel')) {
      unlockedSkins.unshift('jett-rebel');
    }

    const selectedSkinId =
      parsed.selectedSkinId && validSkinIds.has(parsed.selectedSkinId)
        ? parsed.selectedSkinId
        : 'jett-rebel';

    const validWeapons = new Set<WeaponId>(WEAPON_DEFINITIONS.map((w) => w.id));
    const selectedWeaponId: WeaponId =
      parsed.selectedWeaponId && validWeapons.has(parsed.selectedWeaponId)
        ? parsed.selectedWeaponId
        : 'm4-vanguard';

    const validCarIds = new Set(CAR_STYLES.map((c) => c.id));
    const unlockedCars = Array.isArray(parsed.unlockedCars)
      ? parsed.unlockedCars.filter((id) => validCarIds.has(id))
      : [...DEFAULT_PROGRESS.unlockedCars];
    if (!unlockedCars.includes('formula-gp')) unlockedCars.push('formula-gp');
    if (!unlockedCars.includes('crimson-gt')) unlockedCars.unshift('crimson-gt');
    if (!unlockedCars.includes('lambo-gt')) unlockedCars.unshift('lambo-gt');

    const selectedCarId =
      parsed.selectedCarId && validCarIds.has(parsed.selectedCarId)
        ? parsed.selectedCarId
        : 'lambo-gt';

    const today = getLocalDateKey();
    const dailyMissions =
      parsed.dailyMissions && parsed.dailyMissions.dateKey === today
        ? {
            dateKey: today,
            stats: {
              ...createEmptyDailyState(today).stats,
              ...(parsed.dailyMissions.stats || {}),
            },
            claimedIds: Array.isArray(parsed.dailyMissions.claimedIds)
              ? parsed.dailyMissions.claimedIds
              : [],
            bonusClaimed: Boolean(parsed.dailyMissions.bonusClaimed),
          }
        : createEmptyDailyState(today);

    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      unlockedSkins,
      selectedSkinId,
      selectedCarId,
      selectedWeaponId,
      weaponUpgrades: {
        ...DEFAULT_PROGRESS.weaponUpgrades,
        ...(parsed.weaponUpgrades || {}),
      },
      unlockedBoards:
        Array.isArray(parsed.unlockedBoards) && parsed.unlockedBoards.length > 0
          ? parsed.unlockedBoards
          : DEFAULT_PROGRESS.unlockedBoards,
      unlockedCars,
      upgrades: {
        ...DEFAULT_PROGRESS.upgrades,
        ...(parsed.upgrades || {}),
      },
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings || {}),
      },
      gameScores: parsed.gameScores || {},
      solvedCases: Array.isArray(parsed.solvedCases) ? parsed.solvedCases : [],
      dailyMissions,
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? parsed.claimedAchievements
        : [],
      hoverboards: typeof parsed.hoverboards === 'number' ? Math.max(0, Math.floor(parsed.hoverboards)) : 3,
      keys: typeof parsed.keys === 'number' ? Math.max(0, Math.floor(parsed.keys)) : 5,
      loginStreak: typeof parsed.loginStreak === 'number' ? Math.max(1, parsed.loginStreak) : 1,
      lastVisitDate: typeof parsed.lastVisitDate === 'string' ? parsed.lastVisitDate : today,
    };
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      upgrades: {...DEFAULT_PROGRESS.upgrades},
      weaponUpgrades: {...DEFAULT_PROGRESS.weaponUpgrades},
      settings: {...DEFAULT_SETTINGS},
      gameScores: {},
      solvedCases: [],
      dailyMissions: createEmptyDailyState(),
      claimedAchievements: [],
    };
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}
