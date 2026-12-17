import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  FileSearch,
  Fingerprint,
  Search,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {
  DetectiveSceneViewport,
  type SceneEvidenceNode,
} from '../components/DetectiveSceneViewport';
import {soundFX} from '../game/sound';

interface EvidenceItem {
  id: string;
  title: string;
  location: string;
  coords: [number, number, number];
  surfaceNote: string;
  forensicScan: string;
}

interface SuspectProfile {
  id: string;
  name: string;
  role: string;
  badgeCode: string;
  alibi: string;
  pressEvidenceId: string;
  pressResponse: string;
}

interface DetectiveCase {
  id: string;
  code: string;
  title: string;
  district: string;
  briefing: string;
  rewardCoins: number;
  evidence: EvidenceItem[];
  suspects: SuspectProfile[];
  methods: string[];
  motives: string[];
  solution: {
    culpritId: string;
    method: string;
    motive: string;
    summary: string;
  };
}

const DETECTIVE_CASES: DetectiveCase[] = [
  {
    id: 'vault-7',
    code: 'CASE 01',
    title: 'The Vault 7 Blackout',
    district: 'High Spire Archive',
    briefing:
      'At 23:14, an unstable Cobalt Stabilizer Core vanished during a four-minute power outage. No exterior doors were forced.',
    rewardCoins: 120,
    evidence: [
      {
        id: 'ev-badge',
        title: 'Override Keycard Log',
        location: 'West Relay Terminal',
        coords: [-2.4, 0.95, -0.4],
        surfaceNote: 'Badge #409 unlocked the backup breaker at 23:11.',
        forensicScan:
          'RF trace shows the card was cloned inside Maintenance Bay B at 22:40—by a gloved left hand.',
      },
      {
        id: 'ev-glove',
        title: 'Scorched Brass Thread',
        location: 'Breaker Housing',
        coords: [2.4, 1.15, -0.6],
        surfaceNote: 'A frayed metallic fiber caught on the relay latch.',
        forensicScan:
          'Spec-match: Gold-copper weave from a Senior Arcanist cuff, burnt by ozone arc flash.',
      },
      {
        id: 'ev-vent',
        title: 'Magnetic Grate Dust',
        location: 'Upper Cooling Shaft',
        coords: [0, 2.0, -1.6],
        surfaceNote: 'Fresh boot prints stop abruptly below the shaft rim.',
        forensicScan:
          'Micro-drone rotor wax detected—the core was lifted vertically via drone, not carried out.',
      },
    ],
    suspects: [
      {
        id: 's-marcus',
        name: 'Marcus Vance',
        role: 'Chief Security Officer',
        badgeCode: 'SEC-01',
        alibi: 'Claims he was locked inside the lobby checkpoint during the entire blackout.',
        pressEvidenceId: 'ev-badge',
        pressResponse:
          'Admits his master badge was left on his desk at 22:30 while he grabbed coffee—meaning someone else cloned it.',
      },
      {
        id: 's-elena',
        name: 'Dr. Elena Rostova',
        role: 'Senior Arcanist',
        badgeCode: 'LAB-09',
        alibi: 'Insists she never left Lab 3 and only wears standard cotton lab coats.',
        pressEvidenceId: 'ev-glove',
        pressResponse:
          'Flushes nervously—her ceremonial Arcanist jacket is missing its left brass-weave cuff.',
      },
      {
        id: 's-toren',
        name: 'Toren Pike',
        role: 'Night Janitor',
        badgeCode: 'MNT-14',
        alibi: 'Was mopping Sub-level 2; his cart was captured on hallway audio.',
        pressEvidenceId: 'ev-vent',
        pressResponse:
          'Points out he has zero drone clearance and was physically downstairs when the breaker tripped.',
      },
    ],
    methods: [
      'Cloned Keycard + Cargo Drone Extraction',
      'Thermite Breach through Vault Floor',
      'Inside Vault Guard Bribery',
    ],
    motives: [
      'Covering Up Failed Reactor Tests',
      'Selling Core on Undercity Black Market',
      'Personal Revenge Against Vance',
    ],
    solution: {
      culpritId: 's-elena',
      method: 'Cloned Keycard + Cargo Drone Extraction',
      motive: 'Covering Up Failed Reactor Tests',
      summary:
        'Dr. Rostova cloned Vance’s badge at 22:40, tripped the West Relay (leaving her brass cuff fiber), and airlifted the unstable core via cooling-shaft drone to hide her failing reactor data.',
    },
  },
  {
    id: 'express-4',
    code: 'CASE 02',
    title: 'Midnight on Express Car 4',
    district: 'Metro Line Alpha',
    briefing:
      'Courier Julian Mercer collapsed inside a locked first-class cabin between stations. Three passengers shared the adjoining lounge.',
    rewardCoins: 150,
    evidence: [
      {
        id: 'ev-cup',
        title: 'Espresso Demitasse',
        location: 'Mercer’s Desk',
        coords: [-2.2, 0.9, 0.5],
        surfaceNote: 'Half-empty coffee cup with faint almond aroma.',
        forensicScan:
          'Mass-spec confirms fast-acting neuro-alkaloid dissolved ONLY in the sugar cube, not the brew.',
      },
      {
        id: 'ev-ticket',
        title: 'Punched Conductor Stub',
        location: 'Cabin Threshold',
        coords: [0.3, 1.15, -1.7],
        surfaceNote: 'Stamped at 00:08—two minutes before the alarm.',
        forensicScan:
          'Ink smear contains silver-nitrate developer used exclusively in darkroom photography.',
      },
      {
        id: 'ev-cipher',
        title: 'Torn Cipher Envelope',
        location: 'Waste Chute',
        coords: [2.4, 0.85, 0.4],
        surfaceNote: 'Mercer’s courier pouch was slit open.',
        forensicScan:
          'Missing micro-film held transit blueprints; envelope edge shows clean surgical scalpel cut.',
      },
    ],
    suspects: [
      {
        id: 's-claire',
        name: 'Claire Moreau',
        role: 'Press Photographer',
        badgeCode: 'PRS-42',
        alibi: 'Claims she stayed in her seat developing film negatives on her portable tray.',
        pressEvidenceId: 'ev-ticket',
        pressResponse:
          'Concedes she stepped into Mercer’s doorway at 00:08, claiming she only asked for a light.',
      },
      {
        id: 's-henrik',
        name: 'Henrik Solis',
        role: 'Transit Inspector',
        badgeCode: 'TRN-07',
        alibi: 'Served coffee to the first-class car at 23:55 and never returned.',
        pressEvidenceId: 'ev-cup',
        pressResponse:
          'Shows sealed sugar packets from his trolley—none were opened at the bar cart.',
      },
      {
        id: 's-nadia',
        name: 'Nadia Chen',
        role: 'Medical Resident',
        badgeCode: 'MED-19',
        alibi: 'Was asleep under a blanket in Lounge Seat 2B.',
        pressEvidenceId: 'ev-cipher',
        pressResponse:
          'Her travel kit holds standard bandages, no scalpels or darkroom chemicals.',
      },
    ],
    methods: [
      'Laced Sugar Cube + Scalpel Pouch Theft',
      'Air-Vent Gas Release',
      'Poisoned Espresso Pot',
    ],
    motives: [
      'Stealing Classified Transit Blueprints',
      'Collecting Life Insurance Payout',
      'Silencing an Accident Witness',
    ],
    solution: {
      culpritId: 's-claire',
      method: 'Laced Sugar Cube + Scalpel Pouch Theft',
      motive: 'Stealing Classified Transit Blueprints',
      summary:
        'Claire Moreau slipped a laced sugar cube while visiting Mercer’s cabin at 00:08 (leaving silver-nitrate residue on the stub) and sliced open his pouch for the transit blueprints.',
    },
  },
  {
    id: 'alchemist-ledger',
    code: 'CASE 03',
    title: "The Alchemist's Ledger",
    district: 'Zaun Forge Quarter',
    briefing:
      'Chem-baroness Corinne’s distillation vat ruptured at dawn, destroying three months of Shimmer synthesis logs.',
    rewardCoins: 180,
    evidence: [
      {
        id: 'ev-valve',
        title: 'Shattered Pressure Valve',
        location: 'Vat Manifold #2',
        coords: [-2.2, 1.3, -0.6],
        surfaceNote: 'Over-pressurized by 300 PSI.',
        forensicScan:
          'Valve threads were intentionally reversed with a 14mm hex-spanner—not mechanical fatigue.',
      },
      {
        id: 'ev-boot',
        title: 'Luminescent Slag Footprint',
        location: 'Catwalk Stairs',
        coords: [0.2, 0.35, 1.0],
        surfaceNote: 'Faint blue glow trailing toward the freight lift.',
        forensicScan:
          'Isotope matches Level-9 Coolant Sump—accessible only to night shift engineers.',
      },
      {
        id: 'ev-ledger',
        title: 'Charred Balance Sheet',
        location: 'Office Furnace',
        coords: [2.3, 1.05, -0.4],
        surfaceNote: 'Corner page survived the fire.',
        forensicScan:
          'Reveals 40,000 credits siphoned to an offshore shell account by "D.K.".',
      },
    ],
    suspects: [
      {
        id: 's-dante',
        name: 'Dante Krell',
        role: 'Night Shift Engineer',
        badgeCode: 'ENG-03',
        alibi: 'Claims he never left the upper control booth and doesn’t own a 14mm spanner.',
        pressEvidenceId: 'ev-boot',
        pressResponse:
          'Panics when confronted with the Level-9 coolant glow on his boot treads and ledger initials D.K.',
      },
      {
        id: 's-mira',
        name: 'Mira Voss',
        role: 'Lab Chemist',
        badgeCode: 'CHM-11',
        alibi: 'Left the plant at 21:00; gate camera confirms her exit.',
        pressEvidenceId: 'ev-valve',
        pressResponse:
          'Demonstrates her analytical instruments never use heavy pipe spanners.',
      },
      {
        id: 's-gideon',
        name: 'Gideon Thorne',
        role: 'Dock Foreman',
        badgeCode: 'DCK-05',
        alibi: 'Was unloading freight barges outside until sunrise.',
        pressEvidenceId: 'ev-ledger',
        pressResponse:
          'Shows his dock manifests are audited externally every Friday.',
      },
    ],
    methods: [
      'Reversed Manifold Valve Over-Pressure',
      'Timed Phosphorous Incendiary',
      'Remote Terminal Virus',
    ],
    motives: [
      'Destroying Embezzlement Audit Trail',
      'Industrial Espionage for Rival Forge',
      'Covering Up Workplace Safety Violation',
    ],
    solution: {
      culpritId: 's-dante',
      method: 'Reversed Manifold Valve Over-Pressure',
      motive: 'Destroying Embezzlement Audit Trail',
      summary:
        'Dante Krell (D.K.) reversed Vat #2’s valve to blow up the lab and erase his 40,000-credit embezzlement ledger, leaving Level-9 coolant footprints up the catwalk.',
    },
  },
  {
    id: 'signal-ghost',
    code: 'CASE 04',
    title: 'Signal Ghost',
    district: 'Spire Relay Tower',
    briefing:
      'Lead broadcaster Aris Thorne was found unconscious in the soundproofed booth while the city emergency broadcast hijacked itself.',
    rewardCoins: 220,
    evidence: [
      {
        id: 'ev-patch',
        title: 'Custom Patch Cable',
        location: 'Rack Bay 4',
        coords: [-2.4, 1.25, -0.5],
        surfaceNote: 'Hand-soldered XLR-to-Optic bridge.',
        forensicScan:
          'Solder alloy contains rare bismuth flux used only in vintage audio synth repairs.',
      },
      {
        id: 'ev-audio',
        title: 'Sub-Audible Carrier Spike',
        location: 'Master Console',
        coords: [0, 0.95, 0.3],
        surfaceNote: 'A 19kHz tone preceded the booth door locking.',
        forensicScan:
          'Ultrasonic pulse triggered the smart-lock fail-safe externally without a key.',
      },
      {
        id: 'ev-coffee',
        title: 'Thermal Flask Cap',
        location: 'Roof Access Hatch',
        coords: [2.2, 1.75, -0.8],
        surfaceNote: 'Left open in the rain.',
        forensicScan:
          'DNA swab matches technician badge #118; roof hatch bypasses lobby cameras.',
      },
    ],
    suspects: [
      {
        id: 's-julian',
        name: 'Julian Park',
        role: 'Acoustic Synth Technician',
        badgeCode: 'SYN-18',
        alibi: 'Swears he was in the basement archive restoring tape reels all evening.',
        pressEvidenceId: 'ev-patch',
        pressResponse:
          'Unable to explain why his unique bismuth-flux solder and roof flask DNA appear at Rack Bay 4.',
      },
      {
        id: 's-sora',
        name: 'Sora Takahashi',
        role: 'News Producer',
        badgeCode: 'PRD-04',
        alibi: 'Was live on the floor in Studio B with six crew witnesses.',
        pressEvidenceId: 'ev-audio',
        pressResponse:
          'Her studio headset operates only on Studio B’s isolated analog bus.',
      },
      {
        id: 's-otto',
        name: 'Otto Finch',
        role: 'Tower Guard',
        badgeCode: 'GRD-22',
        alibi: 'Remained at the ground-floor turnstile logging deliveries.',
        pressEvidenceId: 'ev-coffee',
        pressResponse:
          'Turnstile telemetry proves his badge stayed on Level 1 continuously.',
      },
    ],
    methods: [
      'Ultrasonic Lock Trigger + Bismuth Patch',
      'Stun Baton Ambush via Elevator',
      'Server Room Breakers Sabotage',
    ],
    motives: [
      'Broadcasting Whistleblower Leak Citywide',
      'Ransom Demand to Tower Syndicate',
      'Audition Sabotage for Anchor Seat',
    ],
    solution: {
      culpritId: 's-julian',
      method: 'Ultrasonic Lock Trigger + Bismuth Patch',
      motive: 'Broadcasting Whistleblower Leak Citywide',
      summary:
        'Julian Park entered via the unmonitored roof hatch, sealed the booth with an ultrasonic carrier spike, and patched his whistleblower feed using his signature bismuth-soldered bridge.',
    },
  },
];

function SuspectPortraitGraphic({badgeCode, pressed}: {badgeCode: string; pressed: boolean}) {
  return (
    <div className="relative w-14 h-14 bg-[#120b20] border-2 border-violet-400 overflow-hidden shrink-0 flex items-center justify-center">
      <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
        <rect width="64" height="64" fill="#120b20" />
        <line x1="0" y1="20" x2="64" y2="20" stroke="#4c1d95" strokeWidth="1" />
        <line x1="0" y1="42" x2="64" y2="42" stroke="#4c1d95" strokeWidth="1" />
        <circle cx="32" cy="24" r="10" fill={pressed ? '#facc15' : '#e9d5ff'} />
        <path
          d="M14 58 C14 42, 50 42, 50 58 Z"
          fill={pressed ? '#f59e0b' : '#c4b5fd'}
        />
        <rect
          x="6"
          y="6"
          width="52"
          height="52"
          fill="none"
          stroke={pressed ? '#facc15' : '#a855f7'}
          strokeOpacity="0.85"
          strokeWidth="1.5"
        />
      </svg>
      <span className="absolute bottom-0.5 right-1 text-[8px] font-mono font-bold text-amber-300">
        {badgeCode}
      </span>
    </div>
  );
}

interface DetectiveGameProps {
  solvedCases: string[];
  coins: number;
  onCaseSolved: (caseId: string, scoreEarned: number, coinsEarned: number) => void;
  onExit: () => void;
}

export function DetectiveGame({
  solvedCases,
  coins,
  onCaseSolved,
  onExit,
}: DetectiveGameProps) {
  const [activeCaseId, setActiveCaseId] = useState<string>(DETECTIVE_CASES[0].id);
  const [tab, setTab] = useState<'evidence' | 'suspects' | 'warrant'>('evidence');
  const [focusedEvidenceId, setFocusedEvidenceId] = useState<string | null>(null);
  const [scannedIds, setScannedIds] = useState<string[]>([]);
  const [pressedIds, setPressedIds] = useState<string[]>([]);
  const [culpritId, setCulpritId] = useState<string>('');
  const [method, setMethod] = useState<string>('');
  const [motive, setMotive] = useState<string>('');
  const [attempts, setAttempts] = useState(0);
  const [verdictResult, setVerdictResult] = useState<{
    correct: boolean;
    rank: string;
    message: string;
  } | null>(null);

  const currentCase =
    DETECTIVE_CASES.find((c) => c.id === activeCaseId) || DETECTIVE_CASES[0];

  const sceneNodes: SceneEvidenceNode[] = useMemo(
    () =>
      currentCase.evidence.map((e) => ({
        id: e.id,
        title: e.title,
        location: e.location,
        coords: e.coords,
      })),
    [currentCase],
  );

  const selectCase = (caseId: string) => {
    setActiveCaseId(caseId);
    setTab('evidence');
    setFocusedEvidenceId(null);
    setScannedIds([]);
    setPressedIds([]);
    setCulpritId('');
    setMethod('');
    setMotive('');
    setAttempts(0);
    setVerdictResult(null);
    soundFX.playLaneSwitch();
  };

  const scanEvidence = (evId: string) => {
    setFocusedEvidenceId(evId);
    if (!scannedIds.includes(evId)) {
      setScannedIds((prev) => [...prev, evId]);
      soundFX.playTone(620, 0.14, 'triangle');
    } else {
      soundFX.playLaneSwitch();
    }
  };

  const pressSuspect = (s: SuspectProfile) => {
    if (!scannedIds.includes(s.pressEvidenceId)) {
      soundFX.playTone(220, 0.12, 'sawtooth');
      return;
    }
    if (!pressedIds.includes(s.id)) {
      setPressedIds((prev) => [...prev, s.id]);
      soundFX.playPowerUp();
    }
  };

  const submitWarrant = () => {
    if (!culpritId || !method || !motive) return;
    const isCorrect =
      culpritId === currentCase.solution.culpritId &&
      method === currentCase.solution.method &&
      motive === currentCase.solution.motive;

    if (isCorrect) {
      const allClues = scannedIds.length === currentCase.evidence.length;
      const rank = attempts === 0 && allClues ? 'S' : attempts === 0 ? 'A' : 'B';
      const alreadySolved = solvedCases.includes(currentCase.id);
      const payout = alreadySolved ? 30 : currentCase.rewardCoins;
      const score = rank === 'S' ? 1500 : rank === 'A' ? 1100 : 800;

      soundFX.playUnlock();
      setVerdictResult({
        correct: true,
        rank,
        message: currentCase.solution.summary,
      });
      onCaseSolved(currentCase.id, score, payout);
    } else {
      setAttempts((a) => a + 1);
      soundFX.playCrash();
      setVerdictResult({
        correct: false,
        rank: '-',
        message:
          'Forensic mismatch! Cross-check your scanned evidence and press every suspect alibi before issuing the warrant.',
      });
    }
  };

  return (
    <div className="w-full h-full overflow-y-auto overflow-x-hidden bg-[#130d24] text-white p-2.5 sm:p-5">
      <div className="max-w-5xl mx-auto">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3.5 border-b-2 border-white/25">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1.5 bg-violet-600 border-2 border-white shadow-[3px_3px_0px_0px_#ec4899] px-3 py-1.5 text-xs font-extrabold uppercase text-white hover:bg-violet-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-amber-300" />
              Hub
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-2xl font-bold uppercase text-white truncate">
                Casefile Zero: Precinct 9
              </h1>
              <p className="text-xs font-bold text-amber-300">
                3D Forensic Investigation · {solvedCases.length}/{DETECTIVE_CASES.length} Cases Closed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 bg-amber-400 text-black border-2 border-black shadow-[3px_3px_0px_0px_#ec4899] px-3 py-1.5 text-xs font-extrabold tabular-nums shrink-0">
            <Coins className="w-4 h-4 text-black" />
            <span>{coins.toLocaleString()}</span>
          </div>
        </div>

        {/* Case Selector Strip */}
        <div className="mt-3.5 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {DETECTIVE_CASES.map((c) => {
            const solved = solvedCases.includes(c.id);
            const active = c.id === currentCase.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => selectCase(c.id)}
                className={`p-3 text-left border-2 transition-transform cursor-pointer ${
                  active
                    ? 'bg-amber-400 text-black border-black shadow-[4px_4px_0px_0px_#a855f7]'
                    : 'bg-[#1e1635] text-white border-white/75 hover:border-violet-400 shadow-[3px_3px_0px_0px_#000000]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-extrabold uppercase">
                  <span className={active ? 'text-violet-900' : 'text-violet-300'}>{c.code}</span>
                  {solved ? (
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className={`w-3.5 h-3.5 ${active ? 'text-emerald-800' : 'text-emerald-400'}`} />
                      Closed
                    </span>
                  ) : (
                    <span className={`tabular-nums ${active ? 'text-slate-900' : 'text-amber-300'}`}>
                      +{c.rewardCoins}c
                    </span>
                  )}
                </div>
                <div className="mt-1 font-display text-sm font-bold uppercase leading-snug">
                  {c.title}
                </div>
                <div className={`text-[11px] ${active ? 'text-slate-800' : 'text-slate-300'}`}>
                  {c.district}
                </div>
              </button>
            );
          })}
        </div>

        {/* Case Briefing, 3D Interactive Crime Scene & Navigation */}
        <div className="mt-4 bg-[#19122e] border-2 border-white shadow-[6px_6px_0px_0px_#a855f7] p-3.5 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-3 border-b-2 border-white/15">
            <div>
              <h2 className="font-display text-lg font-bold uppercase text-white">
                {currentCase.title}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-200 max-w-2xl">
                {currentCase.briefing}
              </p>
            </div>
            <div className="text-xs font-extrabold uppercase text-emerald-300 tabular-nums whitespace-nowrap">
              Evidence Scanned: {scannedIds.length}/{currentCase.evidence.length}
            </div>
          </div>

          {/* Interactive 3D Crime Scene Viewport */}
          <div className="mt-3.5 border-2 border-white">
            <DetectiveSceneViewport
              caseId={currentCase.id}
              evidenceNodes={sceneNodes}
              scannedIds={scannedIds}
              focusedEvidenceId={focusedEvidenceId}
              onSelectEvidence={scanEvidence}
              onResetCamera={() => setFocusedEvidenceId(null)}
            />
          </div>

          {/* Responsive 3-column Tab Bar */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setTab('evidence')}
              className={`flex items-center justify-center gap-1.5 px-2 py-2.5 text-[11px] sm:text-xs font-extrabold uppercase border-2 transition-colors cursor-pointer ${
                tab === 'evidence'
                  ? 'bg-violet-500 text-white border-white shadow-[3px_3px_0px_0px_#ec4899]'
                  : 'bg-[#0f172a] border-white/60 text-slate-200 hover:border-violet-400'
              }`}
            >
              <FileSearch className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">1. Clues</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('suspects')}
              className={`flex items-center justify-center gap-1.5 px-2 py-2.5 text-[11px] sm:text-xs font-extrabold uppercase border-2 transition-colors cursor-pointer ${
                tab === 'suspects'
                  ? 'bg-amber-400 text-black border-black shadow-[3px_3px_0px_0px_#f97316]'
                  : 'bg-[#0f172a] border-white/60 text-slate-200 hover:border-amber-400'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">2. Suspects</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('warrant')}
              className={`flex items-center justify-center gap-1.5 px-2 py-2.5 text-[11px] sm:text-xs font-extrabold uppercase border-2 transition-colors cursor-pointer ${
                tab === 'warrant'
                  ? 'bg-rose-500 text-white border-white shadow-[3px_3px_0px_0px_#facc15]'
                  : 'bg-[#0f172a] border-white/60 text-slate-200 hover:border-rose-400'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">3. Warrant</span>
            </button>
          </div>

          {/* Tab 1: Evidence Cards */}
          {tab === 'evidence' && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              {currentCase.evidence.map((ev) => {
                const scanned = scannedIds.includes(ev.id);
                const focused = focusedEvidenceId === ev.id;
                return (
                  <div
                    key={ev.id}
                    className={`flex flex-col justify-between p-4 border-2 transition-colors ${
                      focused
                        ? 'bg-amber-300 text-black border-black shadow-[4px_4px_0px_0px_#a855f7]'
                        : scanned
                          ? 'bg-[#1e1635] text-white border-emerald-400 shadow-[4px_4px_0px_0px_#10b981]'
                          : 'bg-[#0f172a] text-white border-white/70 shadow-[3px_3px_0px_0px_#000000]'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold uppercase">{ev.title}</span>
                        <Fingerprint
                          className={`w-4 h-4 ${
                            focused ? 'text-violet-800' : scanned ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        />
                      </div>
                      <div
                        className={`text-[11px] font-bold mt-0.5 ${
                          focused ? 'text-violet-900' : 'text-violet-300'
                        }`}
                      >
                        {ev.location}
                      </div>
                      <p
                        className={`mt-2 text-xs leading-relaxed ${
                          focused ? 'text-slate-900' : 'text-slate-200'
                        }`}
                      >
                        {ev.surfaceNote}
                      </p>

                      {scanned && (
                        <div className="mt-3 bg-emerald-400 text-black border-2 border-black p-2.5 text-xs leading-relaxed">
                          <strong>Lab Scan:</strong> {ev.forensicScan}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => scanEvidence(ev.id)}
                      className={`mt-4 flex items-center justify-center gap-1.5 w-full border-2 py-2 text-xs font-extrabold uppercase cursor-pointer ${
                        scanned
                          ? 'bg-white text-black border-black hover:bg-amber-200'
                          : 'bg-violet-500 hover:bg-violet-400 text-white border-white'
                      }`}
                    >
                      <Search className="w-3.5 h-3.5" />
                      {scanned ? 'Inspect in 3D' : 'Scan in 3D'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 2: Suspects with Biometric Portrait Cards */}
          {tab === 'suspects' && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              {currentCase.suspects.map((s) => {
                const canPress = scannedIds.includes(s.pressEvidenceId);
                const pressed = pressedIds.includes(s.id);
                const matchingEv = currentCase.evidence.find((e) => e.id === s.pressEvidenceId);

                return (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between bg-[#0f172a] border-2 border-white shadow-[4px_4px_0px_0px_#a855f7] p-4"
                  >
                    <div>
                      <div className="flex items-center gap-3">
                        <SuspectPortraitGraphic badgeCode={s.badgeCode} pressed={pressed} />
                        <div className="min-w-0">
                          <div className="font-display text-base font-bold uppercase text-white truncate">
                            {s.name}
                          </div>
                          <div className="text-xs font-bold text-amber-300">{s.role}</div>
                        </div>
                      </div>
                      <p className="mt-3 text-xs text-slate-200 leading-relaxed">
                        &ldquo;{s.alibi}&rdquo;
                      </p>

                      {pressed && (
                        <div className="mt-3 bg-rose-500 text-white border-2 border-white p-2.5 text-xs leading-relaxed">
                          <strong>Cross-Exam:</strong> {s.pressResponse}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!canPress || pressed}
                      onClick={() => pressSuspect(s)}
                      className="mt-4 w-full bg-amber-400 hover:bg-amber-300 disabled:bg-slate-800 disabled:text-slate-400 border-2 border-black disabled:border-white/30 py-2 px-2 text-xs font-extrabold uppercase text-black cursor-pointer disabled:cursor-not-allowed"
                    >
                      {pressed
                        ? 'Statement Recorded'
                        : canPress
                          ? `Confront: ${matchingEv?.title}`
                          : `Scan "${matchingEv?.title}" First`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 3: Warrant Board */}
          {tab === 'warrant' && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-[#0f172a] border-2 border-white shadow-[4px_4px_0px_0px_#a855f7] p-3.5">
                  <div className="text-xs font-extrabold uppercase text-violet-300 mb-2">
                    Prime Suspect
                  </div>
                  <div className="space-y-1.5">
                    {currentCase.suspects.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setCulpritId(s.id)}
                        className={`w-full text-left px-3 py-2 text-xs font-bold border-2 cursor-pointer ${
                          culpritId === s.id
                            ? 'bg-violet-500 text-white border-white shadow-[2px_2px_0px_0px_#ec4899]'
                            : 'bg-[#1e1635] text-slate-200 border-white/50 hover:border-violet-400'
                        }`}
                      >
                        {s.name} · {s.role}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-[#0f172a] border-2 border-white shadow-[4px_4px_0px_0px_#f59e0b] p-3.5">
                  <div className="text-xs font-extrabold uppercase text-amber-300 mb-2">
                    Method of Crime
                  </div>
                  <div className="space-y-1.5">
                    {currentCase.methods.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMethod(m)}
                        className={`w-full text-left px-3 py-2 text-xs font-bold border-2 cursor-pointer ${
                          method === m
                            ? 'bg-amber-400 text-black border-black shadow-[2px_2px_0px_0px_#f97316]'
                            : 'bg-[#1e1635] text-slate-200 border-white/50 hover:border-amber-400'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-[#0f172a] border-2 border-white shadow-[4px_4px_0px_0px_#ec4899] p-3.5">
                  <div className="text-xs font-extrabold uppercase text-pink-300 mb-2">
                    Primary Motive
                  </div>
                  <div className="space-y-1.5">
                    {currentCase.motives.map((mot) => (
                      <button
                        key={mot}
                        type="button"
                        onClick={() => setMotive(mot)}
                        className={`w-full text-left px-3 py-2 text-xs font-bold border-2 cursor-pointer ${
                          motive === mot
                            ? 'bg-rose-500 text-white border-white shadow-[2px_2px_0px_0px_#facc15]'
                            : 'bg-[#1e1635] text-slate-200 border-white/50 hover:border-rose-400'
                        }`}
                      >
                        {mot}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={!culpritId || !method || !motive}
                onClick={submitWarrant}
                className="w-full sm:w-auto px-6 py-2.5 bg-rose-500 hover:bg-rose-400 disabled:bg-slate-800 disabled:text-slate-500 border-2 border-white disabled:border-white/30 shadow-[4px_4px_0px_0px_#facc15] font-display text-sm font-bold uppercase text-white cursor-pointer disabled:cursor-not-allowed"
              >
                Issue Arrest Warrant
              </button>

              {verdictResult && (
                <div
                  className={`p-4 border-2 text-sm ${
                    verdictResult.correct
                      ? 'bg-emerald-400 text-black border-black shadow-[4px_4px_0px_0px_#a855f7]'
                      : 'bg-rose-950 text-white border-rose-400 shadow-[4px_4px_0px_0px_#000000]'
                  }`}
                >
                  <div className="font-display font-bold uppercase text-base">
                    {verdictResult.correct
                      ? `Case Closed · Detective Rank ${verdictResult.rank}`
                      : 'Warrant Rejected'}
                  </div>
                  <p
                    className={`mt-1 text-xs leading-relaxed ${
                      verdictResult.correct ? 'text-slate-900' : 'text-rose-100'
                    }`}
                  >
                    {verdictResult.message}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
