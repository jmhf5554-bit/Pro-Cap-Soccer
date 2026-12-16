export type ArenaId = 'training' | 'futsal' | 'street' | 'stadium';

export type CameraMode = 'pro' | 'pro-ballcam' | 'broadcast' | 'overhead';

export type PlayerRole = 'outfield' | 'keeper';

export type GoalCelebrationType =
  | 'backflip'
  | 'airplane'
  | 'tornado'
  | 'knee-slide'
  | 'champion-leap'
  | 'team-party';

export const GOAL_CELEBRATION_TYPES: GoalCelebrationType[] = [
  'backflip',
  'airplane',
  'tornado',
  'knee-slide',
  'champion-leap',
  'team-party',
];

export const GOAL_CELEBRATION_LABELS: Record<GoalCelebrationType, string> = {
  backflip: 'Mortal Duplo',
  airplane: 'Aviãozinho',
  tornado: 'Giro Tornado 360°',
  'knee-slide': 'Carrinho Comemorativo',
  'champion-leap': 'Salto do Campeão',
  'team-party': 'Festa em Equipe',
};

export type CapStyle =
  | 'bottle-ribbed'
  | 'chrome-pro'
  | 'carbon-matte'
  | 'gold-royal'
  | 'neon-tech'
  | 'wood-craft'
  | 'emerald-crystal'
  | 'obsidian-flame';

export type JerseyPattern =
  | 'solid'
  | 'stripes'
  | 'sash'
  | 'split'
  | 'chevron'
  | 'star'
  | 'hoops'
  | 'lightning'
  | 'checkered'
  | 'halves-diag';

export type GlassesStyle =
  | 'none'
  | 'aviator'
  | 'street-shades'
  | 'cyber-visor'
  | 'retro-round'
  | 'pixel-thug'
  | 'star-pop'
  | 'ski-pro'
  | 'monocle'
  | 'laser-x'
  | 'cat-eye';

export type HatStyle =
  | 'none'
  | 'snapback'
  | 'headband'
  | 'crown'
  | 'beanie'
  | 'halo'
  | 'top-hat'
  | 'viking'
  | 'cap-back'
  | 'headphones';

export type TrailStyle =
  | 'none'
  | 'cyan-nitro'
  | 'gold-spark'
  | 'solar-fire'
  | 'emerald'
  | 'rainbow';

export type BallStyle =
  | 'classic-hex'
  | 'futsal-pro'
  | 'street-graffiti'
  | 'gold-champions'
  | 'cyber-grid'
  | 'neon-futsal'
  | 'magma-pro';

export type TrainingDrill = 'free' | 'targets' | 'pass-machine' | 'free-kick';

export type Difficulty = 'amateur' | 'pro' | 'legend';

export interface PlayerCustomization {
  name: string;
  number: number;
  capStyle: CapStyle;
  primaryColor: string;
  secondaryColor: string;
  rimColor: string;
  pattern: JerseyPattern;
  glasses: GlassesStyle;
  glassesTint: string;
  hat: HatStyle;
  trail: TrailStyle;
  ballStyle: BallStyle;
}

export interface PlayerStats {
  goals: number;
  matchesPlayed: number;
  matchesWon: number;
  topShotKmh: number;
  targetsHit: number;
  cupsWon: number;
}

export interface MatchSettings {
  arena: ArenaId;
  teamSize: 1 | 2 | 3 | 4;
  durationSec: number;
  difficulty: Difficulty;
  playerRole: PlayerRole;
}

export interface RadarPlayerDot {
  id: string;
  x: number; // normalized -1..1
  z: number; // normalized -1..1
  team: 'home' | 'away';
  isUser: boolean;
}

export interface RadarState {
  ballX: number; // normalized -1..1
  ballZ: number; // normalized -1..1
  players: RadarPlayerDot[];
}

export interface CupOpponent {
  stageName: string;
  clubName: string;
  arena: ArenaId;
  teamSize: 2 | 3 | 4;
  difficulty: Difficulty;
  durationSec: number;
}

export interface CupProgress {
  active: boolean;
  roundIndex: number; // 0 = Quartas, 1 = Semi, 2 = Final, 3 = Campeão
  eliminated: boolean;
}

export const CUP_ROUNDS: CupOpponent[] = [
  {
    stageName: 'Quartas de Final',
    clubName: 'Street Kings FC',
    arena: 'street',
    teamSize: 2,
    difficulty: 'amateur',
    durationSec: 120,
  },
  {
    stageName: 'Semifinal',
    clubName: 'Nordic Futsal',
    arena: 'futsal',
    teamSize: 3,
    difficulty: 'pro',
    durationSec: 150,
  },
  {
    stageName: 'Grande Final',
    clubName: 'Seleção Titã',
    arena: 'stadium',
    teamSize: 4,
    difficulty: 'legend',
    durationSec: 180,
  },
];

export interface OnlinePlayerInfo {
  id: string;
  team: 'home' | 'away';
  role: PlayerRole;
  ready: boolean;
  isHost: boolean;
  custom: PlayerCustomization;
}

export interface OnlineRoomSummary {
  code: string;
  name: string;
  arena: ArenaId;
  teamSize: 1 | 2 | 3 | 4;
  playerCount: number;
  maxPlayers: number;
  status: 'lobby' | 'playing';
  fillBots: boolean;
}

export interface OnlineRoomState extends OnlineRoomSummary {
  hostId: string;
  players: OnlinePlayerInfo[];
}

export interface OnlineSnapshotPlayer {
  id: string;
  name: string;
  team: 'home' | 'away';
  isKeeper: boolean;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  spinAnim: number;
  custom: PlayerCustomization;
}

export interface OnlineSnapshot {
  tick: number;
  phase: 'playing' | 'goal' | 'ended';
  scoreHome: number;
  scoreAway: number;
  timeRemaining: number;
  isOvertime: boolean;
  goalScorerId?: string;
  goalScorerName: string;
  goalTeam: 'home' | 'away' | null;
  goalCelebration?: GoalCelebrationType;
  ballOwnerId?: string | null;
  ball: { x: number; y: number; z: number; vx: number; vy: number; vz: number; spinY: number };
  players: OnlineSnapshotPlayer[];
  events?: { kind: 'kick' | 'bounce' | 'post' | 'whistle' | 'goal' | 'catch'; power?: number; spin?: number }[];
  lastShotKmh: number;
  lastSpinRpm: number;
}

export interface ArenaSpec {
  id: ArenaId;
  name: string;
  subtitle: string;
  description: string;
  halfLength: number;
  halfWidth: number;
  goalWidth: number;
  goalHeight: number;
  goalDepth: number;
  wallHeight: number;
  walled: boolean;
  wallRestitution: number;
  groundFriction: number;
  ballRestitution: number;
  skyColor: string;
  fogDensity: number;
  defaultTeamSize: 1 | 2 | 3 | 4;
}

export interface HudState {
  phase: 'menu' | 'locker' | 'playing' | 'goal' | 'replay' | 'ended';
  arena: ArenaId;
  cameraMode: CameraMode;
  scoreHome: number;
  scoreAway: number;
  timeRemaining: number;
  isOvertime: boolean;
  shotCharge: number;
  curveInput: number;
  lastShotKmh: number;
  lastSpinRpm: number;
  goalScorerName: string;
  goalTeam: 'home' | 'away' | null;
  goalCelebration?: GoalCelebrationType;
  hasBallControl: boolean;
  trainingDrill: TrainingDrill;
  trainingScore: number;
  pointerLocked: boolean;
  paused: boolean;
  replayAngle: number;
  soundMuted: boolean;
  radar: RadarState;
  isOnline: boolean;
  onlineRoomCode: string | null;
  cupLabel: string | null;
}

export const ARENA_SPECS: Record<ArenaId, ArenaSpec> = {
  training: {
    id: 'training',
    name: 'Arena de Treino',
    subtitle: 'Campo Aberto · Alvos & Máquina de Passes',
    description:
      'Pratique chutes com efeito, cavadinha, dribles, domínio e finalizações com alvos móveis e lançador automático.',
    halfLength: 28,
    halfWidth: 18,
    goalWidth: 6.4,
    goalHeight: 2.5,
    goalDepth: 2.4,
    wallHeight: 1.1,
    walled: true,
    wallRestitution: 0.72,
    groundFriction: 0.985,
    ballRestitution: 0.74,
    skyColor: '#1b3148',
    fogDensity: 0.0045,
    defaultTeamSize: 1,
  },
  futsal: {
    id: 'futsal',
    name: 'Quadra Futsal Pro',
    subtitle: 'Quadra Azul Pro · Tabelas na Parede',
    description:
      'Quadra indoor rápida em piso azul oficial com tabelas acrílicas e bola pesada de controle milimétrico.',
    halfLength: 22,
    halfWidth: 13.5,
    goalWidth: 4.4,
    goalHeight: 2.1,
    goalDepth: 1.8,
    wallHeight: 1.35,
    walled: true,
    wallRestitution: 0.82,
    groundFriction: 0.989,
    ballRestitution: 0.62,
    skyColor: '#0e1726',
    fogDensity: 0.005,
    defaultTeamSize: 3,
  },
  street: {
    id: 'street',
    name: 'Street Cage',
    subtitle: 'Quadra Urbana Noturna · Alambrado',
    description:
      'Futebol de rua no topo da cidade com asfalto aderente, alambrado que rebate tudo e ritmo frenético.',
    halfLength: 19,
    halfWidth: 12,
    goalWidth: 4.0,
    goalHeight: 2.0,
    goalDepth: 1.6,
    wallHeight: 2.4,
    walled: true,
    wallRestitution: 0.86,
    groundFriction: 0.981,
    ballRestitution: 0.8,
    skyColor: '#0b101b',
    fogDensity: 0.006,
    defaultTeamSize: 2,
  },
  stadium: {
    id: 'stadium',
    name: 'Estádio Mundial',
    subtitle: 'Grama Clássica · Refletores & Torcida',
    description:
      'Campo oficial amplo sob refletores para jogadas aéreas, lançamentos longos, curvas de trivela e partidas completas.',
    halfLength: 36,
    halfWidth: 23,
    goalWidth: 7.0,
    goalHeight: 2.6,
    goalDepth: 2.6,
    wallHeight: 0.95,
    walled: true,
    wallRestitution: 0.65,
    groundFriction: 0.984,
    ballRestitution: 0.75,
    skyColor: '#0c1628',
    fogDensity: 0.0038,
    defaultTeamSize: 4,
  },
};

export const DEFAULT_CUSTOMIZATION: PlayerCustomization = {
  name: 'CRAQUE 10',
  number: 10,
  capStyle: 'bottle-ribbed',
  primaryColor: '#0ea5e9',
  secondaryColor: '#facc15',
  rimColor: '#e2e8f0',
  pattern: 'sash',
  glasses: 'aviator',
  glassesTint: '#0f172a',
  hat: 'none',
  trail: 'cyan-nitro',
  ballStyle: 'classic-hex',
};

export const DEFAULT_STATS: PlayerStats = {
  goals: 0,
  matchesPlayed: 0,
  matchesWon: 0,
  topShotKmh: 0,
  targetsHit: 0,
  cupsWon: 0,
};

export const CAP_STYLE_OPTIONS: { id: CapStyle; label: string; desc: string }[] = [
  { id: 'bottle-ribbed', label: 'Tampinha Frisada', desc: 'Bordas metálicas clássicas em 24 frisos' },
  { id: 'chrome-pro', label: 'Cromada Pro', desc: 'Aro espelhado de alta competição' },
  { id: 'carbon-matte', label: 'Carbono Fosco', desc: 'Acabamento tático leve' },
  { id: 'gold-royal', label: 'Ouro Real', desc: 'Liga dourada polida de campeão' },
  { id: 'neon-tech', label: 'Neon Tech', desc: 'Anel luminoso futurista' },
  { id: 'wood-craft', label: 'Madeira Retrô', desc: 'Botão artesanal envernizado' },
  { id: 'emerald-crystal', label: 'Cristal Esmeralda', desc: 'Acabamento vítreo translúcido brilhante' },
  { id: 'obsidian-flame', label: 'Obsidiana Flame', desc: 'Aço escuro com núcleo incandescente' },
];

export const PATTERN_OPTIONS: { id: JerseyPattern; label: string }[] = [
  { id: 'solid', label: 'Lisa' },
  { id: 'stripes', label: 'Listrada' },
  { id: 'sash', label: 'Faixa Diagonal' },
  { id: 'split', label: 'Bicolor' },
  { id: 'chevron', label: 'Chevron V' },
  { id: 'star', label: 'Estrela Central' },
  { id: 'hoops', label: 'Faixas Horizontais' },
  { id: 'lightning', label: 'Raio Turbo' },
  { id: 'checkered', label: 'Xadrez' },
  { id: 'halves-diag', label: 'Diagonal Dupla' },
];

export const GLASSES_OPTIONS: { id: GlassesStyle; label: string }[] = [
  { id: 'none', label: 'Sem Óculos' },
  { id: 'aviator', label: 'Aviador Pro' },
  { id: 'street-shades', label: 'Street Wayfarer' },
  { id: 'cyber-visor', label: 'Visor Cyber' },
  { id: 'retro-round', label: 'Redondo Retrô' },
  { id: 'pixel-thug', label: 'Pixel 8-Bit' },
  { id: 'star-pop', label: 'Estrela Pop' },
  { id: 'ski-pro', label: 'Goggles Sport' },
  { id: 'monocle', label: 'Monóculo Real' },
  { id: 'laser-x', label: 'Visor Laser X' },
  { id: 'cat-eye', label: 'Cat-Eye Retrô' },
];

export const HAT_OPTIONS: { id: HatStyle; label: string }[] = [
  { id: 'none', label: 'Nenhum' },
  { id: 'snapback', label: 'Boné Aba Reta' },
  { id: 'headband', label: 'Faixa Atlética' },
  { id: 'crown', label: 'Coroa Dourada' },
  { id: 'beanie', label: 'Gorro Street' },
  { id: 'halo', label: 'Auréola Tech' },
  { id: 'top-hat', label: 'Cartola Clássica' },
  { id: 'viking', label: 'Elmo Viking' },
  { id: 'cap-back', label: 'Boné Pra Trás' },
  { id: 'headphones', label: 'Headset Pro' },
];

export const TRAIL_OPTIONS: { id: TrailStyle; label: string; color: string }[] = [
  { id: 'none', label: 'Sem Rastro', color: '#475569' },
  { id: 'cyan-nitro', label: 'Nitro Ciano', color: '#22d3ee' },
  { id: 'gold-spark', label: 'Faísca Dourada', color: '#fbbf24' },
  { id: 'solar-fire', label: 'Fogo Solar', color: '#f97316' },
  { id: 'emerald', label: 'Esmeralda', color: '#10b981' },
  { id: 'rainbow', label: 'Prisma Arcade', color: '#ec4899' },
];

export const BALL_OPTIONS: { id: BallStyle; label: string }[] = [
  { id: 'classic-hex', label: 'Clássica Gomos' },
  { id: 'futsal-pro', label: 'Futsal Oficial' },
  { id: 'street-graffiti', label: 'Street Grafite' },
  { id: 'gold-champions', label: 'Ouro Mundial' },
  { id: 'cyber-grid', label: 'Cyber Matrix' },
  { id: 'neon-futsal', label: 'Futsal Neon Azul' },
  { id: 'magma-pro', label: 'Magma Vulcan' },
];

export const COLOR_PALETTE = [
  '#0ea5e9',
  '#1e3a8a',
  '#6366f1',
  '#ef4444',
  '#9f1239',
  '#facc15',
  '#d97706',
  '#10b981',
  '#84cc16',
  '#14b8a6',
  '#f97316',
  '#8b5cf6',
  '#ec4899',
  '#f8fafc',
  '#475569',
  '#0f172a',
];
