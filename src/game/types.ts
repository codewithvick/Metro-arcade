export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export type PowerUpType = 'magnet' | 'jetpack' | 'sneakers' | 'multiplier' | 'car';

export type HeadgearStyle = 'rebel' | 'brawler' | 'chrono' | 'enforcer' | 'automaton' | 'sovereign';

export type GraphicsQuality = 'high' | 'balanced' | 'performance';
export type SkyTheme = 'cyber-dusk' | 'hex-midnight' | 'golden-underpass';

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  skyTheme: SkyTheme;
  soundVolume: number; // 0 to 1
  cameraShake: boolean;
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

export interface CarStyle {
  id: string;
  name: string;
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

export interface PlayerProgress {
  highScore: number;
  bestDistance: number;
  coins: number;
  unlockedSkins: string[];
  selectedSkinId: string;
  unlockedBoards: string[];
  selectedBoardId: string;
  unlockedCars: string[];
  selectedCarId: string;
  hoverboards: number;
  soundEnabled: boolean;
  upgrades: UpgradeLevels;
  settings: GameSettings;
  gameScores: Record<string, number>;
  solvedCases: string[];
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
  webglError: string | null;
  isNewRecord: boolean;
}
