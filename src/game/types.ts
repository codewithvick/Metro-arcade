export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type PowerUpType = 'magnet' | 'jetpack' | 'sneakers' | 'multiplier' | 'car';

export type HeadgearStyle = 'rebel' | 'brawler' | 'chrono' | 'enforcer' | 'automaton' | 'sovereign';

export type GraphicsQuality = 'high' | 'balanced' | 'performance';
export type SkyTheme = 'cyber-dusk' | 'hex-midnight' | 'golden-underpass';
export type WeaponId = 'm4-vanguard' | 'vx9-smg' | 'lr50-rail';

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  skyTheme: SkyTheme;
  soundVolume: number; // 0 to 1
  cameraShake: boolean;
  mouseSensitivity: number; // 0.2 to 2.5
  touchSensitivity: number; // 0.4 to 2.2
  invertY: boolean;
  fov: number; // 60 to 95
  autoSprint: boolean;
  showControlsHints: boolean;
}

export interface WeaponDefinition {
  id: WeaponId;
  name: string;
  role: string;
  fireRateMs: number;
  magSize: number;
  reloadSec: number;
  damage: number;
  adsFov: number;
  spread: number;
  automatic: boolean;
  description: string;
}

export interface SkinDefinition {
  id: string;
  name: string;
  title: string;
  faction: string;
  cost: number;
  headgear: HeadgearStyle;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  skinTone: string;
  pantsColor: string;
  shoeColor: string;
  metalness: number;
  roughness: number;
  emissiveAccent: string;
  hasGauntlets?: boolean;
  hasPauldrons?: boolean;
}

export interface BoardStyle {
  id: string;
  name: string;
  cost: number;
  deckColor: string;
  stripeColor: string;
  glowColor: string;
  metalness: number;
}

export type CarModelId =
  | 'lambo'
  | 'ferrari'
  | 'future'
  | 'police'
  | 'sports-sedan'
  | 'suv'
  | 'race'
  | 'tank'
  | 'formula'
  | 'buggy'
  | 'rally'
  | 'keke'
  | 'keke-turbo';

export interface CarStyle {
  id: string;
  name: string;
  category: string;
  modelId: CarModelId;
  cost: number;
  bodyColor: string;
  accentColor: string;
  glowColor: string;
}

export interface UpgradeLevels {
  magnet: number;
  jetpack: number;
  sneakers: number;
  multiplier: number;
  car: number;
}

export interface DailyMissionStats {
  runs: number;
  distance: number;
  takedowns: number;
  eliminations: number;
  raceWins: number;
  casesSolved: number;
  coinsEarned: number;
}

export interface DailyMissionState {
  dateKey: string;
  stats: DailyMissionStats;
  claimedIds: string[];
  bonusClaimed: boolean;
}

export interface PlayerProgress {
  highScore: number;
  bestDistance: number;
  totalDistance: number;
  totalRuns: number;
  totalTakedowns: number;
  totalEliminations: number;
  raceWins: number;
  coins: number;
  unlockedSkins: string[];
  selectedSkinId: string;
  unlockedBoards: string[];
  selectedBoardId: string;
  unlockedCars: string[];
  selectedCarId: string;
  selectedWeaponId: WeaponId;
  weaponUpgrades: Record<WeaponId, number>;
  hoverboards: number;
  keys: number;
  soundEnabled: boolean;
  upgrades: UpgradeLevels;
  settings: GameSettings;
  gameScores: Record<string, number>;
  solvedCases: string[];
  dailyMissions: DailyMissionState;
  claimedAchievements: string[];
  loginStreak: number;
  lastVisitDate: string;
}

export interface ActivePowerUpTimer {
  type: PowerUpType;
  remaining: number;
  duration: number;
}

export interface LiveGameHUDState {
  phase: GamePhase;
  score: number;
  distance: number;
  runCoins: number;
  speedMultiplier: number;
  scoreMultiplier: number;
  activePowerUps: ActivePowerUpTimer[];
  hoverboardRemaining: number;
  hoverboardDuration: number;
  isCarMode: boolean;
  carTakedowns: number;
  revivesUsed: number;
  invulnRemaining: number;
  speedKmh: number;
  webglError: string | null;
  isNewRecord: boolean;
}
