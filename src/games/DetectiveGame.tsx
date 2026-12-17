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
import {useState} from 'react';
import {soundFX} from '../game/sound';

interface EvidenceItem {
  id: string;
  title: string;
  location: string;
  surfaceNote: string;
  forensicScan: string;
}

interface SuspectProfile {
  id: string;
  name: string;
  role: string;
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
      'At 23:14, an unstable Hextech Stabilizer Core vanished during a four-minute power outage. No exterior doors were forced.',
    rewardCoins: 120,
    evidence: [
      {
        id: 'ev-badge',
        title: 'Override Keycard Log',
        location: 'West Relay Terminal',
        surfaceNote: 'Badge #409 unlocked the backup breaker at 23:11.',
        forensicScan: 'RF trace shows the card was cloned inside Maintenance Bay B at 22:40—by a gloved left hand.',
      },
      {
        id: 'ev-glove',
        title: 'Scorched Brass Thread',
        location: 'Breaker Housing',
        surfaceNote: 'A frayed metallic fiber caught on the relay latch.',
        forensicScan: 'Spec-match: Gold-copper weave from a Senior Arcanist cuff, burnt by ozone arc flash.',
      },
      {
        id: 'ev-vent',
        title: 'Magnetic Grate Dust',
        location: 'Upper Cooling Shaft',
        surfaceNote: 'Fresh boot prints stop abruptly at the shaft rim.',
        forensicScan: 'Micro-drone rotor wax detected—the core was lifted vertically via drone, not carried out.',
      },
    ],
    suspects: [
      {
        id: 's-marcus',
        name: 'Marcus Vance',
        role: 'Chief Security Officer',
        alibi: 'Claims he was locked inside the lobby checkpoint during the entire blackout.',
        pressEvidenceId: 'ev-badge',
        pressResponse:
          'Admits his master badge was left on his desk at 22:30 while he grabbed coffee—meaning someone else cloned it.',
      },
      {
        id: 's-elena',
        name: 'Dr. Elena Rostova',
        role: 'Senior Arcanist',
        alibi: 'Insists she never left Lab 3 and only wears standard cotton lab coats.',
        pressEvidenceId: 'ev-glove',
        pressResponse:
          'Flushes nervously—her ceremonial Arcanist jacket is missing its left brass-weave cuff.',
      },
      {
        id: 's-toren',
        name: 'Toren Pike',
        role: 'Night Janitor',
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
        surfaceNote: 'Half-empty coffee cup with faint almond aroma.',
        forensicScan: 'Mass-spec confirms fast-acting neuro-alkaloid dissolved ONLY in the sugar cube, not the brew.',
      },
      {
        id: 'ev-ticket',
        title: 'Punched Conductor Stub',
        location: 'Cabin Threshold',
        surfaceNote: 'Stamped at 00:08—two minutes before the alarm.',
        forensicScan: 'Ink smear contains silver-nitrate developer used exclusively in darkroom photography.',
      },
      {
        id: 'ev-cipher',
        title: 'Torn Cipher Envelope',
        location: 'Waste Chute',
        surfaceNote: 'Mercer’s courier pouch was slit open.',
        forensicScan: 'Missing micro-film held transit blueprints; envelope edge shows clean surgical scalpel cut.',
      },
    ],
    suspects: [
      {
        id: 's-claire',
        name: 'Claire Moreau',
        role: 'Press Photographer',
        alibi: 'Claims she stayed in her seat developing film negatives on her portable tray.',
        pressEvidenceId: 'ev-ticket',
        pressResponse:
          'Concedes she stepped into Mercer’s doorway at 00:08, claiming she only asked for a light.',
      },
      {
        id: 's-henrik',
        name: 'Henrik Solis',
        role: 'Transit Inspector',
        alibi: 'Served coffee to the first-class car at 23:55 and never returned.',
        pressEvidenceId: 'ev-cup',
        pressResponse:
          'Shows sealed sugar packets from his trolley—none were opened at the bar cart.',
      },
      {
        id: 's-nadia',
        name: 'Nadia Chen',
        role: 'Medical Resident',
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
        surfaceNote: 'Over-pressurized by 300 PSI.',
        forensicScan: 'Valve threads were intentionally reversed with a 14mm hex-spanner—not mechanical fatigue.',
      },
      {
        id: 'ev-boot',
        title: 'Luminescent Slag Footprint',
        location: 'Catwalk Stairs',
        surfaceNote: 'Faint cyan glow trailing toward the freight lift.',
        forensicScan: 'Isotope matches Level-9 Coolant Sump—accessible only to night shift engineers.',
      },
      {
        id: 'ev-ledger',
        title: 'Charred Balance Sheet',
        location: 'Office Furnace',
        surfaceNote: 'Corner page survived the fire.',
        forensicScan: 'Reveals 40,000 credits siphoned to an offshore shell account by "D.K.".',
      },
    ],
    suspects: [
      {
        id: 's-dante',
        name: 'Dante Krell',
        role: 'Night Shift Engineer',
        alibi: 'Claims he never left the upper control booth and doesn’t own a 14mm spanner.',
        pressEvidenceId: 'ev-boot',
        pressResponse:
          'Panics when confronted with the Level-9 coolant glow on his boot treads and ledger initials D.K.',
      },
      {
        id: 's-mira',
        name: 'Mira Voss',
        role: 'Lab Chemist',
        alibi: 'Left the plant at 21:00; gate camera confirms her exit.',
        pressEvidenceId: 'ev-valve',
        pressResponse:
          'Demonstrates her analytical instruments never use heavy pipe spanners.',
      },
      {
        id: 's-gideon',
        name: 'Gideon Thorne',
        role: 'Dock Foreman',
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
        surfaceNote: 'Hand-soldered XLR-to-Optic bridge.',
        forensicScan: 'Solder alloy contains rare bismuth flux used only in vintage audio synth repairs.',
      },
      {
        id: 'ev-audio',
        title: 'Sub-Audible Carrier Spike',
        location: 'Master Console',
        surfaceNote: 'A 19kHz tone preceded the booth door locking.',
        forensicScan: 'Ultrasonic pulse triggered the smart-lock fail-safe externally without a key.',
      },
      {
        id: 'ev-coffee',
        title: 'Thermal Flask Cap',
        location: 'Roof Access Hatch',
        surfaceNote: 'Left open in the rain.',
        forensicScan: 'DNA swab matches technician badge #118; roof hatch bypasses lobby cameras.',
      },
    ],
    suspects: [
      {
        id: 's-julian',
        name: 'Julian Park',
        role: 'Acoustic Synth Technician',
        alibi: 'Swears he was in the basement archive restoring tape reels all evening.',
        pressEvidenceId: 'ev-patch',
        pressResponse:
          'Unable to explain why his unique bismuth-flux solder and roof flask DNA appear at Rack Bay 4.',
      },
      {
        id: 's-sora',
        name: 'Sora Takahashi',
        role: 'News Producer',
        alibi: 'Was live on the floor in Studio B with six crew witnesses.',
        pressEvidenceId: 'ev-audio',
        pressResponse:
          'Her studio headset operates only on Studio B’s isolated analog bus.',
      },
      {
        id: 's-otto',
        name: 'Otto Finch',
        role: 'Tower Guard',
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

  const selectCase = (caseId: string) => {
    setActiveCaseId(caseId);
    setTab('evidence');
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
    if (!scannedIds.includes(evId)) {
      setScannedIds((prev) => [...prev, evId]);
      soundFX.playTone(620, 0.14, 'triangle');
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
    <div className="w-full h-full overflow-y-auto bg-[#0b1020] text-slate-100 p-4 sm:p-6">
      <div className="max-w-5xl mx-auto">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Arcade Hub
            </button>
            <div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-white">
                Casefile Zero: Precinct 9
              </h1>
              <p className="text-xs text-slate-400">
                Forensic Mystery & Deduction · {solvedCases.length}/{DETECTIVE_CASES.length} Cases Closed
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-800 px-3 py-2 text-xs font-bold text-amber-300 tabular-nums">
            <Coins className="w-4 h-4" />
            <span>{coins.toLocaleString()}</span>
          </div>
        </div>

        {/* Case Selector Strip */}
        <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {DETECTIVE_CASES.map((c) => {
            const solved = solvedCases.includes(c.id);
            const active = c.id === currentCase.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => selectCase(c.id)}
                className={`rounded-lg p-3 text-left border transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-800 border-amber-400'
                    : 'bg-slate-900/80 border-slate-800 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-amber-400">{c.code}</span>
                  {solved ? (
                    <span className="flex items-center gap-1 text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Closed
                    </span>
                  ) : (
                    <span className="text-slate-400 tabular-nums">+{c.rewardCoins} Coins</span>
                  )}
                </div>
                <div className="mt-1 font-display text-sm font-bold text-white">{c.title}</div>
                <div className="text-[11px] text-slate-400">{c.district}</div>
              </button>
            );
          })}
        </div>

        {/* Case Briefing & Sub-Navigation */}
        <div className="mt-4 rounded-xl bg-slate-900/90 border border-slate-800 p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-white">{currentCase.title}</h2>
              <p className="mt-1 text-sm text-slate-300 max-w-2xl">{currentCase.briefing}</p>
            </div>
            <div className="text-xs font-semibold text-cyan-300 tabular-nums whitespace-nowrap">
              Evidence Scanned: {scannedIds.length}/{currentCase.evidence.length}
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTab('evidence')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'evidence'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <FileSearch className="w-4 h-4" />
              1. Crime Scene Evidence
            </button>
            <button
              type="button"
              onClick={() => setTab('suspects')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'suspects'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              2. Suspect Interviews
            </button>
            <button
              type="button"
              onClick={() => setTab('warrant')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                tab === 'warrant'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <ShieldAlert className="w-4 h-4" />
              3. Arrest Warrant
            </button>
          </div>

          {/* Tab 1: Evidence */}
          {tab === 'evidence' && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              {currentCase.evidence.map((ev) => {
                const scanned = scannedIds.includes(ev.id);
                return (
                  <div
                    key={ev.id}
                    className={`flex flex-col justify-between rounded-lg p-4 border ${
                      scanned
                        ? 'bg-slate-950 border-cyan-500/60'
                        : 'bg-slate-950/60 border-slate-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-bold text-white">{ev.title}</span>
                        <Fingerprint
                          className={`w-4 h-4 ${scanned ? 'text-cyan-400' : 'text-slate-500'}`}
                        />
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{ev.location}</div>
                      <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
                        {ev.surfaceNote}
                      </p>

                      {scanned && (
                        <div className="mt-3 rounded-md bg-cyan-950/50 border border-cyan-700/50 p-2.5 text-xs text-cyan-200 leading-relaxed">
                          <strong className="text-cyan-300">Lab Scan:</strong> {ev.forensicScan}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={scanned}
                      onClick={() => scanEvidence(ev.id)}
                      className="mt-4 flex items-center justify-center gap-1.5 w-full rounded-md bg-cyan-500 hover:bg-cyan-400 disabled:bg-slate-800 disabled:text-slate-400 py-2 text-xs font-bold text-slate-950 cursor-pointer disabled:cursor-default"
                    >
                      <Search className="w-3.5 h-3.5" />
                      {scanned ? 'Forensics Logged' : 'Run Forensic Scan'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Tab 2: Suspects */}
          {tab === 'suspects' && (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
              {currentCase.suspects.map((s) => {
                const canPress = scannedIds.includes(s.pressEvidenceId);
                const pressed = pressedIds.includes(s.id);
                const matchingEv = currentCase.evidence.find((e) => e.id === s.pressEvidenceId);

                return (
                  <div
                    key={s.id}
                    className="flex flex-col justify-between rounded-lg bg-slate-950/70 border border-slate-800 p-4"
                  >
                    <div>
                      <div className="font-display text-base font-bold text-white">{s.name}</div>
                      <div className="text-xs text-amber-400">{s.role}</div>
                      <p className="mt-2.5 text-xs text-slate-300 leading-relaxed">
                        &ldquo;{s.alibi}&rdquo;
                      </p>

                      {pressed && (
                        <div className="mt-3 rounded-md bg-amber-950/40 border border-amber-700/50 p-2.5 text-xs text-amber-200 leading-relaxed">
                          <strong className="text-amber-300">Cross-Exam:</strong> {s.pressResponse}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!canPress || pressed}
                      onClick={() => pressSuspect(s)}
                      className="mt-4 w-full rounded-md bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-400 py-2 text-xs font-bold text-slate-950 cursor-pointer disabled:cursor-not-allowed"
                    >
                      {pressed
                        ? 'Statement Recorded'
                        : canPress
                          ? `Confront with ${matchingEv?.title}`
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
                <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3.5">
                  <div className="text-xs font-bold text-slate-300 mb-2">Prime Suspect</div>
                  <div className="space-y-1.5">
                    {currentCase.suspects.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setCulpritId(s.id)}
                        className={`w-full text-left rounded-md px-3 py-2 text-xs font-semibold border cursor-pointer ${
                          culpritId === s.id
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {s.name} · {s.role}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3.5">
                  <div className="text-xs font-bold text-slate-300 mb-2">Method of Crime</div>
                  <div className="space-y-1.5">
                    {currentCase.methods.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMethod(m)}
                        className={`w-full text-left rounded-md px-3 py-2 text-xs font-semibold border cursor-pointer ${
                          method === m
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg bg-slate-950/70 border border-slate-800 p-3.5">
                  <div className="text-xs font-bold text-slate-300 mb-2">Primary Motive</div>
                  <div className="space-y-1.5">
                    {currentCase.motives.map((mot) => (
                      <button
                        key={mot}
                        type="button"
                        onClick={() => setMotive(mot)}
                        className={`w-full text-left rounded-md px-3 py-2 text-xs font-semibold border cursor-pointer ${
                          motive === mot
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600'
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
                className="w-full sm:w-auto px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 font-display text-sm font-bold text-slate-950 cursor-pointer disabled:cursor-not-allowed"
              >
                Issue Arrest Warrant
              </button>

              {verdictResult && (
                <div
                  className={`rounded-lg p-4 border text-sm ${
                    verdictResult.correct
                      ? 'bg-emerald-950/40 border-emerald-600/70 text-emerald-200'
                      : 'bg-rose-950/40 border-rose-600/70 text-rose-200'
                  }`}
                >
                  <div className="font-display font-bold text-base">
                    {verdictResult.correct
                      ? `Case Closed · Detective Rank ${verdictResult.rank}`
                      : 'Warrant Rejected'}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed">{verdictResult.message}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
