import type {PlayerProgress} from './types';

export interface StoryChapter {
  id: string;
  chapterNumber: string;
  title: string;
  operationTag: string;
  linkedGame: 'metro-sprint' | 'apex-nitro' | 'cobalt-gp' | 'strike-fps' | 'detective';
  summary: string;
  transmissionLog: string;
  unlockRequirementLabel: string;
  isUnlocked: (p: PlayerProgress) => boolean;
}

export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'ch-01',
    chapterNumber: 'ACT I',
    title: '23:14 — The Cobalt Blackout',
    operationTag: 'Casefile Zero · High Spire',
    linkedGame: 'detective',
    summary:
      'At 23:14, High Spire Vault 7 goes dark for four minutes. An experimental stabilizer core vanishes without a single forced lock. Precinct 9 dispatches its forensics unit into four interconnected district incidents.',
    transmissionLog:
      '"Dispatch to Precinct 9: Backup grids tripped across Sector 4. Seal the express rails and pull thermal scans from Vault 7 before the rogue faction clears the perimeter."',
    unlockRequirementLabel: 'Open Dossier (Active)',
    isUnlocked: () => true,
  },
  {
    id: 'ch-02',
    chapterNumber: 'ACT II',
    title: 'Rails of Sector Four',
    operationTag: 'Metro Sprint 3D · Transit Escape',
    linkedGame: 'metro-sprint',
    summary:
      'Pursued by Spire enforcers and automated transit drones, Undercity couriers sprint down the elevated commuter viaducts—leaping across double-deck trains, sliding beneath blockade gantries, and hijacking interceptor coupes.',
    transmissionLog:
      '"Runner beacon active on Track 2. Express locomotives outbound at 90 km/h—deploy hoverboard shield and clear the viaduct gates before lockdown."',
    unlockRequirementLabel: 'Run 150 m in Metro Sprint or complete 1 run',
    isUnlocked: (p) => p.bestDistance >= 150 || p.totalRuns >= 1,
  },
  {
    id: 'ch-03',
    chapterNumber: 'ACT III',
    title: 'Highway 8 Intercept',
    operationTag: 'Apex Nitro 8 · Expressway Takedowns',
    linkedGame: 'apex-nitro',
    summary:
      'With rail exits sealed, the getaway shifts to Highway 8 at midnight. Drivers weave past civilian traffic, police interceptors, and armored haulers while triggering nitrous slams to punch through hostile roadblocks.',
    transmissionLog:
      '"Nitro telemetry online. Watch the exit gantry signs at Sector 8—ramp jump clears the overpass barricade if you hold boost through the apex."',
    unlockRequirementLabel: 'Play Apex Nitro 8 or solve 1 Precinct Case',
    isUnlocked: (p) => (p.gameScores['apex-nitro'] || 0) > 0 || p.solvedCases.length >= 1,
  },
  {
    id: 'ch-04',
    chapterNumber: 'ACT IV',
    title: 'Blackout Compound Sweep',
    operationTag: 'Strike Protocol · Tactical FPS',
    linkedGame: 'strike-fps',
    summary:
      'Telemetry traces the stolen core signals to Blackout Compound 9. Equipped with the M4A-Vanguard, VX-9 Stinger, and LR-50 Rail rifle, strike squads breach the depot courtyard to neutralize rogue security bots.',
    transmissionLog:
      '"Strike One, weapons hot. Hostile patrols hold the shipping stacks and east watchtower. Manage your magazines and neutralize all waves."',
    unlockRequirementLabel: 'Score 500+ total points or get 3 eliminations',
    isUnlocked: (p) =>
      p.totalEliminations >= 3 ||
      (p.gameScores['strike-fps'] || 0) >= 300 ||
      p.highScore >= 500,
  },
  {
    id: 'ch-05',
    chapterNumber: 'ACT V',
    title: 'The Grand Prix Cover',
    operationTag: 'Cobalt GP · Finale',
    linkedGame: 'cobalt-gp',
    summary:
      'To transport the recovered core across international district lines during the Spire Summit, couriers enter the official Cobalt Circuit Championship—using the 3-lap night race under floodlights and packed stands as cover.',
    transmissionLog:
      '"Green flag on Circuit Cobalt. Three laps between us and clean airspace—keep your line tight through the stadium chicanes."',
    unlockRequirementLabel: 'Solve 2 Cases or Reach 1,000 Distance',
    isUnlocked: (p) =>
      p.solvedCases.length >= 2 ||
      p.totalDistance >= 1000 ||
      p.raceWins >= 1 ||
      (p.gameScores['cobalt-gp'] || 0) > 0,
  },
];
