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

export const HOVERBOARD_PACK_COST = 40;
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
    title: 'Spark Rebel',
    faction: 'Undercity',
    cost: 0,
    headgear: 'rebel',
    primaryColor: '#1e1b4b',
    secondaryColor: '#ec4899',
    accentColor: '#06b6d4',
    skinTone: '#e8c4b4',
    pantsColor: '#1f2937',
    shoeColor: '#ec4899',
    metalness: 0.25,
    roughness: 0.55,
    emissiveAccent: '#06b6d4',
  },
  {
    id: 'vex-brawler',
    name: 'Vex',
    title: 'Hex Brawler',
    faction: 'Zaun Forge',
    cost: 150,
    headgear: 'brawler',
    primaryColor: '#991b1b',
    secondaryColor: '#d97706',
    accentColor: '#38bdf8',
    skinTone: '#dfab8e',
    pantsColor: '#1e293b',
    shoeColor: '#78350f',
    metalness: 0.62,
    roughness: 0.32,
    emissiveAccent: '#38bdf8',
    hasGauntlets: true,
    hasPauldrons: true,
  },
  {
    id: 'ekko-chrono',
    name: 'Kairo',
    title: 'Chrono Dash',
    faction: 'Firelight',
    cost: 300,
    headgear: 'chrono',
    primaryColor: '#065f46',
    secondaryColor: '#b45309',
    accentColor: '#34d399',
    skinTone: '#8d5524',
    pantsColor: '#111827',
    shoeColor: '#10b981',
    metalness: 0.38,
    roughness: 0.48,
    emissiveAccent: '#34d399',
  },
  {
    id: 'cait-enforcer',
    name: 'Cait',
    title: 'Hex Enforcer',
    faction: 'High Spire',
    cost: 450,
    headgear: 'enforcer',
    primaryColor: '#1e3a8a',
    secondaryColor: '#eab308',
    accentColor: '#38bdf8',
    skinTone: '#eec9b2',
    pantsColor: '#0f172a',
    shoeColor: '#1e293b',
    metalness: 0.45,
    roughness: 0.42,
    emissiveAccent: '#38bdf8',
    hasPauldrons: true,
  },
  {
    id: 'vikt-automaton',
    name: 'Vikt',
    title: 'Arcane Herald',
    faction: 'Core Lab',
    cost: 700,
    headgear: 'automaton',
    primaryColor: '#cbd5e1',
    secondaryColor: '#b45309',
    accentColor: '#22d3ee',
    skinTone: '#94a3b8',
    pantsColor: '#334155',
    shoeColor: '#cbd5e1',
    metalness: 0.9,
    roughness: 0.18,
    emissiveAccent: '#22d3ee',
    hasPauldrons: true,
  },
  {
    id: 'mel-sovereign',
    name: 'Solara',
    title: 'Gilded Sovereign',
    faction: 'Council',
    cost: 1000,
    headgear: 'sovereign',
    primaryColor: '#f8fafc',
    secondaryColor: '#eab308',
    accentColor: '#a855f7',
    skinTone: '#8d5524',
    pantsColor: '#1e1b4b',
    shoeColor: '#eab308',
    metalness: 0.72,
    roughness: 0.24,
    emissiveAccent: '#eab308',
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
    fogDensity: number;
    keyColor: number;
    hemiSky: number;
    rimColor: number;
    horizonHex: number;
  }
> = {
  'cyber-dusk': {
    label: 'Cobalt Night',
    skyHex: 0x070b14,
    fogDensity: 0.01,
    keyColor: 0xf8fafc,
    hemiSky: 0x60a5fa,
    rimColor: 0x2563eb,
    horizonHex: 0x3b82f6,
  },
  'hex-midnight': {
    label: 'Obsidian Blue',
    skyHex: 0x04070e,
    fogDensity: 0.011,
    keyColor: 0xe0f2fe,
    hemiSky: 0x38bdf8,
    rimColor: 0x1d4ed8,
    horizonHex: 0x0ea5e9,
  },
  'golden-underpass': {
    label: 'Arctic Dusk',
    skyHex: 0x0f172a,
    fogDensity: 0.0095,
    keyColor: 0xffffff,
    hemiSky: 0x93c5fd,
    rimColor: 0x38bdf8,
    horizonHex: 0x60a5fa,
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
  unlockedCars: ['crimson-gt'],
  selectedCarId: 'crimson-gt',
  selectedWeaponId: 'm4-vanguard',
  weaponUpgrades: {
    'm4-vanguard': 0,
    'vx9-smg': 0,
    'lr50-rail': 0,
  },
  hoverboards: 3,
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

    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      unlockedSkins,
      selectedSkinId,
      selectedWeaponId,
      weaponUpgrades: {
        ...DEFAULT_PROGRESS.weaponUpgrades,
        ...(parsed.weaponUpgrades || {}),
      },
      unlockedBoards:
        Array.isArray(parsed.unlockedBoards) && parsed.unlockedBoards.length > 0
          ? parsed.unlockedBoards
          : DEFAULT_PROGRESS.unlockedBoards,
      unlockedCars:
        Array.isArray(parsed.unlockedCars) && parsed.unlockedCars.length > 0
          ? parsed.unlockedCars
          : DEFAULT_PROGRESS.unlockedCars,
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
    };
  } catch {
    return {
      ...DEFAULT_PROGRESS,
      upgrades: {...DEFAULT_PROGRESS.upgrades},
      weaponUpgrades: {...DEFAULT_PROGRESS.weaponUpgrades},
      settings: {...DEFAULT_SETTINGS},
      gameScores: {},
      solvedCases: [],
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
