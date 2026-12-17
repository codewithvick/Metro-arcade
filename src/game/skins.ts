import type {
  BoardStyle,
  CarStyle,
  GameSettings,
  PlayerProgress,
  PowerUpType,
  SkinDefinition,
  SkyTheme,
} from './types';

export const HOVERBOARD_PACK_COST = 40;
export const MAX_UPGRADE_LEVEL = 5;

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
    name: 'Hex Skate',
    cost: 0,
    deckColor: '#1e293b',
    stripeColor: '#f59e0b',
    glowColor: '#38bdf8',
    metalness: 0.55,
  },
  {
    id: 'cyan-surge',
    name: 'Chrono Wing',
    cost: 120,
    deckColor: '#064e3b',
    stripeColor: '#34d399',
    glowColor: '#22d3ee',
    metalness: 0.75,
  },
  {
    id: 'shimmer-blade',
    name: 'Shimmer Surge',
    cost: 240,
    deckColor: '#3b0764',
    stripeColor: '#ec4899',
    glowColor: '#d946ef',
    metalness: 0.78,
  },
  {
    id: 'titanium-gold',
    name: 'Piltover Gold',
    cost: 420,
    deckColor: '#e2e8f0',
    stripeColor: '#eab308',
    glowColor: '#fde047',
    metalness: 0.92,
  },
];

export const CAR_STYLES: CarStyle[] = [
  {
    id: 'crimson-gt',
    name: 'Valkyrie GT',
    cost: 0,
    bodyColor: '#dc2626',
    accentColor: '#fbbf24',
    glowColor: '#38bdf8',
  },
  {
    id: 'hex-cobalt',
    name: 'Hextech Interceptor',
    cost: 180,
    bodyColor: '#1d4ed8',
    accentColor: '#22d3ee',
    glowColor: '#06b6d4',
  },
  {
    id: 'shimmer-purple',
    name: 'Zaun Coupe',
    cost: 340,
    bodyColor: '#6d28d9',
    accentColor: '#f43f5e',
    glowColor: '#ec4899',
  },
  {
    id: 'gilded-apex',
    name: 'Sovereign R8',
    cost: 550,
    bodyColor: '#0f172a',
    accentColor: '#eab308',
    glowColor: '#fde047',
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
    color: '#ef4444',
  },
  jetpack: {
    label: 'Sky Jetpack',
    shortLabel: 'Jetpack',
    baseDuration: 7,
    perLevelBonus: 1.5,
    color: '#f97316',
  },
  sneakers: {
    label: 'Hex Boots',
    shortLabel: 'Boots',
    baseDuration: 10,
    perLevelBonus: 2,
    color: '#10b981',
  },
  multiplier: {
    label: '2x Multiplier',
    shortLabel: '2x Score',
    baseDuration: 11,
    perLevelBonus: 2.5,
    color: '#f59e0b',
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
    label: 'Cyber Dusk',
    skyHex: 0x11182c,
    fogDensity: 0.011,
    keyColor: 0xffedd5,
    hemiSky: 0x93c5fd,
    rimColor: 0xec4899,
    horizonHex: 0xf59e0b,
  },
  'hex-midnight': {
    label: 'Hex Midnight',
    skyHex: 0x07131f,
    fogDensity: 0.012,
    keyColor: 0xdbeafe,
    hemiSky: 0x38bdf8,
    rimColor: 0x22d3ee,
    horizonHex: 0x06b6d4,
  },
  'golden-underpass': {
    label: 'Piltover Sunset',
    skyHex: 0x231626,
    fogDensity: 0.0105,
    keyColor: 0xfde68a,
    hemiSky: 0xfdba74,
    rimColor: 0xa855f7,
    horizonHex: 0xf97316,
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
};

export const DEFAULT_PROGRESS: PlayerProgress = {
  highScore: 0,
  bestDistance: 0,
  coins: 150,
  unlockedSkins: ['jett-rebel'],
  selectedSkinId: 'jett-rebel',
  unlockedBoards: ['classic-amber'],
  selectedBoardId: 'classic-amber',
  unlockedCars: ['crimson-gt'],
  selectedCarId: 'crimson-gt',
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

    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      unlockedSkins,
      selectedSkinId,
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
