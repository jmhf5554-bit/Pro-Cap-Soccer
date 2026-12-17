import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ARENA_SPECS,
  ArenaId,
  ArenaSpec,
  CameraMode,
  Difficulty,
  GlassesStyle,
  GOAL_CELEBRATION_TYPES,
  GoalCelebrationType,
  HatStyle,
  HudState,
  MatchSettings,
  OnlineRoomState,
  OnlineSnapshot,
  PenaltyDiveDir,
  PenaltyResult,
  PenaltyShootoutHud,
  PlayerCustomization,
  TrainingDrill,
} from '../types/game';
import { buildArena, BuiltArena } from './arenaBuilder';
import { buildBallModel, buildTampinhaModel, TampinhaRig } from './tampinhaBuilder';
import { soundEngine } from '../audio/soundEngine';

// Pre-allocated math helpers (zero GC inside tick)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();

interface SimPlayer {
  id: string;
  name: string;
  team: 'home' | 'away';
  isUser: boolean;
  isKeeper: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  kickCooldown: number;
  holdTimer: number;
  spinAnim: number;
  rig: TampinhaRig;
  trailTimer: number;
  targetPos?: THREE.Vector3;
  targetYaw?: number;
}

interface ReplayFrame {
  ballPos: [number, number, number];
  ballQuat: [number, number, number, number];
  players: { x: number; y: number; z: number; yaw: number }[];
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudState) => void;
  onGoalScored: (team: 'home' | 'away', isUserScorer: boolean, shotKmh: number, wasChip: boolean) => void;
  onMatchEnded: (won: boolean, scoreHome: number, scoreAway: number, wasPenaltyShootout: boolean) => void;
  onShotStats: (kmh: number) => void;
  onTargetHit: () => void;
}

const BOT_GLASSES: GlassesStyle[] = [
  'none',
  'aviator',
  'street-shades',
  'cyber-visor',
  'retro-round',
  'pixel-thug',
  'ski-pro',
];
const BOT_HATS: HatStyle[] = ['none', 'none', 'snapback', 'headband', 'beanie'];

export class FootballGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();

  private currentArena: BuiltArena | null = null;
  private arenaSpec: ArenaSpec = ARENA_SPECS.futsal;
  private ballObj: ReturnType<typeof buildBallModel> | null = null;
  private ballPos = new THREE.Vector3(0, 0.28, 0);
  private ballVel = new THREE.Vector3(0, 0, 0);
  private ballSpinY = 0;
  private ballRadius = 0.28;
  private lastTouchPlayerId = '';
  private lastShotWasChip = false;
  private lastShotKmh = 0;
  private lastSpinRpm = 0;

  private players: SimPlayer[] = [];
  private userPlayer: SimPlayer | null = null;
  private userCustom: PlayerCustomization;
  private matchSettings: MatchSettings;

  // Match & state
  private phase: HudState['phase'] = 'menu';
  private cameraMode: CameraMode = 'pro';
  private scoreHome = 0;
  private scoreAway = 0;
  private timeRemaining = 180;
  private isOvertime = false;
  private paused = false;

  // Pro Camera & controls
  private aimYaw = Math.PI / 2; // Facing +X
  private aimPitch = 0.12;
  private camYaw = Math.PI / 2;
  private keys = new Set<string>();
  private mouseDownLeft = false;
  private shotCharge = 0;
  private curveBias = 0;
  private pointerLocked = false;
  private pointerLockBlocked = false;
  private touchActive = false;
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;
  private isDraggingMouse = false;
  private touchMoveF = 0;
  private touchMoveR = 0;
  private touchShooting = false;

  // Goal & Replay
  private goalTimer = 0;
  private goalScorerId = '';
  private goalScorerName = '';
  private goalTeam: 'home' | 'away' | null = null;
  private goalCelebration: GoalCelebrationType = 'backflip';
  private celebrationCycle = 0;
  private celebrationSparkTimer = 0;
  private replayFrames: ReplayFrame[] = [];
  private replayIndex = 0;
  private replayAngle = 0;

  // Training
  private trainingDrill: TrainingDrill = 'free';
  private trainingScore = 0;
  private launcherTimer = 0;

  // Cup, Penalty Shootout & Online Multiplayer
  private cupLabel: string | null = null;
  private isPenaltyShootout = false;
  private penaltyTurn: 'home' | 'away' = 'home';
  private penaltyRound = 1;
  private penaltyStage: 'ready' | 'ball-moving' | 'result' = 'ready';
  private penaltyStageTimer = 0;
  private penaltyTurnTimer = 12;
  private penaltyHomeResults: PenaltyResult[] = [];
  private penaltyAwayResults: PenaltyResult[] = [];
  private penaltyUserDive: PenaltyDiveDir | null = null;
  private penaltyAiTargetDir: PenaltyDiveDir = 'center';
  private penaltyKeeperTouched = false;
  private penaltyAiWindup = false;
  private penaltyBannerText = '';
  private penaltyWinner: 'home' | 'away' | null = null;

  private isOnline = false;
  private onlineRoomCode: string | null = null;
  private onlineSelfId = '';
  private onlineInputSender: ((input: Record<string, unknown>) => void) | null = null;
  private onlineInputTimer = 0;
  private onlinePendingActions = {
    jump: false,
    pass: false,
    chip: false,
    shootPower: 0,
  };
  private onlineEndedReported = false;

  // Particles
  private particles: Particle[] = [];
  private particleGeo = new THREE.SphereGeometry(0.09, 6, 6);

  // Lights
  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private envTexture: THREE.Texture | null = null;
  private hudSyncTimer = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    initialCustom: PlayerCustomization,
    initialSettings: MatchSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.userCustom = { ...initialCustom };
    this.matchSettings = { ...initialSettings };
    this.callbacks = callbacks;

    this.isSoftwareGl = this.detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      450,
    );

    // Studio environment reflection via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    pmrem.dispose();

    this.setupLights();
    this.setupEvents();
    this.loadScenario(this.matchSettings.arena, 'menu');

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.tick();
  }

  private detectSoftwareWebGL(): boolean {
    const testCanvas = document.createElement('canvas');
    const gl = testCanvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private setupLights(): void {
    this.hemiLight = new THREE.HemisphereLight('#c7e2ff', '#1e293b', 0.72);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#fff5e4', 1.65);
    this.keyLight.position.set(22, 34, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 110;
    const d = 42;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight('#7dd3fc', 0.55);
    this.rimLight.position.set(-24, 16, -22);
    this.scene.add(this.rimLight);
  }

  private setupEvents(): void {
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('mousedown', this.onMouseDown);
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    if (this.pointerLocked) {
      this.pointerLockBlocked = false;
    }
    this.emitHud();
  };

  private onPointerLockError = (): void => {
    this.pointerLockBlocked = true;
    this.emitHud();
  };

  public setTouchActive(active: boolean): void {
    this.touchActive = active;
  }

  public requestCameraLock(touchEnabled = this.touchActive): void {
    this.touchActive = touchEnabled;
    if (touchEnabled || this.pointerLocked || this.disposed) return;
    const canvas = this.renderer.domElement;
    if (!canvas.requestPointerLock) {
      this.pointerLockBlocked = true;
      return;
    }
    try {
      const maybePromise = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          this.pointerLockBlocked = true;
        });
      }
    } catch {
      this.pointerLockBlocked = true;
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
      return;
    }
    if (this.phase === 'menu' || this.phase === 'locker') return;
    const code = e.code;
    this.keys.add(code);

    if (this.isPenaltyShootout && this.phase === 'playing' && !this.paused && this.penaltyTurn === 'away' && this.penaltyStage === 'ready' && !this.penaltyAiWindup) {
      if (code === 'KeyA' || code === 'ArrowLeft') {
        this.choosePenaltyDive('left');
        return;
      } else if (code === 'KeyW' || code === 'ArrowUp') {
        this.choosePenaltyDive('center');
        return;
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        this.choosePenaltyDive('right');
        return;
      }
    }

    if (code === 'Tab' || code === 'KeyV') {
      e.preventDefault();
      this.cameraMode = this.cameraMode === 'pro-ballcam' ? 'pro' : 'pro-ballcam';
      this.emitHud();
    } else if (code === 'KeyC') {
      this.cycleCameraMode();
    } else if (code === 'Space') {
      e.preventDefault();
      if (this.phase === 'replay' && !this.isOnline) {
        this.finishGoalCycle();
      } else if (this.phase === 'playing' && !this.paused && this.userPlayer && !this.isPenaltyShootout) {
        if (this.isOnline) {
          this.onlinePendingActions.jump = true;
        } else if (this.userPlayer.pos.y <= 0.04) {
          this.userPlayer.vel.y = 6.9;
        }
      }
    } else if (code === 'KeyE') {
      if (this.phase === 'playing' && !this.paused) {
        if (this.isOnline) this.onlinePendingActions.pass = true;
        else this.handlePassOrCall();
      }
    } else if (code === 'KeyQ') {
      if (this.phase === 'playing' && !this.paused) {
        if (this.isOnline) this.onlinePendingActions.chip = true;
        else this.handleChipShot();
      }
    } else if (code === 'KeyR') {
      if (this.phase === 'playing' && this.arenaSpec.id === 'training' && !this.isOnline) {
        this.resetTrainingBall();
      }
    } else if (code === 'Escape') {
      if (this.phase === 'playing' && !this.pointerLocked && !this.isOnline) {
        this.togglePause();
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase === 'replay') {
      this.replayAngle = (this.replayAngle + 1) % 3;
      this.emitHud();
      return;
    }
    if (this.phase !== 'playing' || this.paused) return;

    if (!this.pointerLocked && !this.touchActive && (this.cameraMode === 'pro' || this.cameraMode === 'pro-ballcam')) {
      this.requestCameraLock(this.touchActive);
    }

    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.isDraggingMouse = true;
    } else if (e.button === 2) {
      if (this.isOnline) this.onlinePendingActions.pass = true;
      else this.handlePassOrCall();
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      if (this.mouseDownLeft && this.phase === 'playing' && !this.paused) {
        const pwr = 0.32 + this.shotCharge * 0.68;
        if (this.isOnline) {
          this.onlinePendingActions.shootPower = pwr;
        } else {
          this.releaseShot(pwr);
        }
      }
      this.mouseDownLeft = false;
      this.isDraggingMouse = false;
      this.shotCharge = 0;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.paused) {
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      return;
    }
    const overCanvas = e.target === this.renderer.domElement;
    const desktopHoverAim =
      !this.touchActive &&
      overCanvas &&
      (this.pointerLockBlocked || this.cameraMode === 'pro' || this.cameraMode === 'pro-ballcam');
    if (this.pointerLocked || this.isDraggingMouse || desktopHoverAim) {
      let dx = e.movementX;
      let dy = e.movementY;
      if (dx === 0 && dy === 0 && !this.pointerLocked && this.lastMouseX !== null && this.lastMouseY !== null) {
        dx = e.clientX - this.lastMouseX;
        dy = e.clientY - this.lastMouseY;
      }
      if (Math.abs(dx) < 160 && Math.abs(dy) < 160) {
        const sens = this.pointerLocked ? 0.0028 : 0.0036;
        this.aimYaw -= dx * sens;
        this.aimPitch = THREE.MathUtils.clamp(this.aimPitch + dy * sens * 0.7, -0.18, 0.45);
        this.curveBias = THREE.MathUtils.clamp(this.curveBias - dx * 0.015, -1, 1);
      }
    }
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  public updateCustomization(custom: PlayerCustomization): void {
    this.userCustom = { ...custom };
    if (this.phase === 'menu' || this.phase === 'locker') {
      this.loadScenario(this.matchSettings.arena, this.phase);
    } else if (this.userPlayer && !this.isOnline) {
      this.userPlayer.name = this.userCustom.name || 'CRAQUE';
      const pos = this.userPlayer.pos.clone();
      const yaw = this.userPlayer.yaw;
      this.disposeRig(this.userPlayer.rig);
      const isTeamMatch = this.arenaSpec.id !== 'training';
      const newRig = buildTampinhaModel(this.userCustom, this.maxAnisotropy, {
        includeGroundGuides: true,
        isSoftwareGl: this.isSoftwareGl,
        teamColor: isTeamMatch ? '#0ea5e9' : undefined,
        showNameTag: isTeamMatch,
        isKeeper: this.userPlayer.isKeeper,
      });
      newRig.root.position.copy(pos);
      newRig.root.rotation.y = yaw;
      this.scene.add(newRig.root);
      this.userPlayer.rig = newRig;
    }
  }

  public startMatch(settings: MatchSettings, cupLabel: string | null = null): void {
    this.isOnline = false;
    this.isPenaltyShootout = false;
    this.penaltyWinner = null;
    this.onlineRoomCode = null;
    this.onlineInputSender = null;
    this.cupLabel = cupLabel;
    this.matchSettings = { ...settings };
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.isOvertime = false;
    this.timeRemaining = settings.durationSec;
    this.paused = false;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.shotCharge = 0;
    this.trainingScore = 0;
    this.trainingDrill = 'free';
    this.lastShotKmh = 0;
    this.lastSpinRpm = 0;
    this.lastShotWasChip = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.loadScenario(settings.arena, 'playing');
    soundEngine.playWhistle('start');
    this.requestCameraLock(this.touchActive);
    this.emitHud();
  }

  public startPenaltyShootout(arena: ArenaId = 'futsal', difficulty: Difficulty = 'pro', cupLabel: string | null = null): void {
    const validArena: ArenaId = arena === 'training' ? 'futsal' : arena;
    this.isOnline = false;
    this.onlineRoomCode = null;
    this.onlineInputSender = null;
    this.cupLabel = cupLabel;
    this.matchSettings = {
      arena: validArena,
      teamSize: 2,
      durationSec: 120,
      difficulty,
      playerRole: 'outfield',
    };
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.isOvertime = false;
    this.timeRemaining = 0;
    this.paused = false;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.shotCharge = 0;
    this.lastShotKmh = 0;
    this.lastSpinRpm = 0;
    this.lastShotWasChip = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.initPenaltyShootoutState();
    this.loadScenario(validArena, 'playing');
    this.setupPenaltyTurn();
    soundEngine.playWhistle('start');
    this.requestCameraLock(this.touchActive);
    this.emitHud();
  }

  private transitionMatchToPenaltyShootout(): void {
    if (this.matchSettings.teamSize < 2) {
      // Ensure keepers exist for shootout
      this.matchSettings = { ...this.matchSettings, teamSize: 2 };
      this.loadScenario(this.arenaSpec.id, 'playing');
    }
    this.initPenaltyShootoutState();
    this.setupPenaltyTurn();
    soundEngine.playWhistle('start');
    this.emitHud();
  }

  private initPenaltyShootoutState(): void {
    this.isPenaltyShootout = true;
    this.penaltyTurn = 'home';
    this.penaltyRound = 1;
    this.penaltyStage = 'ready';
    this.penaltyStageTimer = 0;
    this.penaltyTurnTimer = 14;
    this.penaltyHomeResults = ['pending', 'pending', 'pending', 'pending', 'pending'];
    this.penaltyAwayResults = ['pending', 'pending', 'pending', 'pending', 'pending'];
    this.penaltyUserDive = null;
    this.penaltyAiTargetDir = 'center';
    this.penaltyKeeperTouched = false;
    this.penaltyAiWindup = false;
    this.penaltyBannerText = 'SUA VEZ DE COBRAR!';
    this.penaltyWinner = null;
  }

  public choosePenaltyDive(dir: PenaltyDiveDir): void {
    if (
      !this.isPenaltyShootout ||
      this.penaltyTurn !== 'away' ||
      this.penaltyStage !== 'ready' ||
      this.penaltyAiWindup
    ) {
      return;
    }
    this.penaltyUserDive = dir;
    this.penaltyAiWindup = true;
    this.penaltyTurnTimer = 0.45;
    this.penaltyBannerText =
      dir === 'left'
        ? 'GOLEIRO VAI PULAR NA ESQUERDA!'
        : dir === 'right'
          ? 'GOLEIRO VAI PULAR NA DIREITA!'
          : 'GOLEIRO FICA NO CENTRO!';
    this.emitHud();
  }

  public startOnlineMatch(
    room: OnlineRoomState,
    selfId: string,
    sendInput: (input: Record<string, unknown>) => void,
  ): void {
    this.isOnline = true;
    this.isPenaltyShootout = false;
    this.penaltyWinner = null;
    this.onlineRoomCode = room.code;
    this.onlineSelfId = selfId;
    this.onlineInputSender = sendInput;
    this.onlineEndedReported = false;
    this.cupLabel = null;
    const selfPlayer = room.players.find((p) => p.id === selfId);
    this.matchSettings = {
      arena: room.arena,
      teamSize: room.teamSize,
      durationSec: 180,
      difficulty: 'pro',
      playerRole: 'outfield',
    };
    this.scoreHome = 0;
    this.scoreAway = 0;
    this.isOvertime = false;
    this.timeRemaining = 180;
    this.paused = false;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.shotCharge = 0;
    this.lastShotKmh = 0;
    this.lastSpinRpm = 0;
    this.lastShotWasChip = false;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.loadScenario(room.arena, 'playing', true);
    this.aimYaw = selfPlayer?.team === 'away' ? -Math.PI / 2 : Math.PI / 2;
    this.camYaw = this.aimYaw;
    soundEngine.playWhistle('start');
    this.requestCameraLock(this.touchActive);
    this.emitHud();
  }

  public applyOnlineSnapshot(snap: OnlineSnapshot): void {
    if (!this.isOnline || this.disposed) return;

    const prevPhase = this.phase;
    this.phase = snap.phase;
    this.scoreHome = snap.scoreHome;
    this.scoreAway = snap.scoreAway;
    this.timeRemaining = snap.timeRemaining;
    this.isOvertime = snap.isOvertime;
    this.goalScorerId = snap.goalScorerId || '';
    this.goalScorerName = snap.goalScorerName;
    this.goalTeam = snap.goalTeam;
    if (snap.goalCelebration) this.goalCelebration = snap.goalCelebration;
    this.lastShotKmh = snap.lastShotKmh;
    this.lastSpinRpm = snap.lastSpinRpm;
    if (prevPhase === 'goal' && snap.phase === 'playing') {
      for (const p of this.players) {
        p.rig.bodyGroup.rotation.set(0, 0, 0);
      }
    }

    if (snap.events) {
      for (const ev of snap.events) {
        if (ev.kind === 'kick') soundEngine.playKick(ev.power ?? 0.5, ev.spin ?? 0);
        else if (ev.kind === 'bounce') soundEngine.playBounce(6);
        else if (ev.kind === 'post') soundEngine.playPostClang(12);
        else if (ev.kind === 'whistle') soundEngine.playWhistle('start');
        else if (ev.kind === 'catch') soundEngine.playBounce(3.5);
        else if (ev.kind === 'goal') {
          soundEngine.playWhistle('goal');
          soundEngine.playCrowdGoal();
          this.spawnSparks(this.ballPos, snap.goalTeam === 'home' ? '#38bdf8' : '#ef4444', 28);
        }
      }
    }

    if (snap.phase === 'ended' && !this.onlineEndedReported) {
      this.onlineEndedReported = true;
      this.keys.clear();
      this.mouseDownLeft = false;
      this.shotCharge = 0;
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      const me = this.players.find((p) => p.id === this.onlineSelfId);
      const myTeam = me?.team ?? 'home';
      const won = myTeam === 'home' ? snap.scoreHome > snap.scoreAway : snap.scoreAway > snap.scoreHome;
      this.callbacks.onMatchEnded(won, snap.scoreHome, snap.scoreAway, false);
    } else if (snap.phase === 'playing') {
      this.onlineEndedReported = false;
    }

    // Update ball target
    this.ballPos.set(snap.ball.x, snap.ball.y, snap.ball.z);
    this.ballVel.set(snap.ball.vx, snap.ball.vy, snap.ball.vz);
    this.ballSpinY = snap.ball.spinY;

    // Sync players list if roster changed
    const incomingIds = new Set(snap.players.map((p) => p.id));
    if (this.players.length !== snap.players.length || this.players.some((p) => !incomingIds.has(p.id))) {
      this.players.forEach((p) => this.disposeRig(p.rig));
      this.players = [];
      this.userPlayer = null;
      for (const sp of snap.players) {
        const isMe = sp.id === this.onlineSelfId;
        const teamBlue = '#0ea5e9';
        const teamRed = '#ef4444';
        const rig = buildTampinhaModel(sp.custom, this.maxAnisotropy, {
          includeGroundGuides: isMe,
          isSoftwareGl: this.isSoftwareGl,
          teamColor: sp.team === 'home' ? teamBlue : teamRed,
          showNameTag: true,
          isKeeper: sp.isKeeper,
        });
        this.scene.add(rig.root);
        const simP: SimPlayer = {
          id: sp.id,
          name: sp.name,
          team: sp.team,
          isUser: isMe,
          isKeeper: sp.isKeeper,
          pos: new THREE.Vector3(sp.x, sp.y, sp.z),
          vel: new THREE.Vector3(sp.vx, 0, sp.vz),
          yaw: sp.yaw,
          kickCooldown: 0,
          holdTimer: 0,
          spinAnim: sp.spinAnim,
          rig,
          trailTimer: 0,
          targetPos: new THREE.Vector3(sp.x, sp.y, sp.z),
          targetYaw: sp.yaw,
        };
        this.players.push(simP);
        if (isMe) this.userPlayer = simP;
      }
    } else {
      for (const sp of snap.players) {
        const local = this.players.find((p) => p.id === sp.id);
        if (!local) continue;
        if (!local.targetPos) local.targetPos = new THREE.Vector3();
        local.targetPos.set(sp.x, sp.y, sp.z);
        local.targetYaw = sp.yaw;
        local.vel.set(sp.vx, 0, sp.vz);
        local.spinAnim = sp.spinAnim;
      }
    }
  }

  public returnToMenu(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.isOnline = false;
    this.isPenaltyShootout = false;
    this.penaltyWinner = null;
    this.onlineRoomCode = null;
    this.onlineInputSender = null;
    this.cupLabel = null;
    this.paused = false;
    this.touchMoveF = 0;
    this.touchMoveR = 0;
    this.touchShooting = false;
    this.shotCharge = 0;
    this.loadScenario(this.matchSettings.arena, 'menu');
    this.emitHud();
  }

  public setTouchMove(moveF: number, moveR: number): void {
    this.touchMoveF = THREE.MathUtils.clamp(moveF, -1, 1);
    this.touchMoveR = THREE.MathUtils.clamp(moveR, -1, 1);
  }

  public addTouchAim(dx: number, dy: number): void {
    if (this.phase !== 'playing' || this.paused) return;
    const sens = 0.0055;
    this.aimYaw -= dx * sens;
    this.aimPitch = THREE.MathUtils.clamp(this.aimPitch + dy * sens * 0.65, -0.18, 0.45);
    this.curveBias = THREE.MathUtils.clamp(this.curveBias - dx * 0.02, -1, 1);
  }

  public setTouchShoot(pressed: boolean): void {
    if (pressed) {
      if (this.phase === 'playing' && !this.paused) {
        this.touchShooting = true;
      }
      return;
    }
    if (this.touchShooting && this.phase === 'playing' && !this.paused) {
      const pwr = 0.32 + this.shotCharge * 0.68;
      if (this.isOnline) {
        this.onlinePendingActions.shootPower = pwr;
      } else {
        this.releaseShot(pwr);
      }
    }
    this.touchShooting = false;
    this.shotCharge = 0;
  }

  public triggerTouchChip(): void {
    if (this.phase !== 'playing' || this.paused) return;
    if (this.isOnline) this.onlinePendingActions.chip = true;
    else this.handleChipShot();
  }

  public triggerTouchPass(): void {
    if (this.phase !== 'playing' || this.paused) return;
    if (this.isOnline) this.onlinePendingActions.pass = true;
    else this.handlePassOrCall();
  }

  public triggerTouchJump(): void {
    if (this.phase === 'replay' && !this.isOnline) {
      this.finishGoalCycle();
      return;
    }
    if (this.phase !== 'playing' || this.paused || !this.userPlayer) return;
    if (this.isOnline) {
      this.onlinePendingActions.jump = true;
    } else if (this.userPlayer.pos.y <= 0.04) {
      this.userPlayer.vel.y = 6.9;
    }
  }

  public setPhase(phase: HudState['phase']): void {
    this.phase = phase;
    if (phase !== 'playing' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['pro', 'pro-ballcam', 'broadcast', 'overhead'];
    const next = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.cameraMode = next;
    this.emitHud();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.emitHud();
  }

  public setTrainingDrill(drill: TrainingDrill): void {
    this.trainingDrill = drill;
    this.launcherTimer = 0.8;
    if (drill === 'free-kick') {
      if (this.userPlayer) {
        this.userPlayer.pos.set(7.5, 0, 0);
        this.userPlayer.vel.set(0, 0, 0);
        this.aimYaw = Math.PI / 2;
        this.camYaw = Math.PI / 2;
      }
      this.ballPos.set(9.4, this.ballRadius, 0);
      this.ballVel.set(0, 0, 0);
      this.ballSpinY = 0;
    } else {
      this.resetTrainingBall();
    }
    this.emitHud();
  }

  public resetTrainingBall(): void {
    if (!this.userPlayer) return;
    _forward.set(Math.sin(this.aimYaw), 0, Math.cos(this.aimYaw));
    this.ballPos.set(
      THREE.MathUtils.clamp(this.userPlayer.pos.x + _forward.x * 2.2, -this.arenaSpec.halfLength + 2, this.arenaSpec.halfLength - 2),
      this.ballRadius,
      THREE.MathUtils.clamp(this.userPlayer.pos.z + _forward.z * 2.2, -this.arenaSpec.halfWidth + 2, this.arenaSpec.halfWidth - 2),
    );
    this.ballVel.set(0, 0, 0);
    this.ballSpinY = 0;
  }

  public togglePause(): void {
    if (this.phase !== 'playing') return;
    this.paused = !this.paused;
    this.keys.clear();
    this.mouseDownLeft = false;
    this.shotCharge = 0;
    if (this.paused && document.pointerLockElement) {
      document.exitPointerLock?.();
    } else if (!this.paused) {
      this.requestCameraLock(this.touchActive);
    }
    this.emitHud();
  }

  public toggleMute(): void {
    soundEngine.setMuted(!soundEngine.isMuted());
    this.emitHud();
  }

  public skipReplay(): void {
    if (this.phase === 'replay') {
      this.finishGoalCycle();
    }
  }

  public cycleReplayAngle(): void {
    this.replayAngle = (this.replayAngle + 1) % 3;
    this.emitHud();
  }

  private clearScenario(): void {
    if (this.currentArena) {
      this.scene.remove(this.currentArena.group);
      this.currentArena.disposables.forEach((d) => d.dispose());
      this.currentArena = null;
    }
    if (this.ballObj) {
      this.scene.remove(this.ballObj.group);
      this.ballObj.disposables.forEach((d) => d.dispose());
      this.ballObj = null;
    }
    this.players.forEach((p) => this.disposeRig(p.rig));
    this.players = [];
    this.userPlayer = null;
    this.replayFrames = [];
    this.particles.forEach((pt) => {
      this.scene.remove(pt.mesh);
      (pt.mesh.material as THREE.Material).dispose();
    });
    this.particles = [];
  }

  private disposeRig(rig: TampinhaRig): void {
    this.scene.remove(rig.root);
    rig.disposables.forEach((d) => d.dispose());
  }

  public loadScenario(arenaId: ArenaId, nextPhase: HudState['phase'], skipLocalSpawn = false): void {
    this.clearScenario();
    this.phase = nextPhase;
    this.arenaSpec = ARENA_SPECS[arenaId];

    // Sky & Fog matched seamlessly
    const bgColor = new THREE.Color(this.arenaSpec.skyColor);
    this.scene.background = bgColor;
    this.scene.fog = new THREE.FogExp2(this.arenaSpec.skyColor, this.arenaSpec.fogDensity);

    // Arena-tuned lighting
    if (arenaId === 'training') {
      this.keyLight.color.set('#fff3d6');
      this.keyLight.intensity = 1.85;
      this.hemiLight.color.set('#bae6fd');
      this.hemiLight.groundColor.set('#14532d');
    } else if (arenaId === 'futsal') {
      this.keyLight.color.set('#f8fafc');
      this.keyLight.intensity = 1.65;
      this.hemiLight.color.set('#e2e8f0');
      this.hemiLight.groundColor.set('#0f2a5c');
    } else if (arenaId === 'street') {
      this.keyLight.color.set('#fed7aa');
      this.keyLight.intensity = 1.45;
      this.hemiLight.color.set('#38bdf8');
      this.hemiLight.groundColor.set('#0f172a');
    } else {
      this.keyLight.color.set('#f8fafc');
      this.keyLight.intensity = 1.75;
      this.hemiLight.color.set('#93c5fd');
      this.hemiLight.groundColor.set('#064e3b');
    }

    this.currentArena = buildArena(this.arenaSpec, this.maxAnisotropy, this.isSoftwareGl);
    this.scene.add(this.currentArena.group);

    // Ball radius slightly smaller in Futsal
    this.ballRadius = arenaId === 'futsal' ? 0.25 : 0.28;
    const ballStyle = arenaId === 'futsal' ? 'futsal-pro' : this.userCustom.ballStyle;
    this.ballObj = buildBallModel(ballStyle, this.ballRadius, this.maxAnisotropy, this.isSoftwareGl);
    this.scene.add(this.ballObj.group);

    if (!skipLocalSpawn) {
      this.spawnEntities();
      this.resetKickoffPositions();
    }
    this.emitHud();
  }

  private spawnEntities(): void {
    const isTraining = this.arenaSpec.id === 'training';
    const teamSize = isTraining ? 1 : this.matchSettings.teamSize;
    const homeTeamBlue = '#0ea5e9';
    const awayTeamRed = '#ef4444';

    // User Player (always outfield - Linha)
    const userRig = buildTampinhaModel(this.userCustom, this.maxAnisotropy, {
      includeGroundGuides: true,
      isSoftwareGl: this.isSoftwareGl,
      teamColor: isTraining ? undefined : homeTeamBlue,
      showNameTag: !isTraining,
      isKeeper: false,
    });
    this.scene.add(userRig.root);
    this.userPlayer = {
      id: 'user',
      name: this.userCustom.name || 'CRAQUE',
      team: 'home',
      isUser: true,
      isKeeper: false,
      pos: new THREE.Vector3(-4, 0, 0),
      vel: new THREE.Vector3(),
      yaw: Math.PI / 2,
      kickCooldown: 0,
      holdTimer: 0,
      spinAnim: 0,
      rig: userRig,
      trailTimer: 0,
    };
    this.players.push(this.userPlayer);

    if (isTraining) {
      return;
    }

    // Home AI Teammates (all blue tampinhas!)
    for (let i = 1; i < teamSize; i++) {
      const isKeeper = teamSize >= 2 && i === teamSize - 1;
      const custom: PlayerCustomization = {
        ...this.userCustom,
        name: isKeeper ? 'GOLEIRO' : `ALIADO ${i + 1}`,
        number: isKeeper ? 1 : i + 7,
        primaryColor: homeTeamBlue,
        secondaryColor: '#f8fafc',
        glasses: BOT_GLASSES[(i * 2) % BOT_GLASSES.length],
        hat: isKeeper ? 'snapback' : BOT_HATS[i % BOT_HATS.length],
        pattern: i % 2 === 0 ? 'sash' : 'stripes',
        trail: 'none',
      };
      const rig = buildTampinhaModel(custom, this.maxAnisotropy, {
        isSoftwareGl: this.isSoftwareGl,
        teamColor: homeTeamBlue,
        showNameTag: true,
        isKeeper,
      });
      this.scene.add(rig.root);
      this.players.push({
        id: `home_${i}`,
        name: custom.name,
        team: 'home',
        isUser: false,
        isKeeper,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        yaw: Math.PI / 2,
        kickCooldown: 0,
        holdTimer: 0,
        spinAnim: 0,
        rig,
        trailTimer: 0,
      });
    }

    // Away AI Opponents (all red tampinhas!)
    const awayNames = ['VIPER', 'TROVÃO', 'TITÃ', 'FENÔMENO'];
    for (let i = 0; i < teamSize; i++) {
      const isKeeper = teamSize >= 2 && i === teamSize - 1;
      const custom: PlayerCustomization = {
        name: awayNames[i % awayNames.length],
        number: isKeeper ? 12 : i + 9,
        capStyle: i === 0 ? 'bottle-ribbed' : 'chrome-pro',
        primaryColor: awayTeamRed,
        secondaryColor: '#f8fafc',
        rimColor: awayTeamRed,
        pattern: i % 2 === 0 ? 'sash' : 'chevron',
        glasses: BOT_GLASSES[(i + 1) % BOT_GLASSES.length],
        glassesTint: '#090d14',
        hat: isKeeper ? 'headband' : BOT_HATS[(i + 2) % BOT_HATS.length],
        trail: 'none',
        ballStyle: this.userCustom.ballStyle,
      };
      const rig = buildTampinhaModel(custom, this.maxAnisotropy, {
        isSoftwareGl: this.isSoftwareGl,
        teamColor: awayTeamRed,
        showNameTag: true,
        isKeeper,
      });
      this.scene.add(rig.root);
      this.players.push({
        id: `away_${i}`,
        name: custom.name,
        team: 'away',
        isUser: false,
        isKeeper,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        yaw: -Math.PI / 2,
        kickCooldown: 0,
        holdTimer: 0,
        spinAnim: 0,
        rig,
        trailTimer: 0,
      });
    }
  }

  private resetKickoffPositions(): void {
    const { halfLength } = this.arenaSpec;
    this.ballPos.set(0, this.ballRadius, 0);
    this.ballVel.set(0, 0, 0);
    this.ballSpinY = 0;
    this.replayFrames = [];

    let homeFieldIdx = 0;
    let awayFieldIdx = 0;

    for (const p of this.players) {
      p.vel.set(0, 0, 0);
      p.holdTimer = 0;
      p.kickCooldown = 0;
      if (p.team === 'home') {
        p.yaw = Math.PI / 2;
        if (p.isKeeper) {
          p.pos.set(-halfLength + 1.6, 0, 0);
        } else {
          if (homeFieldIdx === 0) {
            p.pos.set(-4.2, 0, 0);
          } else {
            const zOff = (homeFieldIdx % 2 === 0 ? 1 : -1) * 4.5;
            p.pos.set(-8.5 - homeFieldIdx * 2, 0, zOff);
          }
          homeFieldIdx++;
        }
      } else {
        p.yaw = -Math.PI / 2;
        if (p.isKeeper) {
          p.pos.set(halfLength - 1.6, 0, 0);
        } else {
          const zOff = (awayFieldIdx % 2 === 0 ? -1 : 1) * 4.2;
          p.pos.set(5.5 + awayFieldIdx * 3.5, 0, awayFieldIdx === 0 ? 0 : zOff);
          awayFieldIdx++;
        }
      }
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.yaw;
    }

    this.aimYaw = Math.PI / 2;
    this.camYaw = Math.PI / 2;
  }

  private isInOwnBox(p: SimPlayer): boolean {
    const ownGoalX = p.team === 'home' ? -this.arenaSpec.halfLength : this.arenaSpec.halfLength;
    const boxDepth = Math.min(7.5, Math.max(5.5, this.arenaSpec.halfLength * 0.28));
    const boxHalfZ = this.arenaSpec.goalWidth * 0.9;
    return Math.abs(p.pos.x - ownGoalX) <= boxDepth && Math.abs(p.pos.z) <= boxHalfZ;
  }

  private handlePassOrCall(): void {
    if (!this.userPlayer) return;
    if (this.isPenaltyShootout) {
      if (this.penaltyTurn === 'home' && this.penaltyStage === 'ready') {
        this.releaseShot(0.45);
      }
      return;
    }
    const distToBall = this.userPlayer.pos.distanceTo(this.ballPos);
    const reach = 1.9;
    const yReach = 1.5;

    if (distToBall < reach && this.ballPos.y < yReach) {
      // Crisp Pass toward aim or best forward teammate
      _forward.set(Math.sin(this.aimYaw), 0, Math.cos(this.aimYaw)).normalize();
      let bestDir = _forward.clone();
      let bestDot = 0.72;

      for (const mate of this.players) {
        if (mate.team === 'home' && !mate.isUser) {
          _v1.subVectors(mate.pos, this.userPlayer.pos).setY(0);
          const d = _v1.length();
          if (d > 2 && d < 28) {
            _v1.normalize();
            const dot = _v1.dot(_forward);
            if (dot > bestDot) {
              bestDot = dot;
              bestDir = _v1.clone();
            }
          }
        }
      }

      this.ballVel.set(bestDir.x * 16.5, 1.8, bestDir.z * 16.5);
      this.ballSpinY = 0;
      this.lastShotWasChip = false;
      this.userPlayer.kickCooldown = 0.28;
      this.lastTouchPlayerId = this.userPlayer.id;
      this.recordShotTelemetry(this.ballVel.length(), 0);
      soundEngine.playKick(0.35, 0);
    } else {
      // Call for pass from AI teammate
      for (const mate of this.players) {
        if (mate.team === 'home' && !mate.isUser && mate.pos.distanceTo(this.ballPos) < 2.4) {
          _v1.subVectors(this.userPlayer.pos, this.ballPos).setY(0).normalize();
          const leadSpeed = 15.5;
          mate.kickCooldown = 0.45;
          this.ballVel.set(_v1.x * leadSpeed + this.userPlayer.vel.x * 0.4, 1.5, _v1.z * leadSpeed + this.userPlayer.vel.z * 0.4);
          this.lastTouchPlayerId = mate.id;
          this.lastShotWasChip = false;
          soundEngine.playKick(0.3, 0);
          break;
        }
      }
    }
  }

  private handleChipShot(): void {
    if (!this.userPlayer) return;
    if (this.isPenaltyShootout) {
      if (this.penaltyTurn !== 'home' || this.penaltyStage !== 'ready') return;
      const clampedYaw = THREE.MathUtils.clamp(this.aimYaw, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5);
      _forward.set(Math.sin(clampedYaw), 0, Math.cos(clampedYaw)).normalize();
      this.ballVel.set(_forward.x * 13.6, 8.6, _forward.z * 13.6);
      this.ballSpinY = 0;
      this.lastShotWasChip = true;
      this.userPlayer.kickCooldown = 0.4;
      this.lastTouchPlayerId = this.userPlayer.id;
      const kmh = this.recordShotTelemetry(this.ballVel.length(), 0);
      this.callbacks.onShotStats(kmh);
      soundEngine.playKick(0.6, 0);
      this.spawnSparks(this.ballPos, '#38bdf8', 9);
      this.beginPenaltyBallFlight();
      return;
    }

    const dist = this.userPlayer.pos.distanceTo(this.ballPos);
    if (dist > 1.95 || this.ballPos.y > 1.7) return;

    _forward.set(Math.sin(this.aimYaw), 0, Math.cos(this.aimYaw)).normalize();
    let lateral = this.curveBias;
    if (this.keys.has('KeyA')) lateral += 0.5;
    if (this.keys.has('KeyD')) lateral -= 0.5;

    this.ballVel.set(
      _forward.x * 13.8 + this.userPlayer.vel.x * 0.2,
      9.8,
      _forward.z * 13.8 + this.userPlayer.vel.z * 0.2,
    );
    this.ballSpinY = THREE.MathUtils.clamp(lateral, -1, 1) * 2.2;
    this.lastShotWasChip = true;
    this.userPlayer.kickCooldown = 0.28;
    this.lastTouchPlayerId = this.userPlayer.id;

    const kmh = this.recordShotTelemetry(this.ballVel.length(), this.ballSpinY);
    this.callbacks.onShotStats(kmh);
    soundEngine.playKick(0.58, this.ballSpinY);
    this.spawnSparks(this.ballPos, '#38bdf8', 9);
  }

  private releaseShot(power: number): void {
    if (!this.userPlayer) return;
    if (this.isPenaltyShootout) {
      if (this.penaltyTurn !== 'home' || this.penaltyStage !== 'ready') return;
      const clampedYaw = THREE.MathUtils.clamp(this.aimYaw, Math.PI / 2 - 0.52, Math.PI / 2 + 0.52);
      _forward.set(Math.sin(clampedYaw), 0, Math.cos(clampedYaw)).normalize();
      let lateral = this.curveBias;
      if (this.keys.has('KeyA')) lateral += 0.55;
      if (this.keys.has('KeyD')) lateral -= 0.55;
      lateral = THREE.MathUtils.clamp(lateral, -1.0, 1.0);
      const shotSpeed = 19.5 * (0.62 + power * 0.52);
      const loft = 1.3 + power * 3.8 + Math.max(0, -this.aimPitch) * 4.2;
      this.ballVel.set(_forward.x * shotSpeed, loft, _forward.z * shotSpeed);
      this.ballSpinY = lateral * (2.5 + power * 4.5);
      this.lastShotWasChip = false;
      this.userPlayer.kickCooldown = 0.4;
      this.lastTouchPlayerId = this.userPlayer.id;
      const kmh = this.recordShotTelemetry(this.ballVel.length(), this.ballSpinY);
      this.callbacks.onShotStats(kmh);
      soundEngine.playKick(power, this.ballSpinY);
      this.spawnSparks(this.ballPos, power > 0.75 ? '#facc15' : '#22d3ee', power > 0.75 ? 12 : 6);
      this.beginPenaltyBallFlight();
      return;
    }

    const dist = this.userPlayer.pos.distanceTo(this.ballPos);
    if (dist > 1.95 || this.ballPos.y > 1.95) return;

    _forward.set(Math.sin(this.aimYaw), 0, Math.cos(this.aimYaw)).normalize();

    // Curve spin from A/D strafing or recent mouse flick
    let lateral = this.curveBias;
    if (this.keys.has('KeyA')) lateral += 0.75;
    if (this.keys.has('KeyD')) lateral -= 0.75;
    lateral = THREE.MathUtils.clamp(lateral, -1.2, 1.2);

    const isVolley = this.userPlayer.pos.y > 0.15 || this.ballPos.y > 0.65;
    const shotSpeed = (isVolley ? 25.5 : 22.0) * (0.55 + power * 0.65);
    const loft = isVolley ? 1.8 + power * 2.2 : 2.2 + power * 5.8 + Math.max(0, -this.aimPitch) * 5;

    this.ballVel.set(
      _forward.x * shotSpeed + this.userPlayer.vel.x * 0.25,
      loft,
      _forward.z * shotSpeed + this.userPlayer.vel.z * 0.25,
    );
    this.ballSpinY = lateral * (3.5 + power * 5.5);
    this.lastShotWasChip = false;
    this.userPlayer.kickCooldown = 0.28;
    this.lastTouchPlayerId = this.userPlayer.id;

    const kmh = this.recordShotTelemetry(this.ballVel.length(), this.ballSpinY);
    this.callbacks.onShotStats(kmh);
    soundEngine.playKick(power, this.ballSpinY);
    this.spawnSparks(this.ballPos, power > 0.75 ? '#facc15' : '#22d3ee', power > 0.75 ? 12 : 6);
  }

  private recordShotTelemetry(speedMs: number, spin: number): number {
    const kmh = Math.round(speedMs * 3.85);
    this.lastShotKmh = kmh;
    this.lastSpinRpm = Math.round(Math.abs(spin) * 95);
    return kmh;
  }

  private spawnSparks(origin: THREE.Vector3, colorHex: string, count: number): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat.clone());
      m.position.set(origin.x, Math.max(0.15, origin.y), origin.z);
      const a = Math.random() * Math.PI * 2;
      const spd = 2 + Math.random() * 5.5;
      const vel = new THREE.Vector3(Math.cos(a) * spd, 2 + Math.random() * 4.5, Math.sin(a) * spd);
      this.scene.add(m);
      this.particles.push({ mesh: m, vel, life: 0.45 + Math.random() * 0.35, maxLife: 0.8 });
    }
    mat.dispose();
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.045);

    if (this.phase === 'menu' || this.phase === 'locker') {
      this.updateMenuShowcase(dt);
    } else if (this.isOnline) {
      this.stepOnlineClient(dt);
    } else if (this.phase === 'playing' && !this.paused) {
      this.stepGameplay(dt);
    } else if (this.phase === 'goal') {
      this.stepGoalCelebration(dt);
    } else if (this.phase === 'replay') {
      this.stepReplay(dt);
    }

    this.updateParticles(dt);
    this.updateArenaAnimations(dt);

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private stepOnlineClient(dt: number): void {
    if (this.keys.has('ArrowLeft')) this.aimYaw += dt * 2.4;
    if (this.keys.has('ArrowRight')) this.aimYaw -= dt * 2.4;
    this.curveBias = THREE.MathUtils.damp(this.curveBias, 0, 6, dt);

    if (this.mouseDownLeft || this.keys.has('KeyK') || this.touchShooting) {
      this.shotCharge = Math.min(1, this.shotCharge + dt * 1.55);
    }

    // Ball cam yaw
    if (this.cameraMode === 'pro-ballcam' && this.userPlayer) {
      _v1.subVectors(this.ballPos, this.userPlayer.pos);
      if (_v1.lengthSq() > 0.25) {
        const targetYaw = Math.atan2(_v1.x, _v1.z);
        let diff = targetYaw - this.aimYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.aimYaw += diff * Math.min(1, dt * 8);
      }
    }

    // Send input to authoritative server at ~30Hz (or immediately on action)
    this.onlineInputTimer += dt;
    const hasPending =
      this.onlinePendingActions.jump ||
      this.onlinePendingActions.pass ||
      this.onlinePendingActions.chip ||
      this.onlinePendingActions.shootPower > 0;

    if (this.onlineInputSender && (this.onlineInputTimer >= 1 / 30 || hasPending)) {
      this.onlineInputTimer = 0;
      let moveF = 0;
      let moveR = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
      if (this.keys.has('KeyD')) moveR += 1;
      if (this.keys.has('KeyA')) moveR -= 1;
      moveF = THREE.MathUtils.clamp(moveF + this.touchMoveF, -1, 1);
      moveR = THREE.MathUtils.clamp(moveR + this.touchMoveR, -1, 1);

      this.onlineInputSender({
        moveF,
        moveR,
        aimYaw: this.aimYaw,
        aimPitch: this.aimPitch,
        curveBias: this.curveBias,
        ...this.onlinePendingActions,
      });

      this.onlinePendingActions.jump = false;
      this.onlinePendingActions.pass = false;
      this.onlinePendingActions.chip = false;
      this.onlinePendingActions.shootPower = 0;
    }

    // Smoothly interpolate players & ball from server snapshots
    const t = this.clock.elapsedTime;
    let scorer = this.goalScorerId
      ? this.players.find((p) => p.id === this.goalScorerId)
      : this.players.find((p) => p.name === this.goalScorerName && p.team === this.goalTeam);
    if (!scorer) scorer = this.players.find((p) => p.team === this.goalTeam);

    for (const p of this.players) {
      if (p.targetPos) {
        p.pos.lerp(p.targetPos, Math.min(1, dt * 18));
      }
      if (p.targetYaw !== undefined) {
        let diff = p.targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 16);
      }
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.yaw;

      if (this.phase === 'goal' && (p === scorer || p.team === this.goalTeam)) {
        const isScorer = p === scorer;
        if (this.goalCelebration === 'backflip' && isScorer) {
          p.rig.bodyGroup.rotation.y = p.spinAnim * 0.5;
          p.rig.bodyGroup.rotation.x += dt * 11;
          p.rig.bodyGroup.rotation.z = 0;
        } else if (this.goalCelebration === 'airplane' && isScorer) {
          p.rig.bodyGroup.rotation.z = Math.sin(t * 7) * 0.55;
          p.rig.bodyGroup.rotation.x = 0.22;
          p.rig.bodyGroup.rotation.y = 0;
        } else if (this.goalCelebration === 'tornado' && isScorer) {
          p.rig.bodyGroup.rotation.y += dt * 22;
          p.rig.bodyGroup.rotation.x = 0.1;
          p.rig.bodyGroup.rotation.z = 0;
        } else if (this.goalCelebration === 'knee-slide' && isScorer) {
          p.rig.bodyGroup.rotation.x = -0.45;
          p.rig.bodyGroup.rotation.y = 0;
          p.rig.bodyGroup.rotation.z = 0;
        } else if (this.goalCelebration === 'champion-leap' && isScorer) {
          p.rig.bodyGroup.rotation.x = -0.22;
          p.rig.bodyGroup.rotation.z = Math.sin(t * 8) * 0.25;
          p.rig.bodyGroup.rotation.y = p.spinAnim * 0.35;
        } else {
          p.rig.bodyGroup.rotation.y = p.spinAnim > 0 ? p.spinAnim : t * 8;
          p.rig.bodyGroup.rotation.x = Math.sin(t * 9) * 0.2;
          p.rig.bodyGroup.rotation.z = 0;
        }
      } else {
        p.rig.bodyGroup.rotation.y = p.spinAnim > 0 ? p.spinAnim : 0;
        const spd = Math.hypot(p.vel.x, p.vel.z);
        p.rig.bodyGroup.rotation.x = Math.min(0.22, spd * 0.015);
        p.rig.bodyGroup.rotation.z = 0;
      }
    }

    if (this.userPlayer) {
      const chargeMat = this.userPlayer.rig.chargeRing.material as THREE.MeshBasicMaterial;
      if (this.shotCharge > 0.02) {
        chargeMat.opacity = 0.85;
        chargeMat.color.setHSL(0.52 - this.shotCharge * 0.4, 0.95, 0.55);
        this.userPlayer.rig.chargeRing.scale.setScalar(1 + this.shotCharge * 0.45);
      } else {
        chargeMat.opacity = 0;
      }
    }

    if (this.ballObj) {
      this.ballObj.group.position.x = THREE.MathUtils.damp(this.ballObj.group.position.x, this.ballPos.x, 22, dt);
      this.ballObj.group.position.z = THREE.MathUtils.damp(this.ballObj.group.position.z, this.ballPos.z, 22, dt);
      this.ballObj.sphere.position.y = THREE.MathUtils.damp(this.ballObj.sphere.position.y, this.ballPos.y, 22, dt);
      const horizSpd = Math.hypot(this.ballVel.x, this.ballVel.z);
      if (horizSpd > 0.05) {
        _axis.set(this.ballVel.z, 0, -this.ballVel.x).normalize();
        _quat.setFromAxisAngle(_axis, (horizSpd * dt) / this.ballRadius);
        this.ballObj.sphere.quaternion.premultiply(_quat);
      }
      this.ballObj.shadow.scale.setScalar(Math.max(0.45, 1 - this.ballPos.y * 0.14));
    }

    this.updateActiveCamera(dt);
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.05) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateMenuShowcase(dt: number): void {
    const t = this.clock.elapsedTime;
    const orbitR = this.arenaSpec.halfLength * 0.85;
    this.camera.position.set(
      Math.cos(t * 0.16) * orbitR,
      9.5 + Math.sin(t * 0.25) * 1.5,
      Math.sin(t * 0.16) * (this.arenaSpec.halfWidth * 1.05),
    );
    this.camera.lookAt(0, 0.8, 0);

    // Subtle idle bob on ball
    if (this.ballObj) {
      this.ballObj.group.position.set(0, this.ballRadius + Math.abs(Math.sin(t * 2.2)) * 0.12, 0);
      this.ballObj.sphere.rotation.y += dt * 0.6;
    }
  }

  private stepGameplay(dt: number): void {
    if (this.isPenaltyShootout) {
      this.stepPenaltyShootout(dt);
      return;
    }

    const isTraining = this.arenaSpec.id === 'training';

    // Match timer -> on draw at 0:00, go straight to Disputa de Pênaltis!
    if (!isTraining && !this.isOvertime) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        if (this.scoreHome === this.scoreAway) {
          this.transitionMatchToPenaltyShootout();
          return;
        } else {
          this.endMatch();
          return;
        }
      }
    }

    // Keyboard camera turn fallback (ArrowLeft / ArrowRight)
    if (this.keys.has('ArrowLeft')) this.aimYaw += dt * 2.4;
    if (this.keys.has('ArrowRight')) this.aimYaw -= dt * 2.4;
    this.curveBias = THREE.MathUtils.damp(this.curveBias, 0, 6, dt);

    // Charge shot if holding mouse, KeyK, or touch Chutar
    if (this.mouseDownLeft || this.keys.has('KeyK') || this.touchShooting) {
      this.shotCharge = Math.min(1, this.shotCharge + dt * 1.55);
    }

    // Training ball launcher drill
    if (isTraining && this.trainingDrill === 'pass-machine') {
      this.launcherTimer -= dt;
      if (this.launcherTimer <= 0) {
        this.launcherTimer = 3.6;
        this.ballPos.set(4, 0.8, -this.arenaSpec.halfWidth + 0.6);
        this.ballVel.set(7.5 + Math.random() * 4, 5.2, 11.5 + Math.random() * 3.5);
        this.ballSpinY = (Math.random() - 0.5) * 3;
        soundEngine.playKick(0.55, this.ballSpinY);
        this.spawnSparks(this.ballPos, '#38bdf8', 8);
      }
    }

    // Update User Player
    if (this.userPlayer) {
      this.updateUserPlayer(dt);
    }

    // Update AI Players
    for (const p of this.players) {
      if (!p.isUser) {
        this.updateBotPlayer(p, dt);
      }
    }

    // Player-vs-Player collisions & animations
    this.resolvePlayerCollisions();
    for (const p of this.players) {
      this.integratePlayer(p, dt);
    }

    // Ball physics
    this.stepBallPhysics(dt);

    // Record Replay Frame
    if (this.ballObj) {
      this.replayFrames.push({
        ballPos: [this.ballPos.x, this.ballPos.y, this.ballPos.z],
        ballQuat: [
          this.ballObj.sphere.quaternion.x,
          this.ballObj.sphere.quaternion.y,
          this.ballObj.sphere.quaternion.z,
          this.ballObj.sphere.quaternion.w,
        ],
        players: this.players.map((p) => ({
          x: p.pos.x,
          y: p.pos.y,
          z: p.pos.z,
          yaw: p.yaw,
        })),
      });
      if (this.replayFrames.length > 220) {
        this.replayFrames.shift();
      }
    }

    // Update Pro Camera
    this.updateActiveCamera(dt);

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.05) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateUserPlayer(dt: number): void {
    const p = this.userPlayer!;
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);

    // Ball-Cam adjusts camera reference yaw toward ball
    if (this.cameraMode === 'pro-ballcam') {
      _v1.subVectors(this.ballPos, p.pos);
      if (_v1.lengthSq() > 0.25) {
        const targetYaw = Math.atan2(_v1.x, _v1.z);
        // Smooth shortest-angle interpolation
        let diff = targetYaw - this.aimYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.aimYaw += diff * Math.min(1, dt * 8);
      }
    }

    _forward.set(Math.sin(this.aimYaw), 0, Math.cos(this.aimYaw));
    _right.set(-Math.cos(this.aimYaw), 0, Math.sin(this.aimYaw));

    let moveF = 0;
    let moveR = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveF += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveF -= 1;
    if (this.keys.has('KeyD')) moveR += 1;
    if (this.keys.has('KeyA')) moveR -= 1;
    moveF = THREE.MathUtils.clamp(moveF + this.touchMoveF, -1, 1);
    moveR = THREE.MathUtils.clamp(moveR + this.touchMoveR, -1, 1);

    const inputMag = Math.min(1, Math.hypot(moveF, moveR));
    const maxSpeed = 9.8 * (inputMag > 0.05 ? Math.max(0.35, inputMag) : 1);
    _v1.set(0, 0, 0).addScaledVector(_forward, moveF).addScaledVector(_right, moveR);
    if (_v1.lengthSq() > 0.001) {
      _v1.normalize();
      const accel = p.pos.y > 0.05 ? 14 : 34;
      p.vel.x = THREE.MathUtils.damp(p.vel.x, _v1.x * maxSpeed, accel * 0.25, dt);
      p.vel.z = THREE.MathUtils.damp(p.vel.z, _v1.z * maxSpeed, accel * 0.25, dt);

      const moveYaw = Math.atan2(_v1.x, _v1.z);
      let diff = moveYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * Math.min(1, dt * 14);
    } else {
      p.vel.x = THREE.MathUtils.damp(p.vel.x, 0, 10, dt);
      p.vel.z = THREE.MathUtils.damp(p.vel.z, 0, 10, dt);
      // Gently face camera aim when standing still
      let diff = this.aimYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * Math.min(1, dt * 8);
    }

    // Charge Ring & Aim Arrow Visuals
    const chargeMat = p.rig.chargeRing.material as THREE.MeshBasicMaterial;
    if (this.shotCharge > 0.02) {
      chargeMat.opacity = 0.85;
      chargeMat.color.setHSL(0.52 - this.shotCharge * 0.4, 0.95, 0.55);
      p.rig.chargeRing.scale.setScalar(1 + this.shotCharge * 0.45);
    } else {
      chargeMat.opacity = 0;
    }

    // Trail particles when moving fast
    const moveSpd = Math.hypot(p.vel.x, p.vel.z);
    if (moveSpd > 7.2 && this.userCustom.trail !== 'none') {
      p.trailTimer -= dt;
      if (p.trailTimer <= 0) {
        p.trailTimer = 0.055;
        const colorMap: Record<string, string> = {
          'cyan-nitro': '#22d3ee',
          'gold-spark': '#fbbf24',
          'solar-fire': '#f97316',
          emerald: '#10b981',
          rainbow: `hsl(${Math.floor((this.clock.elapsedTime * 240) % 360)}, 90%, 60%)`,
        };
        this.spawnSparks(p.pos, colorMap[this.userCustom.trail] || '#22d3ee', 1);
      }
    }
  }

  private updateBotPlayer(p: SimPlayer, dt: number): void {
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);

    const { halfLength, goalWidth } = this.arenaSpec;
    const diffMult: Record<Difficulty, number> = { amateur: 0.72, pro: 0.94, legend: 1.14 };
    const spdScale = p.team === 'home' ? Math.max(0.92, diffMult[this.matchSettings.difficulty]) : diffMult[this.matchSettings.difficulty];

    const ownGoalX = p.team === 'home' ? -halfLength : halfLength;
    const oppGoalX = p.team === 'home' ? halfLength : -halfLength;
    const clearDirX = p.team === 'home' ? 1 : -1;

    _v1.set(0, 0, 0);

    if (p.isKeeper) {
      // Goalkeeper NEVER catches or holds the ball — only positions and kicks it clear!
      p.holdTimer = 0;
      const boxDepth = Math.min(7.5, Math.max(5.5, halfLength * 0.28));
      const boxHalfZ = goalWidth * 0.9;
      const ballInKeeperBox =
        Math.abs(this.ballPos.x - ownGoalX) <= boxDepth &&
        Math.abs(this.ballPos.z) <= boxHalfZ &&
        this.ballPos.y < this.arenaSpec.goalHeight + 1.4;

      const guardX = p.team === 'home' ? -halfLength + 1.55 : halfLength - 1.55;
      const targetZ = THREE.MathUtils.clamp(this.ballPos.z * 0.68, -goalWidth * 0.44, goalWidth * 0.44);

      if (ballInKeeperBox && p.kickCooldown <= 0) {
        _v1.subVectors(this.ballPos, p.pos).setY(0);
      } else {
        _v1.set(guardX - p.pos.x, 0, targetZ - p.pos.z);
      }

      const distXZ = Math.hypot(this.ballPos.x - p.pos.x, this.ballPos.z - p.pos.z);
      const canKick = (ballInKeeperBox ? distXZ < 1.65 : distXZ < 1.4) && this.ballPos.y < 2.25 && p.kickCooldown <= 0;
      if (canKick) {
        this.kickClearAsKeeper(p, clearDirX);
      }
    } else {
      // Field AI: closest player on team presses ball; others hold tactical support position
      let closestDist = Infinity;
      let isChaser = true;
      const myDist = p.pos.distanceTo(this.ballPos);
      for (const other of this.players) {
        if (other.team === p.team && other.id !== p.id && !other.isKeeper) {
          const d = other.pos.distanceTo(this.ballPos);
          if (d < myDist - 0.5) {
            isChaser = false;
          }
          if (d < closestDist) closestDist = d;
        }
      }

      if (isChaser) {
        // Approach behind ball relative to opponent goal and tap-dribble or shoot!
        _v2.set(oppGoalX - this.ballPos.x, 0, 0 - this.ballPos.z).normalize();
        const attackSpotX = this.ballPos.x - _v2.x * 0.52;
        const attackSpotZ = this.ballPos.z - _v2.z * 0.52;
        _v1.set(attackSpotX - p.pos.x, 0, attackSpotZ - p.pos.z);

        if (myDist < 1.32 && p.kickCooldown <= 0 && this.ballPos.y < 1.35) {
          const distToOppGoal = Math.hypot(oppGoalX - p.pos.x, p.pos.z);
          if (distToOppGoal < halfLength * 0.85) {
            const aimZ = (Math.random() - 0.5) * (goalWidth * 0.72);
            _v3.set(oppGoalX - this.ballPos.x, 0, aimZ - this.ballPos.z).normalize();
            const power = 16.5 * spdScale;
            this.ballVel.set(_v3.x * power, 2.2 + Math.random() * 2.5, _v3.z * power);
            this.ballSpinY = (Math.random() - 0.5) * 4;
            this.lastShotWasChip = false;
            p.kickCooldown = 0.55;
            this.lastTouchPlayerId = p.id;
            soundEngine.playKick(0.65, this.ballSpinY);
          } else if (p.team === 'home' && this.userPlayer && !this.userPlayer.isKeeper && this.userPlayer.pos.x > p.pos.x + 1.5) {
            // Pass ahead to user
            _v3.subVectors(this.userPlayer.pos, this.ballPos).setY(0).normalize();
            this.ballVel.set(_v3.x * 14, 1.5, _v3.z * 14);
            this.lastShotWasChip = false;
            p.kickCooldown = 0.55;
            this.lastTouchPlayerId = p.id;
            soundEngine.playKick(0.35, 0);
          } else {
            // Kick-ahead dribble toward opponent goal
            const aimZ = Math.sin(this.clock.elapsedTime * 1.8 + p.pos.x) * (goalWidth * 0.45);
            _v3.set(oppGoalX - this.ballPos.x, 0, aimZ - this.ballPos.z).normalize();
            const dribblePower = 11.2 * spdScale;
            this.ballVel.set(_v3.x * dribblePower, 0.75, _v3.z * dribblePower);
            this.ballSpinY = 0;
            this.lastShotWasChip = false;
            p.kickCooldown = 0.4;
            this.lastTouchPlayerId = p.id;
            soundEngine.playKick(0.28, 0);
          }
        }
      } else {
        // Support wing position
        const supportX = THREE.MathUtils.clamp(this.ballPos.x + (p.team === 'home' ? -4 : 4), -halfLength + 4, halfLength - 4);
        const supportZ = this.ballPos.z > 0 ? -5.5 : 5.5;
        _v1.set(supportX - p.pos.x, 0, supportZ - p.pos.z);
      }
    }

    const botSpeed = (p.isKeeper ? 9.4 : 8.2) * spdScale;
    if (_v1.lengthSq() > 0.15) {
      _v1.normalize();
      p.vel.x = THREE.MathUtils.damp(p.vel.x, _v1.x * botSpeed, 8, dt);
      p.vel.z = THREE.MathUtils.damp(p.vel.z, _v1.z * botSpeed, 8, dt);

      const targetYaw = Math.atan2(_v1.x, _v1.z);
      let diff = targetYaw - p.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      p.yaw += diff * Math.min(1, dt * 10);
    } else {
      p.vel.x = THREE.MathUtils.damp(p.vel.x, 0, 8, dt);
      p.vel.z = THREE.MathUtils.damp(p.vel.z, 0, 8, dt);
    }
  }

  private integratePlayer(p: SimPlayer, dt: number): void {
    // Gravity for jumps
    if (p.pos.y > 0 || p.vel.y !== 0) {
      p.vel.y -= 21 * dt;
      p.pos.y += p.vel.y * dt;
      if (p.pos.y <= 0) {
        p.pos.y = 0;
        p.vel.y = 0;
      }
    }

    p.pos.x += p.vel.x * dt;
    p.pos.z += p.vel.z * dt;

    // Clamp to pitch boundaries
    const maxR = 0.52;
    p.pos.x = THREE.MathUtils.clamp(p.pos.x, -this.arenaSpec.halfLength + maxR, this.arenaSpec.halfLength - maxR);
    p.pos.z = THREE.MathUtils.clamp(p.pos.z, -this.arenaSpec.halfWidth + maxR, this.arenaSpec.halfWidth - maxR);

    // Training dummy collisions
    if (this.currentArena) {
      for (const dum of this.currentArena.dummies) {
        _v1.subVectors(p.pos, dum.position).setY(0);
        const dist = _v1.length();
        const minD = 0.52 + dum.radius;
        if (dist < minD && dist > 0.001) {
          _v1.divideScalar(dist);
          p.pos.x = dum.position.x + _v1.x * minD;
          p.pos.z = dum.position.z + _v1.z * minD;
        }
      }
    }

    // Update 3D Rig transform & subtle dynamic tilt
    p.rig.root.position.copy(p.pos);
    p.rig.root.rotation.y = p.yaw;

    const speed = Math.hypot(p.vel.x, p.vel.z);
    p.rig.bodyGroup.rotation.x = Math.min(0.22, speed * 0.015);
    p.rig.bodyGroup.rotation.y = p.spinAnim > 0 ? p.spinAnim : 0;
    if (p.rig.headbandTails) {
      p.rig.headbandTails.rotation.x = Math.sin(this.clock.elapsedTime * 14) * 0.14 + speed * 0.03;
    }
    if (p.rig.haloMesh) {
      p.rig.haloMesh.position.y = 0.68 + Math.sin(this.clock.elapsedTime * 4) * 0.035;
    }
  }

  private resolvePlayerCollisions(): void {
    const minDist = 1.04;
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (Math.abs(a.pos.y - b.pos.y) > 0.75) continue;
        _v1.subVectors(b.pos, a.pos).setY(0);
        const d = _v1.length();
        if (d < minDist && d > 0.001) {
          _v1.divideScalar(d);
          const overlap = (minDist - d) * 0.5;
          a.pos.addScaledVector(_v1, -overlap);
          b.pos.addScaledVector(_v1, overlap);
        }
      }
    }
  }

  private kickClearAsKeeper(p: SimPlayer, clearDirX: number): void {
    let targetZ = (p.pos.z >= 0 ? -1 : 1) * (this.arenaSpec.halfWidth * 0.35);
    for (const mate of this.players) {
      if (mate.team === p.team && mate.id !== p.id) {
        targetZ = THREE.MathUtils.clamp(
          mate.pos.z * 0.75,
          -this.arenaSpec.halfWidth * 0.65,
          this.arenaSpec.halfWidth * 0.65,
        );
        break;
      }
    }
    _v3.set(clearDirX * 16, 0, targetZ - this.ballPos.z).normalize();
    const clearPower = 20.5;
    this.ballPos.x = THREE.MathUtils.clamp(
      p.pos.x + clearDirX * (this.ballRadius + 0.65),
      -this.arenaSpec.halfLength + this.ballRadius,
      this.arenaSpec.halfLength - this.ballRadius,
    );
    this.ballVel.set(_v3.x * clearPower, 5.2, _v3.z * clearPower);
    this.ballSpinY = (Math.random() - 0.5) * 2.4;
    this.lastShotWasChip = false;
    p.kickCooldown = 0.6;
    this.lastTouchPlayerId = p.id;
    this.recordShotTelemetry(this.ballVel.length(), this.ballSpinY);
    soundEngine.playKick(0.75, this.ballSpinY);
    this.spawnSparks(this.ballPos, p.team === 'home' ? '#38bdf8' : '#ef4444', 9);
  }

  private stepBallPhysics(dt: number): void {
    const spec = this.arenaSpec;
    const r = this.ballRadius;

    // Gravity
    this.ballVel.y -= 18.5 * dt;

    // Magnus Effect Curve (spinY x velocity)
    if (Math.abs(this.ballSpinY) > 0.05) {
      const horizSpeed = Math.hypot(this.ballVel.x, this.ballVel.z);
      if (horizSpeed > 2) {
        const magnus = 0.115 * this.ballSpinY;
        const ax = -this.ballVel.z * magnus * dt;
        const az = this.ballVel.x * magnus * dt;
        this.ballVel.x += ax;
        this.ballVel.z += az;
      }
      this.ballSpinY *= Math.pow(0.55, dt);
    }

    // Air drag & ground friction
    if (this.ballPos.y <= r + 0.03) {
      const fric = Math.pow(spec.groundFriction, dt * 60);
      this.ballVel.x *= fric;
      this.ballVel.z *= fric;
    } else {
      const airDrag = Math.pow(0.996, dt * 60);
      this.ballVel.x *= airDrag;
      this.ballVel.z *= airDrag;
    }

    // Integrate ball position
    this.ballPos.addScaledVector(this.ballVel, dt);

    // Ground bounce
    if (this.ballPos.y < r) {
      this.ballPos.y = r;
      if (this.ballVel.y < -1.4) {
        soundEngine.playBounce(Math.abs(this.ballVel.y));
        this.ballVel.y = -this.ballVel.y * spec.ballRestitution;
      } else {
        this.ballVel.y = 0;
      }
    }

    // Keeper Kick Clear or Outfield Natural Kick-Ahead Dribble Contact
    for (const p of this.players) {
      if (this.isPenaltyShootout && this.penaltyStage === 'ready') continue;
      if (this.isPenaltyShootout) {
        // Only the defending keeper can parry during penalty flight
        const activeKeeperTeam = this.penaltyTurn === 'home' ? 'away' : 'home';
        if (!p.isKeeper || p.team !== activeKeeperTeam) continue;
      }

      const pCenterY = p.pos.y + 0.24;
      const dx = this.ballPos.x - p.pos.x;
      const dy = this.ballPos.y - pCenterY;
      const dz = this.ballPos.z - p.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      const minD = r + 0.54;

      if (p.isKeeper) {
        if (p.kickCooldown <= 0 && this.ballPos.y < 2.1 && dist < minD + 0.35) {
          if (this.isPenaltyShootout) {
            this.penaltyKeeperTouched = true;
            this.ballVel.set(-Math.abs(this.ballVel.x) * 0.55 - 6.5, 4.2, (dz >= 0 ? 1 : -1) * 5.2);
            p.kickCooldown = 0.8;
            soundEngine.playKick(0.8, 0);
            this.spawnSparks(this.ballPos, '#facc15', 14);
          } else {
            this.kickClearAsKeeper(p, p.team === 'home' ? 1 : -1);
          }
          break;
        }
      }

      if (dist < minD && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        this.ballPos.set(p.pos.x + nx * minD, Math.max(r, pCenterY + ny * minD), p.pos.z + nz * minD);

        const pSpd = Math.hypot(p.vel.x, p.vel.z);
        const relVx = this.ballVel.x - p.vel.x;
        const relVz = this.ballVel.z - p.vel.z;
        const relDot = relVx * nx + relVz * nz;
        if (relDot < 0) {
          this.ballVel.x -= relDot * nx * 1.15;
          this.ballVel.z -= relDot * nz * 1.15;
        }
        if (pSpd > 1.2) {
          // Pure kick-ahead tap dribble along player's movement + contact angle
          const dirX = (p.vel.x / pSpd) * 0.72 + nx * 0.28;
          const dirZ = (p.vel.z / pSpd) * 0.72 + nz * 0.28;
          const dLen = Math.hypot(dirX, dirZ) || 1;
          const tapSpeed = Math.min(11.6, Math.max(pSpd * 1.18, pSpd + 1.85));
          this.ballVel.x = (dirX / dLen) * tapSpeed;
          this.ballVel.z = (dirZ / dLen) * tapSpeed;
        } else {
          this.ballVel.x += nx * 1.65;
          this.ballVel.z += nz * 1.65;
        }
        if (p.vel.y > 0.5) {
          this.ballVel.y = Math.max(this.ballVel.y, 4.2);
        }
        this.lastTouchPlayerId = p.id;
        this.lastShotWasChip = false;
        if (pSpd > 2.4) {
          soundEngine.playBounce(3.8);
        }
      }
    }

    // Training Dummies & Targets
    if (this.currentArena) {
      for (const dum of this.currentArena.dummies) {
        const dx = this.ballPos.x - dum.position.x;
        const dz = this.ballPos.z - dum.position.z;
        const d = Math.hypot(dx, dz);
        if (d < r + dum.radius && this.ballPos.y < 1.65 && d > 0.001) {
          const nx = dx / d;
          const nz = dz / d;
          this.ballPos.x = dum.position.x + nx * (r + dum.radius);
          this.ballPos.z = dum.position.z + nz * (r + dum.radius);
          const dot = this.ballVel.x * nx + this.ballVel.z * nz;
          if (dot < 0) {
            this.ballVel.x -= 1.75 * dot * nx;
            this.ballVel.z -= 1.75 * dot * nz;
            soundEngine.playBounce(8);
          }
        }
      }

      if (spec.id === 'training' && this.trainingDrill === 'targets') {
        for (const t of this.currentArena.targets) {
          if (t.hitTimer <= 0 && this.ballPos.distanceTo(t.position) < t.radius + r) {
            t.hitTimer = 1.6;
            this.trainingScore += 100;
            soundEngine.playTargetHit();
            this.callbacks.onTargetHit();
            this.spawnSparks(t.position, '#facc15', 16);
          }
        }
      }
    }

    // Goal Post & Crossbar Collisions (x = ±halfLength, z = ±goalWidth/2, y = goalHeight)
    const halfG = spec.goalWidth / 2;
    const postR = 0.095;
    for (const gx of [-spec.halfLength, spec.halfLength]) {
      // Left & Right vertical posts
      for (const gz of [-halfG, halfG]) {
        if (this.ballPos.y <= spec.goalHeight + r) {
          const dx = this.ballPos.x - gx;
          const dz = this.ballPos.z - gz;
          const dist = Math.hypot(dx, dz);
          if (dist < r + postR && dist > 0.001) {
            const nx = dx / dist;
            const nz = dz / dist;
            this.ballPos.x = gx + nx * (r + postR);
            this.ballPos.z = gz + nz * (r + postR);
            const dot = this.ballVel.x * nx + this.ballVel.z * nz;
            if (dot < 0) {
              this.ballVel.x -= 1.85 * dot * nx;
              this.ballVel.z -= 1.85 * dot * nz;
              soundEngine.playPostClang(this.ballVel.length());
              this.spawnSparks(this.ballPos, '#ffffff', 10);
            }
          }
        }
      }

      // Horizontal Crossbar
      if (Math.abs(this.ballPos.z) <= halfG + r) {
        const dx = this.ballPos.x - gx;
        const dy = this.ballPos.y - spec.goalHeight;
        const dist = Math.hypot(dx, dy);
        if (dist < r + postR && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          this.ballPos.x = gx + nx * (r + postR);
          this.ballPos.y = spec.goalHeight + ny * (r + postR);
          const dot = this.ballVel.x * nx + this.ballVel.y * ny;
          if (dot < 0) {
            this.ballVel.x -= 1.85 * dot * nx;
            this.ballVel.y -= 1.85 * dot * ny;
            soundEngine.playPostClang(this.ballVel.length());
            this.spawnSparks(this.ballPos, '#ffffff', 10);
          }
        }
      }
    }

    // Check Goal Scoring!
    const inGoalZ = Math.abs(this.ballPos.z) < halfG - r * 0.25;
    const inGoalY = this.ballPos.y < spec.goalHeight;

    if (inGoalZ && inGoalY) {
      if (this.ballPos.x > spec.halfLength + r * 0.5) {
        this.onGoal('home');
        return;
      }
      if (this.ballPos.x < -spec.halfLength - r * 0.5) {
        this.onGoal('away');
        return;
      }
    }

    // Side & End Rebound Walls
    if (this.ballPos.z > spec.halfWidth - r) {
      this.ballPos.z = spec.halfWidth - r;
      if (this.ballVel.z > 0) {
        this.ballVel.z = -this.ballVel.z * spec.wallRestitution;
        soundEngine.playBounce(Math.abs(this.ballVel.z));
      }
    } else if (this.ballPos.z < -spec.halfWidth + r) {
      this.ballPos.z = -spec.halfWidth + r;
      if (this.ballVel.z < 0) {
        this.ballVel.z = -this.ballVel.z * spec.wallRestitution;
        soundEngine.playBounce(Math.abs(this.ballVel.z));
      }
    }

    if (!inGoalZ || !inGoalY) {
      if (this.ballPos.x > spec.halfLength - r) {
        this.ballPos.x = spec.halfLength - r;
        if (this.ballVel.x > 0) {
          this.ballVel.x = -this.ballVel.x * spec.wallRestitution;
          soundEngine.playBounce(Math.abs(this.ballVel.x));
        }
      } else if (this.ballPos.x < -spec.halfLength + r) {
        this.ballPos.x = -spec.halfLength + r;
        if (this.ballVel.x < 0) {
          this.ballVel.x = -this.ballVel.x * spec.wallRestitution;
          soundEngine.playBounce(Math.abs(this.ballVel.x));
        }
      }
    }

    // Sync 3D Ball transform & rolling spin rotation
    if (this.ballObj) {
      this.ballObj.group.position.set(this.ballPos.x, 0, this.ballPos.z);
      this.ballObj.sphere.position.y = this.ballPos.y;
      const horizSpd = Math.hypot(this.ballVel.x, this.ballVel.z);
      if (horizSpd > 0.05) {
        _axis.set(this.ballVel.z, 0, -this.ballVel.x).normalize();
        const angle = (horizSpd * dt) / r;
        _quat.setFromAxisAngle(_axis, angle);
        this.ballObj.sphere.quaternion.premultiply(_quat);
      }
      if (Math.abs(this.ballSpinY) > 0.1) {
        _axis.set(0, 1, 0);
        _quat.setFromAxisAngle(_axis, this.ballSpinY * dt);
        this.ballObj.sphere.quaternion.premultiply(_quat);
      }
      const shadowScale = Math.max(0.45, 1 - this.ballPos.y * 0.14);
      this.ballObj.shadow.scale.setScalar(shadowScale);
    }
  }

  private onGoal(scoringTeam: 'home' | 'away'): void {
    if (this.isPenaltyShootout) {
      if (this.penaltyStage === 'ball-moving' && scoringTeam === 'home') {
        this.resolvePenaltyAttempt(true);
      }
      return;
    }

    if (this.arenaSpec.id === 'training') {
      // In training, celebrate quickly and reset ball cleanly
      soundEngine.playWhistle('goal');
      this.spawnSparks(this.ballPos, '#22d3ee', 20);
      this.callbacks.onGoalScored(scoringTeam, true, this.lastShotKmh, this.lastShotWasChip);
      this.trainingScore += 50;
      this.replayFrames = [];
      this.ballPos.set(0, this.ballRadius, 0);
      this.ballVel.set(0, 0, 0);
      this.ballSpinY = 0;
      if (this.ballObj) {
        this.ballObj.group.position.set(0, 0, 0);
        this.ballObj.sphere.position.y = this.ballRadius;
      }
      this.emitHud();
      return;
    }

    if (scoringTeam === 'home') this.scoreHome++;
    else this.scoreAway++;

    const scorer = this.players.find((p) => p.id === this.lastTouchPlayerId);
    this.goalScorerName = scorer ? scorer.name : scoringTeam === 'home' ? 'TIME AZUL' : 'TIME VERMELHO';
    this.goalTeam = scoringTeam;
    this.goalCelebration = GOAL_CELEBRATION_TYPES[this.celebrationCycle % GOAL_CELEBRATION_TYPES.length];
    this.celebrationCycle++;
    this.celebrationSparkTimer = 0;
    this.phase = 'goal';
    this.goalTimer = 1.85;

    soundEngine.playWhistle('goal');
    soundEngine.playCrowdGoal();
    this.spawnSparks(this.ballPos, scoringTeam === 'home' ? '#38bdf8' : '#ef4444', 28);
    this.callbacks.onGoalScored(
      scoringTeam,
      Boolean(scorer?.isUser && scoringTeam === 'home'),
      this.lastShotKmh,
      this.lastShotWasChip,
    );
    this.emitHud();
  }

  private stepGoalCelebration(dt: number): void {
    // Ball settles softly inside net
    this.ballVel.multiplyScalar(0.92);
    this.ballPos.addScaledVector(this.ballVel, dt);
    this.ballPos.y = Math.max(this.ballRadius, this.ballPos.y - 4 * dt);
    if (this.ballObj) {
      this.ballObj.group.position.set(this.ballPos.x, 0, this.ballPos.z);
      this.ballObj.sphere.position.y = this.ballPos.y;
    }

    const scorer = this.players.find((p) => p.id === this.lastTouchPlayerId) || this.userPlayer;
    const t = 1.85 - this.goalTimer;
    this.celebrationSparkTimer -= dt;
    const sparkColor = this.goalTeam === 'home' ? '#38bdf8' : '#facc15';

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (p === scorer) {
        if (this.goalCelebration === 'backflip') {
          p.pos.y = Math.abs(Math.sin(t * 7.5)) * 1.15;
          p.rig.bodyGroup.rotation.x += dt * 11.5;
          p.rig.bodyGroup.rotation.y += dt * 4.5;
        } else if (this.goalCelebration === 'airplane') {
          const dirX = Math.sin(p.yaw);
          const dirZ = Math.cos(p.yaw);
          p.pos.x = THREE.MathUtils.clamp(p.pos.x + dirX * dt * 4.2, -this.arenaSpec.halfLength + 1, this.arenaSpec.halfLength - 1);
          p.pos.z = THREE.MathUtils.clamp(p.pos.z + dirZ * dt * 4.2, -this.arenaSpec.halfWidth + 1, this.arenaSpec.halfWidth - 1);
          p.pos.y = 0.28 + Math.sin(t * 5) * 0.12;
          p.rig.bodyGroup.rotation.z = Math.sin(t * 7) * 0.58;
          p.rig.bodyGroup.rotation.x = 0.2;
        } else if (this.goalCelebration === 'tornado') {
          p.pos.y = 0.32 + Math.abs(Math.sin(t * 5)) * 0.45;
          p.rig.bodyGroup.rotation.y += dt * 22;
        } else if (this.goalCelebration === 'knee-slide') {
          const dirX = Math.sin(p.yaw);
          const dirZ = Math.cos(p.yaw);
          p.pos.x = THREE.MathUtils.clamp(p.pos.x + dirX * dt * 5.0, -this.arenaSpec.halfLength + 1, this.arenaSpec.halfLength - 1);
          p.pos.z = THREE.MathUtils.clamp(p.pos.z + dirZ * dt * 5.0, -this.arenaSpec.halfWidth + 1, this.arenaSpec.halfWidth - 1);
          p.pos.y = 0.04;
          p.rig.bodyGroup.rotation.x = -0.45;
        } else if (this.goalCelebration === 'champion-leap') {
          p.pos.y = Math.abs(Math.sin(t * 4.6)) * 1.35;
          p.rig.bodyGroup.rotation.x = -0.24;
          p.rig.bodyGroup.rotation.z = Math.sin(t * 8) * 0.25;
          p.rig.bodyGroup.rotation.y += dt * 6;
        } else {
          // team-party
          p.pos.y = Math.abs(Math.sin(t * 9.5)) * 0.92;
          p.rig.bodyGroup.rotation.y += dt * 12;
          p.rig.bodyGroup.rotation.x = Math.sin(t * 9) * 0.25;
        }
        p.rig.root.position.copy(p.pos);

        if (this.celebrationSparkTimer <= 0) {
          this.celebrationSparkTimer = 0.14;
          this.spawnSparks(p.pos, this.goalCelebration === 'tornado' ? '#facc15' : sparkColor, 4);
        }
      } else if (p.team === this.goalTeam) {
        if (this.goalCelebration === 'team-party') {
          p.pos.y = Math.abs(Math.sin(t * 9.5 + i * 0.9)) * 0.85;
          p.rig.bodyGroup.rotation.y += dt * 10;
        } else if (this.goalCelebration === 'airplane') {
          p.pos.y = Math.abs(Math.sin(t * 6 + i)) * 0.35;
          p.rig.bodyGroup.rotation.z = Math.sin(t * 6 + i) * 0.38;
        } else {
          p.pos.y = Math.abs(Math.sin(this.goalTimer * 7 + p.pos.z)) * 0.5;
        }
        p.rig.root.position.y = p.pos.y;
      }
    }

    if (scorer) {
      _camGoalPos.set(scorer.pos.x - 3.6, 2.2, scorer.pos.z + 3.6);
      this.camera.position.lerp(_camGoalPos, Math.min(1, dt * 4.5));
      this.camera.lookAt(scorer.pos.x, scorer.pos.y + 0.45, scorer.pos.z);
    }

    this.goalTimer -= dt;
    if (this.goalTimer <= 0) {
      for (const p of this.players) {
        p.pos.y = 0;
        p.rig.bodyGroup.rotation.set(0, 0, 0);
      }
      if (this.isOvertime) {
        this.endMatch();
        return;
      }
      if (this.replayFrames.length > 25) {
        this.phase = 'replay';
        this.replayIndex = 0;
        this.replayAngle = 0;
        this.emitHud();
      } else {
        this.finishGoalCycle();
      }
    }
  }

  private stepReplay(dt: number): void {
    this.replayIndex += dt * 38; // Smooth slow-motion ~0.63x speed!
    const idx = Math.floor(this.replayIndex);
    if (idx >= this.replayFrames.length - 1) {
      this.finishGoalCycle();
      return;
    }

    const frame = this.replayFrames[idx];
    if (this.ballObj) {
      this.ballPos.set(frame.ballPos[0], frame.ballPos[1], frame.ballPos[2]);
      this.ballObj.group.position.set(frame.ballPos[0], 0, frame.ballPos[2]);
      this.ballObj.sphere.position.y = frame.ballPos[1];
      this.ballObj.sphere.quaternion.set(
        frame.ballQuat[0],
        frame.ballQuat[1],
        frame.ballQuat[2],
        frame.ballQuat[3],
      );
    }

    frame.players.forEach((pf, i) => {
      const p = this.players[i];
      if (p) {
        p.rig.root.position.set(pf.x, pf.y, pf.z);
        p.rig.root.rotation.y = pf.yaw;
      }
    });

    // Multi-angle replay camera (clickable!)
    const bx = frame.ballPos[0];
    const by = frame.ballPos[1];
    const bz = frame.ballPos[2];

    if (this.replayAngle === 0) {
      // Behind goal cinematic
      const goalX = this.goalTeam === 'home' ? this.arenaSpec.halfLength + 4.5 : -this.arenaSpec.halfLength - 4.5;
      _camGoalPos.set(goalX, 3.6, bz * 0.45 + 2.5);
    } else if (this.replayAngle === 1) {
      // Side dolly tracking ball
      _camGoalPos.set(bx - 6.5, 4.2, bz + 9.5);
    } else {
      // Low dramatic angle
      _camGoalPos.set(bx * 0.75, 1.5, bz - 6.2);
    }

    this.camera.position.lerp(_camGoalPos, Math.min(1, dt * 8));
    this.camera.lookAt(bx, by + 0.3, bz);
  }

  private finishGoalCycle(): void {
    this.phase = 'playing';
    this.goalTeam = null;
    this.resetKickoffPositions();
    soundEngine.playWhistle('start');
    this.emitHud();
  }

  private setupPenaltyTurn(): void {
    const spec = this.arenaSpec;
    const spotX = spec.halfLength - 7.0;
    this.ballPos.set(spotX, this.ballRadius, 0);
    this.ballVel.set(0, 0, 0);
    this.ballSpinY = 0;
    if (this.ballObj) {
      this.ballObj.group.position.set(spotX, 0, 0);
      this.ballObj.sphere.position.y = this.ballRadius;
    }

    this.penaltyStage = 'ready';
    this.penaltyStageTimer = 0;
    this.penaltyKeeperTouched = false;
    this.penaltyAiWindup = false;
    this.penaltyUserDive = null;
    this.shotCharge = 0;
    this.aimYaw = Math.PI / 2;
    this.camYaw = Math.PI / 2;
    this.aimPitch = 0.08;

    const dirs: PenaltyDiveDir[] = ['left', 'center', 'right'];
    this.penaltyAiTargetDir = dirs[Math.floor(Math.random() * dirs.length)];
    this.penaltyTurnTimer = this.penaltyTurn === 'home' ? 14 : 4.5;
    this.penaltyBannerText =
      this.penaltyTurn === 'home'
        ? `Rodada ${this.penaltyRound} · SUA VEZ DE COBRAR!`
        : `Rodada ${this.penaltyRound} · ESCOLHA O CANTO DO GOLEIRO!`;

    const homeKeeper = this.players.find((p) => p.team === 'home' && p.isKeeper);
    const awayKeeper = this.players.find((p) => p.team === 'away' && p.isKeeper);
    const awayStriker = this.players.find((p) => p.team === 'away' && !p.isKeeper);

    let benchIdx = 0;
    for (const p of this.players) {
      p.vel.set(0, 0, 0);
      p.kickCooldown = 0;
      p.rig.bodyGroup.rotation.set(0, 0, 0);
      if (this.penaltyTurn === 'home') {
        if (p.isUser) {
          p.pos.set(spotX - 1.65, 0, 0);
          p.yaw = Math.PI / 2;
        } else if (p === awayKeeper) {
          p.pos.set(spec.halfLength - 0.38, 0, 0);
          p.yaw = -Math.PI / 2;
        } else {
          p.pos.set(-6, 0, (benchIdx % 2 === 0 ? -1 : 1) * (4 + benchIdx * 1.5));
          p.yaw = Math.PI / 2;
          benchIdx++;
        }
      } else {
        if (p === awayStriker) {
          p.pos.set(spotX - 1.65, 0, 0);
          p.yaw = Math.PI / 2;
        } else if (p === homeKeeper) {
          p.pos.set(spec.halfLength - 0.38, 0, 0);
          p.yaw = -Math.PI / 2;
        } else {
          p.pos.set(-6, 0, (benchIdx % 2 === 0 ? -1 : 1) * (4 + benchIdx * 1.5));
          p.yaw = Math.PI / 2;
          benchIdx++;
        }
      }
      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.yaw;
    }
    this.emitHud();
  }

  private beginPenaltyBallFlight(): void {
    this.penaltyStage = 'ball-moving';
    this.penaltyStageTimer = 0;
    this.penaltyKeeperTouched = false;
    this.shotCharge = 0;
    this.penaltyBannerText = this.penaltyTurn === 'home' ? 'COBRANÇA EM CURSO...' : 'RIVAL CHUTOU!';
    this.emitHud();
  }

  private resolvePenaltyAttempt(scored: boolean): void {
    if (this.penaltyStage !== 'ball-moving') return;
    this.penaltyStage = 'result';
    this.penaltyStageTimer = 1.6;
    const idx = this.penaltyRound - 1;
    const result: PenaltyResult = scored ? 'goal' : 'miss';

    if (this.penaltyTurn === 'home') {
      while (this.penaltyHomeResults.length <= idx) this.penaltyHomeResults.push('pending');
      this.penaltyHomeResults[idx] = result;
      if (scored) {
        this.penaltyBannerText = 'GOOOOL DE PÊNALTI!';
        soundEngine.playWhistle('goal');
        soundEngine.playCrowdGoal();
        this.spawnSparks(this.ballPos, '#38bdf8', 24);
        this.callbacks.onGoalScored('home', true, this.lastShotKmh, this.lastShotWasChip);
      } else {
        this.penaltyBannerText = this.penaltyKeeperTouched ? 'GOLEIRO DEFENDEU!' : 'PARA FORA / NA TRAVE!';
        soundEngine.playBounce(8);
      }
    } else {
      while (this.penaltyAwayResults.length <= idx) this.penaltyAwayResults.push('pending');
      this.penaltyAwayResults[idx] = result;
      if (scored) {
        this.penaltyBannerText = 'GOL DO ADVERSÁRIO!';
        soundEngine.playWhistle('goal');
        this.spawnSparks(this.ballPos, '#ef4444', 20);
      } else {
        this.penaltyBannerText = this.penaltyKeeperTouched ? 'DEFESAAA DO SEU GOLEIRO!' : 'RIVAL PERDEU!';
        soundEngine.playCrowdGoal();
        this.spawnSparks(this.ballPos, '#facc15', 18);
      }
    }

    // Evaluate FIFA shootout winner check
    const hGoals = this.penaltyHomeResults.filter((r) => r === 'goal').length;
    const aGoals = this.penaltyAwayResults.filter((r) => r === 'goal').length;
    const hTaken = this.penaltyHomeResults.filter((r) => r !== 'pending').length;
    const aTaken = this.penaltyAwayResults.filter((r) => r !== 'pending').length;

    if (this.penaltyRound <= 5) {
      const hRem = 5 - hTaken;
      const aRem = 5 - aTaken;
      if (hGoals > aGoals + aRem) this.penaltyWinner = 'home';
      else if (aGoals > hGoals + hRem) this.penaltyWinner = 'away';
    } else if (hTaken === aTaken && hGoals !== aGoals) {
      this.penaltyWinner = hGoals > aGoals ? 'home' : 'away';
    }

    if (this.penaltyWinner) {
      this.penaltyBannerText =
        this.penaltyWinner === 'home' ? 'VITÓRIA NOS PÊNALTIS!' : 'DERROTA NOS PÊNALTIS!';
    }
    this.emitHud();
  }

  private stepPenaltyShootout(dt: number): void {
    const spec = this.arenaSpec;
    const halfG = spec.goalWidth / 2;

    if (this.keys.has('ArrowLeft') || (this.penaltyTurn === 'home' && this.keys.has('KeyA'))) {
      this.aimYaw += dt * 1.15;
    }
    if (this.keys.has('ArrowRight') || (this.penaltyTurn === 'home' && this.keys.has('KeyD'))) {
      this.aimYaw -= dt * 1.15;
    }
    if (this.penaltyTurn === 'home' && this.penaltyStage === 'ready') {
      this.aimYaw = THREE.MathUtils.clamp(this.aimYaw, Math.PI / 2 - 0.52, Math.PI / 2 + 0.52);
      if (this.mouseDownLeft || this.keys.has('KeyK') || this.touchShooting) {
        this.shotCharge = Math.min(1, this.shotCharge + dt * 1.55);
      }
      if (this.userPlayer) {
        this.userPlayer.yaw = this.aimYaw;
        const chargeMat = this.userPlayer.rig.chargeRing.material as THREE.MeshBasicMaterial;
        if (this.shotCharge > 0.02) {
          chargeMat.opacity = 0.85;
          chargeMat.color.setHSL(0.52 - this.shotCharge * 0.4, 0.95, 0.55);
          this.userPlayer.rig.chargeRing.scale.setScalar(1 + this.shotCharge * 0.45);
        } else {
          chargeMat.opacity = 0;
        }
      }
      this.penaltyTurnTimer = Math.max(0, this.penaltyTurnTimer - dt);
      if (this.penaltyTurnTimer <= 0) {
        this.releaseShot(0.62);
      }
    } else if (this.penaltyTurn === 'away' && this.penaltyStage === 'ready') {
      this.penaltyTurnTimer = Math.max(0, this.penaltyTurnTimer - dt);
      if (!this.penaltyAiWindup && this.penaltyTurnTimer <= 0) {
        const dirs: PenaltyDiveDir[] = ['left', 'center', 'right'];
        this.choosePenaltyDive(dirs[Math.floor(Math.random() * dirs.length)]);
      } else if (this.penaltyAiWindup && this.penaltyTurnTimer <= 0) {
        // Execute AI striker penalty kick
        const cornerZ =
          this.penaltyAiTargetDir === 'left'
            ? -halfG * (0.64 + Math.random() * 0.16)
            : this.penaltyAiTargetDir === 'right'
              ? halfG * (0.64 + Math.random() * 0.16)
              : (Math.random() - 0.5) * 0.6;
        // Occasional off-target miss on amateur/pro
        const missChance = this.matchSettings.difficulty === 'amateur' ? 0.22 : this.matchSettings.difficulty === 'pro' ? 0.1 : 0.04;
        const targetZ = Math.random() < missChance ? (Math.random() < 0.5 ? -halfG - 0.65 : halfG + 0.65) : cornerZ;
        _v3.set(spec.halfLength - this.ballPos.x, 0, targetZ - this.ballPos.z).normalize();
        const pwr = this.matchSettings.difficulty === 'legend' ? 20.5 : 17.5;
        this.ballVel.set(_v3.x * pwr, 1.8 + Math.random() * 2.2, _v3.z * pwr);
        this.ballSpinY = (Math.random() - 0.5) * 2.5;
        this.lastShotWasChip = false;
        this.recordShotTelemetry(this.ballVel.length(), this.ballSpinY);
        soundEngine.playKick(0.75, this.ballSpinY);
        this.spawnSparks(this.ballPos, '#ef4444', 10);
        this.beginPenaltyBallFlight();
      }
    } else if (this.penaltyStage === 'ball-moving') {
      this.penaltyStageTimer += dt;
      // Active keeper dive toward chosen corner
      const activeKeeper = this.players.find(
        (p) => p.isKeeper && p.team === (this.penaltyTurn === 'home' ? 'away' : 'home'),
      );
      if (activeKeeper) {
        const diveDir = this.penaltyTurn === 'home' ? this.penaltyAiTargetDir : this.penaltyUserDive || 'center';
        const reactDelay =
          this.penaltyTurn === 'home'
            ? this.matchSettings.difficulty === 'legend'
              ? 0.06
              : this.matchSettings.difficulty === 'pro'
                ? 0.14
                : 0.25
            : 0.06;
        if (this.penaltyStageTimer >= reactDelay) {
          const targetZ =
            diveDir === 'left' ? -halfG * 0.68 : diveDir === 'right' ? halfG * 0.68 : 0;
          const diveSpeed =
            this.penaltyTurn === 'home' && this.matchSettings.difficulty === 'amateur' ? 7.2 : 10.4;
          const dz = targetZ - activeKeeper.pos.z;
          activeKeeper.vel.z = THREE.MathUtils.clamp(dz * 8, -diveSpeed, diveSpeed);
          activeKeeper.vel.x = 0;
          activeKeeper.pos.z = THREE.MathUtils.clamp(
            activeKeeper.pos.z + activeKeeper.vel.z * dt,
            -halfG + 0.35,
            halfG - 0.35,
          );
          activeKeeper.rig.root.position.copy(activeKeeper.pos);
        }
      }

      this.stepBallPhysics(dt);

      // Check miss conditions (saved/parried out, wide, hit wall outside posts, or timed out)
      if (this.penaltyStage === 'ball-moving') {
        const r = this.ballRadius;
        const inGoalZ = Math.abs(this.ballPos.z) < halfG - r * 0.25;
        const inGoalY = this.ballPos.y < spec.goalHeight;
        const hitBackWallOutsideGoal =
          this.ballPos.x >= spec.halfLength - r - 0.08 && (!inGoalZ || !inGoalY);
        const parriedBackwards = this.ballPos.x < spec.halfLength - 1.5 && this.ballVel.x < -0.8;
        const timedOut = this.penaltyStageTimer > 2.6;
        if (hitBackWallOutsideGoal || parriedBackwards || timedOut) {
          this.resolvePenaltyAttempt(false);
        }
      }
    } else if (this.penaltyStage === 'result') {
      // Let ball settle
      this.ballVel.multiplyScalar(0.92);
      this.ballPos.addScaledVector(this.ballVel, dt);
      this.ballPos.y = Math.max(this.ballRadius, this.ballPos.y - 4 * dt);
      if (this.ballObj) {
        this.ballObj.group.position.set(this.ballPos.x, 0, this.ballPos.z);
        this.ballObj.sphere.position.y = this.ballPos.y;
      }

      this.penaltyStageTimer -= dt;
      if (this.penaltyStageTimer <= 0) {
        if (this.penaltyWinner) {
          this.endMatch();
          return;
        }
        if (this.penaltyTurn === 'home') {
          this.penaltyTurn = 'away';
        } else {
          this.penaltyTurn = 'home';
          this.penaltyRound++;
          if (this.penaltyRound > 5) {
            this.penaltyHomeResults.push('pending');
            this.penaltyAwayResults.push('pending');
          }
        }
        this.setupPenaltyTurn();
      }
    }

    // Update penalty camera behind spot facing +X goal
    const spotX = spec.halfLength - 7.0;
    _camGoalPos.set(spotX - 6.2, 2.75, 0);
    this.camera.position.lerp(_camGoalPos, Math.min(1, dt * 8));
    if (this.penaltyTurn === 'home' && this.penaltyStage === 'ready') {
      _forward.set(Math.sin(this.aimYaw), 0, Math.cos(this.aimYaw));
      this.camera.lookAt(spotX + _forward.x * 7.2, 1.0 - this.aimPitch * 1.2, _forward.z * 7.2);
    } else {
      this.camera.lookAt(spec.halfLength, 0.9, this.ballPos.z * 0.4);
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.05) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private endMatch(): void {
    this.phase = 'ended';
    soundEngine.playWhistle('end');
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    const won = this.isPenaltyShootout
      ? this.penaltyWinner === 'home'
      : this.scoreHome > this.scoreAway;
    this.callbacks.onMatchEnded(won, this.scoreHome, this.scoreAway, this.isPenaltyShootout);
    this.emitHud();
  }

  private updateActiveCamera(dt: number): void {
    if (!this.userPlayer) return;
    const p = this.userPlayer;

    if (this.cameraMode === 'pro' || this.cameraMode === 'pro-ballcam') {
      // Smooth Câmera Trás Pro
      this.camYaw = THREE.MathUtils.damp(this.camYaw, this.aimYaw, 18, dt);
      _forward.set(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));

      const distBack = 5.65;
      const heightUp = 2.45 + this.aimPitch * 2.2;
      _camGoalPos.set(
        p.pos.x - _forward.x * distBack,
        p.pos.y + heightUp,
        p.pos.z - _forward.z * distBack,
      );

      // Keep camera within outer stadium clearance
      _camGoalPos.y = Math.max(1.25, _camGoalPos.y);

      const dampSpeed = this.cameraMode === 'pro-ballcam' ? 12 : 18;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoalPos.x, dampSpeed, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoalPos.y, dampSpeed, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoalPos.z, dampSpeed, dt);

      if (this.cameraMode === 'pro-ballcam') {
        _camLookTarget.set(
          THREE.MathUtils.lerp(p.pos.x, this.ballPos.x, 0.72),
          THREE.MathUtils.lerp(0.7, this.ballPos.y + 0.4, 0.65),
          THREE.MathUtils.lerp(p.pos.z, this.ballPos.z, 0.72),
        );
      } else {
        _camLookTarget.set(
          p.pos.x + _forward.x * 6.8,
          p.pos.y + 0.9 - this.aimPitch * 1.4,
          p.pos.z + _forward.z * 6.8,
        );
      }

      this.camera.lookAt(_camLookTarget);

      // Dynamic speed + portrait-aspect FOV widening
      const spd = Math.hypot(p.vel.x, p.vel.z);
      const portraitBoost = this.camera.aspect < 1.1 ? Math.min(18, (1.1 - this.camera.aspect) * 24) : 0;
      const targetFov = (spd > 8.2 ? 65.0 : 61.5) + portraitBoost;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
        this.camera.updateProjectionMatrix();
      }
    } else if (this.cameraMode === 'broadcast') {
      const portraitScale = this.camera.aspect < 1.0 ? 1 + (1.0 - this.camera.aspect) * 0.5 : 1;
      _camGoalPos.set(
        this.ballPos.x * 0.55,
        14.5 * portraitScale,
        (this.arenaSpec.halfWidth + 14.5) * portraitScale,
      );
      this.camera.position.lerp(_camGoalPos, Math.min(1, dt * 6));
      this.camera.lookAt(this.ballPos.x * 0.8, 0.6, this.ballPos.z * 0.65);
    } else {
      // Overhead tactical Hax/WoF angle
      const portraitScale = this.camera.aspect < 1.0 ? 1 + (1.0 - this.camera.aspect) * 0.45 : 1;
      _camGoalPos.set(this.ballPos.x * 0.4, 29 * portraitScale, this.ballPos.z * 0.35 + 11);
      this.camera.position.lerp(_camGoalPos, Math.min(1, dt * 6));
      this.camera.lookAt(this.ballPos.x * 0.55, 0, this.ballPos.z * 0.55);
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        (pt.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      pt.vel.y -= 12 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      if (pt.mesh.position.y < 0.05) {
        pt.mesh.position.y = 0.05;
        pt.vel.y *= -0.4;
      }
      pt.mesh.scale.setScalar(Math.max(0.1, pt.life / pt.maxLife));
    }
  }

  private updateArenaAnimations(dt: number): void {
    if (!this.currentArena) return;
    const t = this.clock.elapsedTime;

    for (const target of this.currentArena.targets) {
      target.hitTimer = Math.max(0, target.hitTimer - dt);
      if (target.moving) {
        target.position.z = target.baseZ + Math.sin(t * 1.8 + target.phase) * 1.75;
        target.mesh.position.z = target.position.z;
      }
      target.mesh.visible = this.trainingDrill === 'targets';
      target.mesh.scale.setScalar(target.hitTimer > 0 ? 1.25 : 1.0);
    }

    if (this.currentArena.crowdMesh && this.goalTeam) {
      // Crowd jump wave during goal celebration
      const count = this.currentArena.crowdMesh.count;
      for (let i = 0; i < count; i++) {
        this.currentArena.crowdMesh.getMatrixAt(i, _mat4);
        _mat4.decompose(_v1, _quat, _v2);
        _v1.y = 6.6 + Math.abs(Math.sin(t * 10 + i)) * 0.45;
        _mat4.compose(_v1, _quat, _v2);
        this.currentArena.crowdMesh.setMatrixAt(i, _mat4);
      }
      this.currentArena.crowdMesh.instanceMatrix.needsUpdate = true;
    }
  }

  private emitHud(): void {
    const hl = this.arenaSpec.halfLength || 22;
    const hw = this.arenaSpec.halfWidth || 14;
    this.callbacks.onHudUpdate({
      phase: this.phase,
      arena: this.arenaSpec.id,
      cameraMode: this.cameraMode,
      scoreHome: this.scoreHome,
      scoreAway: this.scoreAway,
      timeRemaining: this.timeRemaining,
      isOvertime: this.isOvertime,
      shotCharge: this.shotCharge,
      curveInput: this.curveBias,
      lastShotKmh: this.lastShotKmh,
      lastSpinRpm: this.lastSpinRpm,
      goalScorerName: this.goalScorerName,
      goalTeam: this.goalTeam,
      goalCelebration: this.goalCelebration,
      trainingDrill: this.trainingDrill,
      trainingScore: this.trainingScore,
      pointerLocked: this.pointerLocked,
      paused: this.paused,
      replayAngle: this.replayAngle,
      soundMuted: soundEngine.isMuted(),
      radar: {
        ballX: THREE.MathUtils.clamp(this.ballPos.x / hl, -1, 1),
        ballZ: THREE.MathUtils.clamp(this.ballPos.z / hw, -1, 1),
        players: this.players.map((p) => ({
          id: p.id,
          x: THREE.MathUtils.clamp(p.pos.x / hl, -1, 1),
          z: THREE.MathUtils.clamp(p.pos.z / hw, -1, 1),
          team: p.team,
          isUser: p.isUser,
        })),
      },
      isOnline: this.isOnline,
      onlineRoomCode: this.onlineRoomCode,
      cupLabel: this.cupLabel,
      isPenaltyShootout: this.isPenaltyShootout,
      penaltyState: this.isPenaltyShootout
        ? {
            round: this.penaltyRound,
            turn: this.penaltyTurn,
            stage: this.penaltyStage,
            awaitingDiveChoice:
              this.penaltyTurn === 'away' && this.penaltyStage === 'ready' && !this.penaltyAiWindup,
            userDiveChoice: this.penaltyUserDive,
            turnTimer: this.penaltyTurnTimer,
            homeResults: [...this.penaltyHomeResults],
            awayResults: [...this.penaltyAwayResults],
            bannerText: this.penaltyBannerText,
            winner: this.penaltyWinner,
          }
        : null,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('mousedown', this.onMouseDown);
    canvas.removeEventListener('contextmenu', this.onContextMenu);
    canvas.removeEventListener('webglcontextlost', this.onContextLost);

    this.clearScenario();
    this.particleGeo.dispose();
    if (this.envTexture) this.envTexture.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
