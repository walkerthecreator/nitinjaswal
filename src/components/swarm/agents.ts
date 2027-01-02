export type SectionId =
  | "hero"
  | "about"
  | "experience"
  | "projects"
  | "contact";

export type SectionPhase = "waiting" | "framing" | "building" | "done";

export type AgentId =
  | "claude"
  | "codex"
  | "c-type"
  | "c-copy"
  | "c-layout"
  | "c-ui"
  | "c-media"
  | "c-tokens"
  | "x-meta"
  | "x-rhythm"
  | "x-data"
  | "x-grid"
  | "x-ship";

export type AgentDefinition = {
  id: AgentId;
  label: string;
  color: string;
  parent?: "claude" | "codex";
  isLead?: boolean;
};

export const AGENTS: Record<AgentId, AgentDefinition> = {
  claude: { id: "claude", label: "Claude", color: "#D97757", isLead: true },
  codex: { id: "codex", label: "Codex", color: "#2F6FED", isLead: true },
  "c-type": { id: "c-type", label: "type", color: "#E08262", parent: "claude" },
  "c-copy": { id: "c-copy", label: "copy", color: "#C85A3B", parent: "claude" },
  "c-layout": { id: "c-layout", label: "layout", color: "#E59676", parent: "claude" },
  "c-ui": { id: "c-ui", label: "ui", color: "#D97757", parent: "claude" },
  "c-media": { id: "c-media", label: "media", color: "#B84E32", parent: "claude" },
  "c-tokens": { id: "c-tokens", label: "tokens", color: "#EA9E7E", parent: "claude" },
  "x-meta": { id: "x-meta", label: "meta", color: "#3B82F6", parent: "codex" },
  "x-rhythm": { id: "x-rhythm", label: "rhythm", color: "#0D9488", parent: "codex" },
  "x-data": { id: "x-data", label: "data", color: "#4F46E5", parent: "codex" },
  "x-grid": { id: "x-grid", label: "grid", color: "#0284C7", parent: "codex" },
  "x-ship": { id: "x-ship", label: "ship", color: "#10A37F", parent: "codex" },
};

export const AGENT_LIST: AgentDefinition[] = Object.values(AGENTS);

export type SectionTiming = {
  id: SectionId;
  frameLabel: string;
  owner: "claude" | "codex";
  accent: string;
  /** Time (ms) when Figma bounding box snaps in */
  frameAt: number;
  /** Time (ms) when inner content begins materializing */
  buildAt: number;
  /** Time (ms) when section settles and frame unlocks */
  doneAt: number;
  /** Whether to gently auto-scroll to bring section into view */
  scrollAlign?: "start" | "center" | "end";
};

export const SECTION_TIMINGS: SectionTiming[] = [
  {
    id: "hero",
    frameLabel: "Hero / Header",
    owner: "claude",
    accent: "#D97757",
    frameAt: 650,
    buildAt: 1050,
    doneAt: 2450,
  },
  {
    id: "about",
    frameLabel: "About / Summary",
    owner: "codex",
    accent: "#2F6FED",
    frameAt: 1900,
    buildAt: 2250,
    doneAt: 3800,
  },
  {
    id: "experience",
    frameLabel: "Experience / List",
    owner: "claude",
    accent: "#D97757",
    frameAt: 3150,
    buildAt: 3550,
    doneAt: 5450,
    scrollAlign: "center",
  },
  {
    id: "projects",
    frameLabel: "Projects / Grid 2×2",
    owner: "codex",
    accent: "#2F6FED",
    frameAt: 4850,
    buildAt: 5250,
    doneAt: 7600,
    scrollAlign: "start",
  },
  {
    id: "contact",
    frameLabel: "Footer / Contact",
    owner: "codex",
    accent: "#2F6FED",
    frameAt: 7250,
    buildAt: 7550,
    doneAt: 8750,
    scrollAlign: "end",
  },
];

export const TOTAL_DURATION_MS = 9550;

export type SwarmCue = {
  id: string;
  agent: AgentId;
  /** Spawn time relative to timeline start (ms) */
  spawnAt: number;
  /** Departure time (ms) */
  exitAt: number;
  /** Section ID this cursor orbits / builds */
  target: SectionId;
  /** Optional specific sub-target selector key (e.g. "card-0") */
  subTarget?: string;
  /** Short action verb pill shown while building */
  status: string;
  /** Waypoints normalized within the target box [0..1, 0..1] */
  path: Array<[number, number]>;
  /** Duration of parent -> first target launch tether (ms) */
  tetherMs?: number;
};

/**
 * Choreographed swarm cues.
 * Sub-agents fan out from Claude & Codex along curved trajectories with brief
 * dashed tether lines, work their assigned section corners/slots, and retire
 * smoothly once their section locks in.
 */
export const SWARM_CUES: SwarmCue[] = [
  // Hero burst
  {
    id: "hero-type",
    agent: "c-type",
    spawnAt: 820,
    exitAt: 2350,
    target: "hero",
    status: "setting type",
    path: [
      [0.08, 0.25],
      [0.34, 0.28],
      [0.44, 0.42],
      [0.18, 0.6],
    ],
    tetherMs: 650,
  },
  {
    id: "hero-meta",
    agent: "x-meta",
    spawnAt: 960,
    exitAt: 2450,
    target: "hero",
    status: "linking",
    path: [
      [0.86, 0.22],
      [0.72, 0.72],
      [0.34, 0.8],
      [0.62, 0.82],
    ],
    tetherMs: 650,
  },

  // About burst
  {
    id: "about-copy",
    agent: "c-copy",
    spawnAt: 2050,
    exitAt: 3700,
    target: "about",
    status: "drafting",
    path: [
      [0.05, 0.44],
      [0.68, 0.44],
      [0.84, 0.62],
      [0.42, 0.78],
    ],
    tetherMs: 620,
  },
  {
    id: "about-rhythm",
    agent: "x-rhythm",
    spawnAt: 2180,
    exitAt: 3780,
    target: "about",
    status: "measure 1.7",
    path: [
      [0.92, 0.22],
      [0.95, 0.74],
      [0.54, 0.88],
      [0.16, 0.86],
    ],
    tetherMs: 620,
  },

  // Experience swarm
  {
    id: "exp-data",
    agent: "x-data",
    spawnAt: 3300,
    exitAt: 5300,
    target: "experience",
    status: "hydrating",
    path: [
      [0.18, 0.14],
      [0.24, 0.34],
      [0.18, 0.56],
      [0.22, 0.78],
      [0.14, 0.94],
    ],
    tetherMs: 650,
  },
  {
    id: "exp-layout",
    agent: "c-layout",
    spawnAt: 3420,
    exitAt: 5380,
    target: "experience",
    status: "aligning",
    path: [
      [0.9, 0.16],
      [0.9, 0.38],
      [0.92, 0.6],
      [0.86, 0.84],
    ],
    tetherMs: 650,
  },
  {
    id: "exp-copy",
    agent: "c-copy",
    spawnAt: 3820,
    exitAt: 5250,
    target: "experience",
    status: "editing",
    path: [
      [0.44, 0.32],
      [0.64, 0.44],
      [0.46, 0.62],
      [0.68, 0.7],
    ],
    tetherMs: 560,
  },

  // Projects 2x2 parallel swarm (showstopper!)
  {
    id: "proj-ui-0",
    agent: "c-ui",
    spawnAt: 5000,
    exitAt: 7650,
    target: "projects",
    subTarget: "card-0",
    status: "building card",
    path: [
      [0.16, 0.18],
      [0.82, 0.24],
      [0.34, 0.72],
      [0.68, 0.86],
    ],
    tetherMs: 700,
  },
  {
    id: "proj-grid-1",
    agent: "x-grid",
    spawnAt: 5080,
    exitAt: 7750,
    target: "projects",
    subTarget: "card-1",
    status: "auto-layout",
    path: [
      [0.82, 0.16],
      [0.24, 0.34],
      [0.74, 0.68],
      [0.28, 0.88],
    ],
    tetherMs: 700,
  },
  {
    id: "proj-media-2",
    agent: "c-media",
    spawnAt: 5320,
    exitAt: 7820,
    target: "projects",
    subTarget: "card-2",
    status: "rendering",
    path: [
      [0.24, 0.22],
      [0.72, 0.36],
      [0.42, 0.68],
      [0.84, 0.84],
    ],
    tetherMs: 700,
  },
  {
    id: "proj-ship-3",
    agent: "x-ship",
    spawnAt: 5400,
    exitAt: 7900,
    target: "projects",
    subTarget: "card-3",
    status: "shipping",
    path: [
      [0.78, 0.2],
      [0.28, 0.26],
      [0.62, 0.74],
      [0.22, 0.86],
    ],
    tetherMs: 700,
  },
  {
    id: "proj-tokens",
    agent: "c-tokens",
    spawnAt: 5850,
    exitAt: 7600,
    target: "projects",
    status: "tokens",
    path: [
      [0.5, 0.08],
      [0.5, 0.52],
      [0.5, 0.94],
    ],
    tetherMs: 560,
  },

  // Contact finale
  {
    id: "contact-copy",
    agent: "c-copy",
    spawnAt: 7380,
    exitAt: 8620,
    target: "contact",
    status: "polishing",
    path: [
      [0.18, 0.38],
      [0.58, 0.36],
      [0.42, 0.72],
    ],
    tetherMs: 560,
  },
  {
    id: "contact-ship",
    agent: "x-ship",
    spawnAt: 7480,
    exitAt: 8720,
    target: "contact",
    status: "ready",
    path: [
      [0.84, 0.42],
      [0.68, 0.72],
      [0.26, 0.76],
    ],
    tetherMs: 560,
  },
];

export const LEAD_WAYPOINTS: Record<
  "claude" | "codex",
  Array<{ t: number; target: SectionId | "entry" | "exit"; rx: number; ry: number; status?: string }>
> = {
  claude: [
    { t: 0, target: "entry", rx: -0.08, ry: 0.08 },
    { t: 550, target: "hero", rx: -0.02, ry: 0.04, status: "framing" },
    { t: 1050, target: "hero", rx: 0.96, ry: 0.94, status: "spawning ×2" },
    { t: 1850, target: "about", rx: -0.02, ry: 0.25, status: "reviewing" },
    { t: 3150, target: "experience", rx: -0.02, ry: 0.02, status: "framing" },
    { t: 3650, target: "experience", rx: 0.98, ry: 0.96, status: "swarming ×3" },
    { t: 4950, target: "projects", rx: 0.02, ry: 0.04, status: "dispatching" },
    { t: 6200, target: "projects", rx: 0.26, ry: 0.56, status: "coordinating" },
    { t: 7350, target: "contact", rx: 0.04, ry: 0.12, status: "finishing" },
    { t: 8400, target: "contact", rx: 0.34, ry: 0.42, status: "shipped" },
    { t: 9420, target: "exit", rx: -0.1, ry: 0.92 },
  ],
  codex: [
    { t: 0, target: "entry", rx: 1.08, ry: 0.1 },
    { t: 580, target: "hero", rx: 0.98, ry: 0.12, status: "joining" },
    { t: 1180, target: "hero", rx: 0.62, ry: 0.18, status: "scaffolding" },
    { t: 1920, target: "about", rx: 1.01, ry: 0.02, status: "framing" },
    { t: 2380, target: "about", rx: 0.02, ry: 0.96, status: "spawning ×2" },
    { t: 3450, target: "experience", rx: 0.72, ry: 0.22, status: "syncing" },
    { t: 4860, target: "projects", rx: 1.01, ry: 0.02, status: "framing" },
    { t: 5350, target: "projects", rx: 0.98, ry: 0.98, status: "swarming ×5" },
    { t: 6550, target: "projects", rx: 0.72, ry: 0.48, status: "verifying" },
    { t: 7260, target: "contact", rx: 1.01, ry: 0.06, status: "framing" },
    { t: 8420, target: "contact", rx: 0.68, ry: 0.46, status: "done" },
    { t: 9500, target: "exit", rx: 1.1, ry: 0.94 },
  ],
};
