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
  coins: number;
  chipGoals: number;
  penaltiesWon: number;
  unlockedItems: string[];
  claimedMissions: string[];
}

export type PenaltyResult = 'goal' | 'miss' | 'pending';
export type PenaltyDiveDir = 'left' | 'center' | 'right';

export interface PenaltyShootoutHud {
  round: number;
  turn: 'home' | 'away';
  stage: 'ready' | 'ball-moving' | 'result';
  awaitingDiveChoice: boolean;
  userDiveChoice: PenaltyDiveDir | null;
  turnTimer: number;
  homeResults: PenaltyResult[];
  awayResults: PenaltyResult[];
  bannerText: string;
  winner: 'home' | 'away' | null;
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
  isPenaltyShootout: boolean;
  penaltyState: PenaltyShootoutHud | null;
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

export type ShopCategory = 'cap' | 'pattern' | 'glasses' | 'hat' | 'trail' | 'ball';

export function itemUnlockKey(category: ShopCategory, id: string): string {
  return `${category}:${id}`;
}

export const CAP_STYLE_OPTIONS: { id: CapStyle; label: string; desc: string; price: number }[] = [
  { id: 'bottle-ribbed', label: 'Tampinha Frisada', desc: 'Bordas metálicas clássicas em 24 frisos', price: 0 },
  { id: 'chrome-pro', label: 'Cromada Pro', desc: 'Aro espelhado de alta competição', price: 0 },
  { id: 'carbon-matte', label: 'Carbono Fosco', desc: 'Acabamento tático leve', price: 90 },
  { id: 'wood-craft', label: 'Madeira Retrô', desc: 'Botão artesanal envernizado', price: 110 },
  { id: 'neon-tech', label: 'Neon Tech', desc: 'Anel luminoso futurista', price: 150 },
  { id: 'emerald-crystal', label: 'Cristal Esmeralda', desc: 'Acabamento vítreo translúcido brilhante', price: 210 },
  { id: 'gold-royal', label: 'Ouro Real', desc: 'Liga dourada polida de campeão', price: 260 },
  { id: 'obsidian-flame', label: 'Obsidiana Flame', desc: 'Aço escuro com núcleo incandescente', price: 320 },
];

export const PATTERN_OPTIONS: { id: JerseyPattern; label: string; price: number }[] = [
  { id: 'solid', label: 'Lisa', price: 0 },
  { id: 'stripes', label: 'Listrada', price: 0 },
  { id: 'sash', label: 'Faixa Diagonal', price: 0 },
  { id: 'split', label: 'Bicolor', price: 45 },
  { id: 'chevron', label: 'Chevron V', price: 55 },
  { id: 'hoops', label: 'Faixas Horizontais', price: 60 },
  { id: 'star', label: 'Estrela Central', price: 85 },
  { id: 'checkered', label: 'Xadrez', price: 95 },
  { id: 'halves-diag', label: 'Diagonal Dupla', price: 110 },
  { id: 'lightning', label: 'Raio Turbo', price: 140 },
];

export const GLASSES_OPTIONS: { id: GlassesStyle; label: string; price: number }[] = [
  { id: 'none', label: 'Sem Óculos', price: 0 },
  { id: 'aviator', label: 'Aviador Pro', price: 0 },
  { id: 'street-shades', label: 'Street Wayfarer', price: 0 },
  { id: 'retro-round', label: 'Redondo Retrô', price: 60 },
  { id: 'ski-pro', label: 'Goggles Sport', price: 80 },
  { id: 'pixel-thug', label: 'Pixel 8-Bit', price: 110 },
  { id: 'cat-eye', label: 'Cat-Eye Retrô', price: 115 },
  { id: 'star-pop', label: 'Estrela Pop', price: 135 },
  { id: 'cyber-visor', label: 'Visor Cyber', price: 165 },
  { id: 'monocle', label: 'Monóculo Real', price: 190 },
  { id: 'laser-x', label: 'Visor Laser X', price: 240 },
];

export const HAT_OPTIONS: { id: HatStyle; label: string; price: number }[] = [
  { id: 'none', label: 'Nenhum', price: 0 },
  { id: 'headband', label: 'Faixa Atlética', price: 0 },
  { id: 'snapback', label: 'Boné Aba Reta', price: 70 },
  { id: 'cap-back', label: 'Boné Pra Trás', price: 85 },
  { id: 'beanie', label: 'Gorro Street', price: 90 },
  { id: 'headphones', label: 'Headset Pro', price: 140 },
  { id: 'top-hat', label: 'Cartola Clássica', price: 175 },
  { id: 'viking', label: 'Elmo Viking', price: 210 },
  { id: 'halo', label: 'Auréola Tech', price: 250 },
  { id: 'crown', label: 'Coroa Dourada', price: 320 },
];

export const TRAIL_OPTIONS: { id: TrailStyle; label: string; color: string; price: number }[] = [
  { id: 'none', label: 'Sem Rastro', color: '#475569', price: 0 },
  { id: 'cyan-nitro', label: 'Nitro Ciano', color: '#22d3ee', price: 0 },
  { id: 'emerald', label: 'Esmeralda', color: '#10b981', price: 95 },
  { id: 'gold-spark', label: 'Faísca Dourada', color: '#fbbf24', price: 140 },
  { id: 'solar-fire', label: 'Fogo Solar', color: '#f97316', price: 190 },
  { id: 'rainbow', label: 'Prisma Arcade', color: '#ec4899', price: 280 },
];

export const BALL_OPTIONS: { id: BallStyle; label: string; price: number }[] = [
  { id: 'classic-hex', label: 'Clássica Gomos', price: 0 },
  { id: 'futsal-pro', label: 'Futsal Oficial', price: 0 },
  { id: 'street-graffiti', label: 'Street Grafite', price: 90 },
  { id: 'neon-futsal', label: 'Futsal Neon Azul', price: 135 },
  { id: 'cyber-grid', label: 'Cyber Matrix', price: 175 },
  { id: 'magma-pro', label: 'Magma Vulcan', price: 220 },
  { id: 'gold-champions', label: 'Ouro Mundial', price: 290 },
];

export const STARTER_UNLOCKED_ITEMS: string[] = [
  ...CAP_STYLE_OPTIONS.filter((o) => o.price === 0).map((o) => itemUnlockKey('cap', o.id)),
  ...PATTERN_OPTIONS.filter((o) => o.price === 0).map((o) => itemUnlockKey('pattern', o.id)),
  ...GLASSES_OPTIONS.filter((o) => o.price === 0).map((o) => itemUnlockKey('glasses', o.id)),
  ...HAT_OPTIONS.filter((o) => o.price === 0).map((o) => itemUnlockKey('hat', o.id)),
  ...TRAIL_OPTIONS.filter((o) => o.price === 0).map((o) => itemUnlockKey('trail', o.id)),
  ...BALL_OPTIONS.filter((o) => o.price === 0).map((o) => itemUnlockKey('ball', o.id)),
];

export const DEFAULT_STATS: PlayerStats = {
  goals: 0,
  matchesPlayed: 0,
  matchesWon: 0,
  topShotKmh: 0,
  targetsHit: 0,
  cupsWon: 0,
  coins: 250,
  chipGoals: 0,
  penaltiesWon: 0,
  unlockedItems: [...STARTER_UNLOCKED_ITEMS],
  claimedMissions: [],
};

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  target: number;
  getProgress: (stats: PlayerStats) => number;
}

export const MISSIONS_CATALOG: MissionDef[] = [
  {
    id: 'first_goals',
    title: 'Artilheiro Nato',
    description: 'Marque 3 gols com sua tampinha em partidas',
    rewardCoins: 60,
    target: 3,
    getProgress: (s) => s.goals,
  },
  {
    id: 'goal_machine',
    title: 'Faro de Gol',
    description: 'Alcance 12 gols marcados na carreira',
    rewardCoins: 150,
    target: 12,
    getProgress: (s) => s.goals,
  },
  {
    id: 'rocket_shot',
    title: 'Chute Bomba',
    description: 'Dispare um chute de 90 km/h ou mais',
    rewardCoins: 80,
    target: 90,
    getProgress: (s) => s.topShotKmh,
  },
  {
    id: 'chip_master',
    title: 'Rei da Cavadinha',
    description: 'Marque 2 gols usando cavadinha (Q / botão Cavadinha)',
    rewardCoins: 110,
    target: 2,
    getProgress: (s) => s.chipGoals,
  },
  {
    id: 'target_sniper',
    title: 'Mira Cirúrgica',
    description: 'Acerte 10 alvos 3D na Arena de Treino',
    rewardCoins: 75,
    target: 10,
    getProgress: (s) => s.targetsHit,
  },
  {
    id: 'winner_3',
    title: 'Espírito Vencedor',
    description: 'Vença 3 partidas ou disputas',
    rewardCoins: 100,
    target: 3,
    getProgress: (s) => s.matchesWon,
  },
  {
    id: 'penalty_hero',
    title: 'Sangue Frio nos Pênaltis',
    description: 'Vença 2 Disputas de Pênaltis',
    rewardCoins: 120,
    target: 2,
    getProgress: (s) => s.penaltiesWon,
  },
  {
    id: 'cup_champion',
    title: 'Campeão Mundial',
    description: 'Conquiste o título da Copa Mundial',
    rewardCoins: 220,
    target: 1,
    getProgress: (s) => s.cupsWon,
  },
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
