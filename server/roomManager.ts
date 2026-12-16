import type { WebSocket } from 'ws';
import type {
  ArenaId,
  ArenaSpec,
  GoalCelebrationType,
  OnlinePlayerInfo,
  OnlineRoomState,
  OnlineRoomSummary,
  OnlineSnapshot,
  OnlineSnapshotPlayer,
  PlayerCustomization,
  PlayerRole,
} from '../src/types/game.ts';
import { ARENA_SPECS, GOAL_CELEBRATION_TYPES } from '../src/types/game.ts';

interface ClientInput {
  moveF: number;
  moveR: number;
  aimYaw: number;
  aimPitch: number;
  curveBias: number;
  jump?: boolean;
  pass?: boolean;
  chip?: boolean;
  shootPower?: number; // > 0 triggers shot
}

interface ServerSimPlayer {
  id: string;
  name: string;
  team: 'home' | 'away';
  isBot: boolean;
  isKeeper: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  kickCooldown: number;
  spinAnim: number;
  custom: PlayerCustomization;
  input: ClientInput;
}

interface RoomClient {
  id: string;
  ws: WebSocket;
  team: 'home' | 'away';
  role: PlayerRole;
  ready: boolean;
  custom: PlayerCustomization;
}

interface Room {
  code: string;
  name: string;
  arena: ArenaId;
  teamSize: 1 | 2 | 3 | 4;
  fillBots: boolean;
  isQuickMatch: boolean;
  hostId: string;
  status: 'lobby' | 'playing';
  clients: Map<string, RoomClient>;
  // Active match state
  tickCount: number;
  phase: 'playing' | 'goal' | 'ended';
  scoreHome: number;
  scoreAway: number;
  timeRemaining: number;
  isOvertime: boolean;
  goalTimer: number;
  goalScorerId: string;
  goalScorerName: string;
  goalTeam: 'home' | 'away' | null;
  goalCelebration: GoalCelebrationType;
  celebrationCycle: number;
  lastTouchId: string;
  ballOwnerId: string | null;
  stealCooldown: number;
  lastShotKmh: number;
  lastSpinRpm: number;
  ball: { x: number; y: number; z: number; vx: number; vy: number; vz: number; spinY: number; radius: number };
  simPlayers: ServerSimPlayer[];
  pendingEvents: NonNullable<OnlineSnapshot['events']>;
}

const DEFAULT_BOT_CUSTOM: PlayerCustomization = {
  name: 'BOT',
  number: 7,
  capStyle: 'bottle-ribbed',
  primaryColor: '#0ea5e9',
  secondaryColor: '#f8fafc',
  rimColor: '#0ea5e9',
  pattern: 'stripes',
  glasses: 'aviator',
  glassesTint: '#090d14',
  hat: 'none',
  trail: 'none',
  ballStyle: 'classic-hex',
};

export class RoomManager {
  private rooms = new Map<string, Room>();
  private clientToRoom = new Map<string, string>();
  private allSockets = new Map<string, WebSocket>();
  private searchQueue: { clientId: string; ws: WebSocket; arena: ArenaId; role: PlayerRole; custom: PlayerCustomization }[] = [];
  private intervalId: NodeJS.Timeout | null = null;
  private nextClientSeq = 1;

  constructor() {
    // 60Hz authoritative simulation tick
    this.intervalId = setInterval(() => this.tickAllRooms(), 1000 / 60);
  }

  public registerConnection(ws: WebSocket): string {
    const id = `p_${this.nextClientSeq++}`;
    this.allSockets.set(id, ws);
    this.send(ws, {
      type: 'connected',
      clientId: id,
      rooms: this.getRoomSummaries(),
      searchingCount: this.searchQueue.length,
    });
    return id;
  }

  public handleDisconnect(clientId: string): void {
    const removed = this.removeFromQueue(clientId);
    this.leaveRoom(clientId);
    this.allSockets.delete(clientId);
    if (removed) {
      this.broadcastRoomsList();
    }
  }

  public handleMessage(clientId: string, raw: string): void {
    const ws = this.allSockets.get(clientId);
    if (!ws) return;

    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    const type = String(msg.type || '');

    if (type === 'list_rooms') {
      this.send(ws, {
        type: 'rooms_list',
        rooms: this.getRoomSummaries(),
        searchingCount: this.searchQueue.length,
      });
      return;
    }

    if (type === 'cancel_search') {
      this.removeFromQueue(clientId);
      this.send(ws, { type: 'searching', searching: false, searchingCount: this.searchQueue.length });
      this.broadcastRoomsList();
      return;
    }

    if (type === 'quick_match' || type === 'find_match') {
      this.leaveRoom(clientId);
      this.removeFromQueue(clientId);
      const custom = (msg.custom as PlayerCustomization) || DEFAULT_BOT_CUSTOM;
      const requestedRole: PlayerRole = 'outfield';
      const requestedArena = (['futsal', 'street', 'stadium'].includes(String(msg.arena))
        ? String(msg.arena)
        : 'futsal') as ArenaId;

      // Look for another live player waiting in the matchmaking queue
      let partner: { clientId: string; ws: WebSocket; arena: ArenaId; role: PlayerRole; custom: PlayerCustomization } | undefined;
      while (this.searchQueue.length > 0) {
        const candidate = this.searchQueue.shift()!;
        if (candidate.clientId !== clientId && candidate.ws.readyState === 1) {
          partner = candidate;
          break;
        }
      }

      if (partner) {
        const code = this.generateCode();
        const matchArena = partner.arena || requestedArena;
        const room: Room = {
          code,
          name: 'Partida Ranqueada',
          arena: matchArena,
          teamSize: 2,
          fillBots: true,
          isQuickMatch: true,
          hostId: partner.clientId,
          status: 'playing',
          clients: new Map(),
          tickCount: 0,
          phase: 'playing',
          scoreHome: 0,
          scoreAway: 0,
          timeRemaining: 180,
          isOvertime: false,
          goalTimer: 0,
          goalScorerId: '',
          goalScorerName: '',
          goalTeam: null,
          goalCelebration: 'backflip',
          celebrationCycle: 0,
          lastTouchId: '',
          ballOwnerId: null,
          stealCooldown: 0,
          lastShotKmh: 0,
          lastSpinRpm: 0,
          ball: {
            x: 0,
            y: matchArena === 'futsal' ? 0.25 : 0.28,
            z: 0,
            vx: 0,
            vy: 0,
            vz: 0,
            spinY: 0,
            radius: matchArena === 'futsal' ? 0.25 : 0.28,
          },
          simPlayers: [],
          pendingEvents: [],
        };
        room.clients.set(partner.clientId, {
          id: partner.clientId,
          ws: partner.ws,
          team: 'home',
          role: 'outfield',
          ready: true,
          custom: partner.custom,
        });
        room.clients.set(clientId, {
          id: clientId,
          ws,
          team: 'away',
          role: requestedRole,
          ready: true,
          custom,
        });
        this.rooms.set(code, room);
        this.clientToRoom.set(partner.clientId, code);
        this.clientToRoom.set(clientId, code);
        this.initRoomMatch(room);

        this.send(partner.ws, { type: 'searching', searching: false, searchingCount: this.searchQueue.length });
        this.send(ws, { type: 'searching', searching: false, searchingCount: this.searchQueue.length });
        this.broadcastRoomState(room);
        this.broadcastToRoom(room, { type: 'match_started', room: this.serializeRoom(room) });
        this.broadcastRoomsList();
        return;
      }

      // No opponent searching yet — wait in matchmaking queue until another player searches
      this.searchQueue.push({ clientId, ws, arena: requestedArena, role: requestedRole, custom });
      this.send(ws, { type: 'searching', searching: true, searchingCount: this.searchQueue.length });
      this.broadcastRoomsList();
      return;
    }

    if (type === 'create_room') {
      this.removeFromQueue(clientId);
      this.leaveRoom(clientId);
      const code = this.generateCode();
      const arena = (['futsal', 'street', 'stadium'].includes(String(msg.arena))
        ? String(msg.arena)
        : 'futsal') as ArenaId;
      const teamSize = ([1, 2, 3, 4].includes(Number(msg.teamSize))
        ? Number(msg.teamSize)
        : 2) as 1 | 2 | 3 | 4;
      const custom = (msg.custom as PlayerCustomization) || DEFAULT_BOT_CUSTOM;
      const room: Room = {
        code,
        name: String(msg.name || `Sala ${code}`).slice(0, 24),
        arena,
        teamSize,
        fillBots: msg.fillBots !== false,
        isQuickMatch: false,
        hostId: clientId,
        status: 'lobby',
        clients: new Map(),
        tickCount: 0,
        phase: 'playing',
        scoreHome: 0,
        scoreAway: 0,
        timeRemaining: 180,
        isOvertime: false,
        goalTimer: 0,
        goalScorerId: '',
        goalScorerName: '',
        goalTeam: null,
        goalCelebration: 'backflip',
        celebrationCycle: 0,
        lastTouchId: '',
        ballOwnerId: null,
        stealCooldown: 0,
        lastShotKmh: 0,
        lastSpinRpm: 0,
        ball: { x: 0, y: 0.28, z: 0, vx: 0, vy: 0, vz: 0, spinY: 0, radius: arena === 'futsal' ? 0.25 : 0.28 },
        simPlayers: [],
        pendingEvents: [],
      };
      const requestedRole: PlayerRole = 'outfield';
      room.clients.set(clientId, {
        id: clientId,
        ws,
        team: 'home',
        role: requestedRole,
        ready: true,
        custom,
      });
      this.rooms.set(code, room);
      this.clientToRoom.set(clientId, code);
      this.broadcastRoomState(room);
      this.broadcastRoomsList();
      return;
    }

    if (type === 'join_room') {
      const code = String(msg.code || '').trim().toUpperCase();
      const room = this.rooms.get(code);
      if (!room) {
        this.send(ws, { type: 'error', message: 'Sala não encontrada.' });
        return;
      }
      if (room.clients.size >= room.teamSize * 2) {
        this.send(ws, { type: 'error', message: 'Sala cheia.' });
        return;
      }
      this.removeFromQueue(clientId);
      this.leaveRoom(clientId);
      const homeCount = Array.from(room.clients.values()).filter((c) => c.team === 'home').length;
      const awayCount = Array.from(room.clients.values()).filter((c) => c.team === 'away').length;
      const assignedTeam = awayCount < homeCount ? 'away' : 'home';
      const custom = (msg.custom as PlayerCustomization) || DEFAULT_BOT_CUSTOM;
      const requestedRole: PlayerRole = 'outfield';

      room.clients.set(clientId, {
        id: clientId,
        ws,
        team: assignedTeam,
        role: requestedRole,
        ready: true,
        custom,
      });
      this.clientToRoom.set(clientId, code);

      if (room.status === 'playing') {
        this.injectJoinerIntoMatch(room, clientId, assignedTeam, custom);
        this.broadcastRoomState(room);
        this.send(ws, { type: 'match_started', room: this.serializeRoom(room) });
      } else {
        this.broadcastRoomState(room);
      }
      this.broadcastRoomsList();
      return;
    }

    if (type === 'leave_room') {
      this.leaveRoom(clientId);
      return;
    }

    const room = this.getClientRoom(clientId);
    if (!room) return;
    const client = room.clients.get(clientId);
    if (!client) return;

    if (type === 'switch_team') {
      const nextTeam = client.team === 'home' ? 'away' : 'home';
      const countTarget = Array.from(room.clients.values()).filter((c) => c.team === nextTeam).length;
      if (countTarget < room.teamSize) {
        client.team = nextTeam;
        client.role = 'outfield';
        this.broadcastRoomState(room);
      }
      return;
    }

    if (type === 'update_custom' && msg.custom) {
      client.custom = msg.custom as PlayerCustomization;
      if (room.status === 'playing') {
        const sp = room.simPlayers.find((p) => p.id === clientId);
        if (sp) {
          sp.custom = client.custom;
          sp.name = (client.custom.name || '').trim() || 'CRAQUE';
        }
      }
      this.broadcastRoomState(room);
      return;
    }

    if (type === 'toggle_ready') {
      client.ready = !client.ready;
      this.broadcastRoomState(room);
      return;
    }

    if (type === 'start_match' || type === 'rematch') {
      if (room.hostId !== clientId) return;
      room.status = 'playing';
      this.initRoomMatch(room);
      this.broadcastRoomState(room);
      this.broadcastToRoom(room, { type: 'match_started', room: this.serializeRoom(room) });
      this.broadcastRoomsList();
      return;
    }

    if (type === 'input' && room.status === 'playing') {
      const sp = room.simPlayers.find((p) => p.id === clientId);
      if (!sp) return;
      const payload = msg.input as Partial<ClientInput>;
      if (!payload) return;
      sp.input.moveF = clamp(Number(payload.moveF) || 0, -1, 1);
      sp.input.moveR = clamp(Number(payload.moveR) || 0, -1, 1);
      sp.input.aimYaw = Number.isFinite(Number(payload.aimYaw)) ? Number(payload.aimYaw) : sp.input.aimYaw;
      sp.input.aimPitch = clamp(Number(payload.aimPitch) || 0, -0.3, 0.5);
      sp.input.curveBias = clamp(Number(payload.curveBias) || 0, -1.2, 1.2);
      if (payload.jump) sp.input.jump = true;
      if (payload.pass) sp.input.pass = true;
      if (payload.chip) sp.input.chip = true;
      if (payload.shootPower && payload.shootPower > 0) {
        sp.input.shootPower = clamp(Number(payload.shootPower), 0.15, 1);
      }
    }
  }

  private injectJoinerIntoMatch(
    room: Room,
    clientId: string,
    team: 'home' | 'away',
    custom: PlayerCustomization,
  ): void {
    const preferredBotIdx = room.simPlayers.findIndex((p) => p.team === team && p.isBot && !p.isKeeper);
    const botIdx =
      preferredBotIdx !== -1
        ? preferredBotIdx
        : room.simPlayers.findIndex((p) => p.team === team && p.isBot);

    const safeName = (custom.name || '').trim() || 'CRAQUE';
    if (botIdx !== -1) {
      const bot = room.simPlayers[botIdx];
      bot.id = clientId;
      bot.name = safeName;
      bot.isBot = false;
      bot.isKeeper = false;
      bot.custom = custom;
      bot.input = {
        moveF: 0,
        moveR: 0,
        aimYaw: team === 'home' ? Math.PI / 2 : -Math.PI / 2,
        aimPitch: 0.1,
        curveBias: 0,
      };
    } else {
      const sp = this.makeSimPlayer(clientId, safeName, team, false, false, custom);
      sp.x = team === 'home' ? -5 : 5;
      sp.z = 0;
      room.simPlayers.push(sp);
    }
  }

  private leaveRoom(clientId: string): void {
    const code = this.clientToRoom.get(clientId);
    if (!code) return;
    this.clientToRoom.delete(clientId);
    const room = this.rooms.get(code);
    if (!room) return;

    room.clients.delete(clientId);
    if (room.clients.size === 0) {
      this.rooms.delete(code);
      this.broadcastRoomsList();
      return;
    }
    if (room.status === 'playing') {
      const sp = room.simPlayers.find((p) => p.id === clientId);
      if (sp) {
        if (room.fillBots) {
          sp.isBot = true;
          sp.name = 'BOT';
          sp.custom = {
            ...DEFAULT_BOT_CUSTOM,
            name: 'BOT',
            primaryColor: sp.team === 'home' ? '#0ea5e9' : '#ef4444',
            rimColor: sp.team === 'home' ? '#0ea5e9' : '#ef4444',
          };
        } else {
          room.simPlayers = room.simPlayers.filter((p) => p.id !== clientId);
        }
      }
    }
    if (room.hostId === clientId) {
      room.hostId = Array.from(room.clients.keys())[0];
    }
    this.broadcastRoomState(room);
    this.broadcastRoomsList();
  }

  private getClientRoom(clientId: string): Room | undefined {
    const code = this.clientToRoom.get(clientId);
    return code ? this.rooms.get(code) : undefined;
  }

  private generateCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    do {
      code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    } while (this.rooms.has(code));
    return code;
  }

  private getRoomSummaries(): OnlineRoomSummary[] {
    return Array.from(this.rooms.values()).map((r) => ({
      code: r.code,
      name: r.name,
      arena: r.arena,
      teamSize: r.teamSize,
      playerCount: r.clients.size,
      maxPlayers: r.teamSize * 2,
      status: r.status,
      fillBots: r.fillBots,
    }));
  }

  private serializeRoom(r: Room): OnlineRoomState {
    const players: OnlinePlayerInfo[] = Array.from(r.clients.values()).map((c) => ({
      id: c.id,
      team: c.team,
      role: c.role,
      ready: c.ready,
      isHost: c.id === r.hostId,
      custom: c.custom,
    }));
    return {
      code: r.code,
      name: r.name,
      arena: r.arena,
      teamSize: r.teamSize,
      playerCount: r.clients.size,
      maxPlayers: r.teamSize * 2,
      status: r.status,
      fillBots: r.fillBots,
      hostId: r.hostId,
      players,
    };
  }

  private broadcastRoomState(room: Room): void {
    this.broadcastToRoom(room, { type: 'room_state', room: this.serializeRoom(room) });
  }

  private removeFromQueue(clientId: string): boolean {
    const before = this.searchQueue.length;
    this.searchQueue = this.searchQueue.filter((q) => q.clientId !== clientId);
    return this.searchQueue.length !== before;
  }

  private broadcastRoomsList(): void {
    const list = this.getRoomSummaries();
    const searchingCount = this.searchQueue.length;
    for (const ws of this.allSockets.values()) {
      this.send(ws, { type: 'rooms_list', rooms: list, searchingCount });
    }
  }

  private broadcastToRoom(room: Room, payload: unknown): void {
    const str = JSON.stringify(payload);
    for (const c of room.clients.values()) {
      if (c.ws.readyState === 1) {
        c.ws.send(str);
      }
    }
  }

  private send(ws: WebSocket, payload: unknown): void {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(payload));
    }
  }

  private initRoomMatch(room: Room): void {
    const spec = ARENA_SPECS[room.arena];
    room.tickCount = 0;
    room.phase = 'playing';
    room.scoreHome = 0;
    room.scoreAway = 0;
    room.timeRemaining = 180;
    room.isOvertime = false;
    room.goalTimer = 0;
    room.goalScorerId = '';
    room.goalScorerName = '';
    room.goalTeam = null;
    room.ballOwnerId = null;
    room.stealCooldown = 0;
    room.lastShotKmh = 0;
    room.lastSpinRpm = 0;
    room.ball = {
      x: 0,
      y: room.arena === 'futsal' ? 0.25 : 0.28,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spinY: 0,
      radius: room.arena === 'futsal' ? 0.25 : 0.28,
    };

    room.simPlayers = [];
    const homeHumans = Array.from(room.clients.values()).filter((c) => c.team === 'home');
    const awayHumans = Array.from(room.clients.values()).filter((c) => c.team === 'away');

    for (const c of homeHumans) {
      const safeName = (c.custom.name || '').trim() || 'CRAQUE';
      room.simPlayers.push(
        this.makeSimPlayer(c.id, safeName, 'home', false, false, c.custom),
      );
    }
    if (room.fillBots) {
      for (let i = homeHumans.length; i < room.teamSize; i++) {
        const isKeeper = room.teamSize >= 2 && i === room.teamSize - 1;
        room.simPlayers.push(
          this.makeSimPlayer(`bot_h_${i}`, isKeeper ? 'GOLEIRO' : `ALIADO ${i + 1}`, 'home', true, isKeeper, {
            ...DEFAULT_BOT_CUSTOM,
            name: isKeeper ? 'GOLEIRO' : `ALIADO ${i + 1}`,
            number: isKeeper ? 1 : i + 7,
            primaryColor: '#0ea5e9',
            rimColor: '#0ea5e9',
          }),
        );
      }
    }

    for (const c of awayHumans) {
      const safeName = (c.custom.name || '').trim() || 'CRAQUE';
      room.simPlayers.push(
        this.makeSimPlayer(c.id, safeName, 'away', false, false, c.custom),
      );
    }
    if (room.fillBots) {
      for (let i = awayHumans.length; i < room.teamSize; i++) {
        const isKeeper = room.teamSize >= 2 && i === room.teamSize - 1;
        room.simPlayers.push(
          this.makeSimPlayer(`bot_a_${i}`, isKeeper ? 'GOLEIRO' : `RIVAL ${i + 1}`, 'away', true, isKeeper, {
            ...DEFAULT_BOT_CUSTOM,
            name: isKeeper ? 'GOLEIRO' : `RIVAL ${i + 1}`,
            number: isKeeper ? 12 : i + 9,
            primaryColor: '#ef4444',
            rimColor: '#ef4444',
          }),
        );
      }
    }

    this.resetKickoff(room, spec);
    room.pendingEvents.push({ kind: 'whistle' });
  }

  private makeSimPlayer(
    id: string,
    name: string,
    team: 'home' | 'away',
    isBot: boolean,
    isKeeper: boolean,
    custom: PlayerCustomization,
  ): ServerSimPlayer {
    return {
      id,
      name,
      team,
      isBot,
      isKeeper,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: team === 'home' ? Math.PI / 2 : -Math.PI / 2,
      kickCooldown: 0,
      spinAnim: 0,
      custom,
      input: { moveF: 0, moveR: 0, aimYaw: team === 'home' ? Math.PI / 2 : -Math.PI / 2, aimPitch: 0.1, curveBias: 0 },
    };
  }

  private resetKickoff(room: Room, spec: ArenaSpec): void {
    room.ballOwnerId = null;
    room.stealCooldown = 0;
    room.ball.x = 0;
    room.ball.y = room.ball.radius;
    room.ball.z = 0;
    room.ball.vx = 0;
    room.ball.vy = 0;
    room.ball.vz = 0;
    room.ball.spinY = 0;

    let hIdx = 0;
    let aIdx = 0;
    for (const p of room.simPlayers) {
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.y = 0;
      p.kickCooldown = 0;
      if (p.team === 'home') {
        p.yaw = Math.PI / 2;
        if (p.isKeeper) {
          p.x = -spec.halfLength + 1.6;
          p.z = 0;
        } else {
          p.x = -4.5 - hIdx * 2.5;
          p.z = hIdx === 0 ? 0 : (hIdx % 2 === 0 ? 1 : -1) * 4.2;
          hIdx++;
        }
      } else {
        p.yaw = -Math.PI / 2;
        if (p.isKeeper) {
          p.x = spec.halfLength - 1.6;
          p.z = 0;
        } else {
          p.x = 4.5 + aIdx * 2.5;
          p.z = aIdx === 0 ? 0 : (aIdx % 2 === 0 ? -1 : 1) * 4.2;
          aIdx++;
        }
      }
    }
  }

  private tickAllRooms(): void {
    const dt = 1 / 60;
    for (const room of this.rooms.values()) {
      if (room.status !== 'playing') continue;
      this.stepRoom(room, dt);
      room.tickCount++;
      // Broadcast snapshots at 30Hz
      if (room.tickCount % 2 === 0 || room.pendingEvents.length > 0) {
        const snapshot: OnlineSnapshot = {
          tick: room.tickCount,
          phase: room.phase,
          scoreHome: room.scoreHome,
          scoreAway: room.scoreAway,
          timeRemaining: room.timeRemaining,
          isOvertime: room.isOvertime,
          goalScorerId: room.goalScorerId,
          goalScorerName: room.goalScorerName,
          goalTeam: room.goalTeam,
          goalCelebration: room.goalCelebration,
          ballOwnerId: room.ballOwnerId,
          ball: {
            x: room.ball.x,
            y: room.ball.y,
            z: room.ball.z,
            vx: room.ball.vx,
            vy: room.ball.vy,
            vz: room.ball.vz,
            spinY: room.ball.spinY,
          },
          players: room.simPlayers.map<OnlineSnapshotPlayer>((p) => ({
            id: p.id,
            name: p.name,
            team: p.team,
            isKeeper: p.isKeeper,
            isBot: p.isBot,
            x: p.x,
            y: p.y,
            z: p.z,
            vx: p.vx,
            vz: p.vz,
            yaw: p.yaw,
            spinAnim: p.spinAnim,
            custom: p.custom,
          })),
          events: room.pendingEvents.length > 0 ? [...room.pendingEvents] : undefined,
          lastShotKmh: room.lastShotKmh,
          lastSpinRpm: room.lastSpinRpm,
        };
        room.pendingEvents = [];
        this.broadcastToRoom(room, { type: 'state', snapshot });
      }
    }
  }

  private stepRoom(room: Room, dt: number): void {
    const spec = ARENA_SPECS[room.arena];

    if (room.phase === 'ended') return;

    if (room.phase === 'goal') {
      room.ball.vx *= 0.92;
      room.ball.vz *= 0.92;
      room.ball.x += room.ball.vx * dt;
      room.ball.z += room.ball.vz * dt;
      room.ball.y = Math.max(room.ball.radius, room.ball.y - 4 * dt);
      const t = 2.0 - room.goalTimer;
      for (let i = 0; i < room.simPlayers.length; i++) {
        const p = room.simPlayers[i];
        const isScorer = room.goalScorerId
          ? p.id === room.goalScorerId
          : p.name === room.goalScorerName && p.team === room.goalTeam;
        if (isScorer) {
          p.spinAnim += dt * 14;
          if (room.goalCelebration === 'airplane' || room.goalCelebration === 'knee-slide') {
            p.x = clamp(p.x + Math.sin(p.yaw) * dt * 4.2, -spec.halfLength + 1, spec.halfLength - 1);
            p.z = clamp(p.z + Math.cos(p.yaw) * dt * 4.2, -spec.halfWidth + 1, spec.halfWidth - 1);
            p.y = room.goalCelebration === 'airplane' ? 0.28 + Math.sin(t * 5) * 0.12 : 0.04;
          } else if (room.goalCelebration === 'champion-leap') {
            p.y = Math.abs(Math.sin(t * 4.6)) * 1.3;
          } else if (room.goalCelebration === 'tornado') {
            p.y = 0.3 + Math.abs(Math.sin(t * 5)) * 0.4;
          } else {
            p.y = Math.abs(Math.sin(t * 8.5)) * 0.95;
          }
        } else if (p.team === room.goalTeam) {
          p.y = Math.abs(Math.sin(t * 8 + i)) * 0.55;
        }
      }
      room.goalTimer -= dt;
      if (room.goalTimer <= 0) {
        if (room.isOvertime) {
          room.phase = 'ended';
          room.pendingEvents.push({ kind: 'whistle' });
          return;
        }
        room.phase = 'playing';
        room.goalScorerId = '';
        room.goalTeam = null;
        for (const p of room.simPlayers) p.spinAnim = 0;
        this.resetKickoff(room, spec);
        room.pendingEvents.push({ kind: 'whistle' });
      }
      return;
    }

    if (!room.isOvertime) {
      room.timeRemaining = Math.max(0, room.timeRemaining - dt);
      if (room.timeRemaining <= 0) {
        if (room.scoreHome === room.scoreAway) {
          room.isOvertime = true;
          room.pendingEvents.push({ kind: 'whistle' });
        } else {
          room.phase = 'ended';
          room.pendingEvents.push({ kind: 'whistle' });
          return;
        }
      }
    }

    // Update players
    for (const p of room.simPlayers) {
      p.kickCooldown = Math.max(0, p.kickCooldown - dt);

      if (p.isBot) {
        this.stepBot(room, p, spec, dt);
      } else {
        this.stepHumanInput(room, p, spec, dt);
      }
    }

    // Player collisions & integrate
    for (let i = 0; i < room.simPlayers.length; i++) {
      for (let j = i + 1; j < room.simPlayers.length; j++) {
        const a = room.simPlayers[i];
        const b = room.simPlayers[j];
        if (Math.abs(a.y - b.y) > 0.75) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.04 && d > 0.001) {
          const overlap = (1.04 - d) * 0.5;
          a.x -= (dx / d) * overlap;
          a.z -= (dz / d) * overlap;
          b.x += (dx / d) * overlap;
          b.z += (dz / d) * overlap;
        }
      }
    }

    for (const p of room.simPlayers) {
      if (p.y > 0 || p.vy !== 0) {
        p.vy -= 21 * dt;
        p.y += p.vy * dt;
        if (p.y <= 0) {
          p.y = 0;
          p.vy = 0;
        }
      }
      p.x = clamp(p.x + p.vx * dt, -spec.halfLength + 0.52, spec.halfLength - 0.52);
      p.z = clamp(p.z + p.vz * dt, -spec.halfWidth + 0.52, spec.halfWidth - 0.52);
    }

    // Ball physics
    this.stepBall(room, spec, dt);
  }

  private stepHumanInput(room: Room, p: ServerSimPlayer, spec: ArenaSpec, dt: number): void {
    const inp = p.input;
    const fx = Math.sin(inp.aimYaw);
    const fz = Math.cos(inp.aimYaw);
    const rx = -Math.cos(inp.aimYaw);
    const rz = Math.sin(inp.aimYaw);

    if (inp.jump) {
      inp.jump = false;
      if (p.y <= 0.04) p.vy = 6.9;
    }

    const inputMag = Math.min(1, Math.hypot(inp.moveF, inp.moveR));
    const maxSpd = 9.8 * (inputMag > 0.05 ? Math.max(0.35, inputMag) : 1);
    const mx = fx * inp.moveF + rx * inp.moveR;
    const mz = fz * inp.moveF + rz * inp.moveR;
    const mLen = Math.hypot(mx, mz);
    if (mLen > 0.01) {
      const nx = mx / mLen;
      const nz = mz / mLen;
      p.vx = damp(p.vx, nx * maxSpd, 8.5, dt);
      p.vz = damp(p.vz, nz * maxSpd, 8.5, dt);
      p.yaw = dampAngle(p.yaw, Math.atan2(nx, nz), 14, dt);
    } else {
      p.vx = damp(p.vx, 0, 10, dt);
      p.vz = damp(p.vz, 0, 10, dt);
      p.yaw = dampAngle(p.yaw, inp.aimYaw, 8, dt);
    }

    const reach = 1.9;
    const yReach = 1.85;

    const hasBall = room.ballOwnerId === p.id;
    const distBall = Math.hypot(room.ball.x - p.x, room.ball.z - p.z);
    if (inp.pass) {
      inp.pass = false;
      if (hasBall || (distBall < reach && room.ball.y < yReach)) {
        room.ballOwnerId = null;
        room.stealCooldown = 0.25;
        if (hasBall) {
          room.ball.x = p.x + fx * 0.76;
          room.ball.z = p.z + fz * 0.76;
        }
        room.ball.vx = fx * 16.5;
        room.ball.vy = 1.8;
        room.ball.vz = fz * 16.5;
        room.ball.spinY = 0;
        p.kickCooldown = 0.28;
        room.lastTouchId = p.id;
        room.lastShotKmh = Math.round(Math.hypot(room.ball.vx, room.ball.vz) * 3.85);
        room.lastSpinRpm = 0;
        room.pendingEvents.push({ kind: 'kick', power: 0.35, spin: 0 });
      }
    }

    if (inp.chip) {
      inp.chip = false;
      if (hasBall || (distBall < reach && room.ball.y < yReach)) {
        room.ballOwnerId = null;
        room.stealCooldown = 0.25;
        if (hasBall) {
          room.ball.x = p.x + fx * 0.76;
          room.ball.z = p.z + fz * 0.76;
        }
        room.ball.vx = fx * 13.8 + p.vx * 0.2;
        room.ball.vy = 9.8;
        room.ball.vz = fz * 13.8 + p.vz * 0.2;
        room.ball.spinY = inp.curveBias * 2.2;
        p.kickCooldown = 0.28;
        room.lastTouchId = p.id;
        room.lastShotKmh = Math.round(Math.hypot(room.ball.vx, room.ball.vy, room.ball.vz) * 3.85);
        room.lastSpinRpm = Math.round(Math.abs(room.ball.spinY) * 95);
        room.pendingEvents.push({ kind: 'kick', power: 0.65, spin: room.ball.spinY });
      }
    }

    if (inp.shootPower && inp.shootPower > 0) {
      const power = inp.shootPower;
      inp.shootPower = 0;
      if (hasBall || (distBall < reach && room.ball.y < yReach)) {
        room.ballOwnerId = null;
        room.stealCooldown = 0.28;
        if (hasBall) {
          room.ball.x = p.x + fx * 0.76;
          room.ball.z = p.z + fz * 0.76;
        }
        const isVolley = p.y > 0.15 || room.ball.y > 0.65;
        const spd = (isVolley ? 25.5 : 22.0) * (0.55 + power * 0.65);
        const loft = isVolley ? 1.8 + power * 2.2 : 2.2 + power * 5.8 + Math.max(0, -inp.aimPitch) * 5;
        room.ball.vx = fx * spd + p.vx * 0.25;
        room.ball.vy = loft;
        room.ball.vz = fz * spd + p.vz * 0.25;
        room.ball.spinY = clamp(inp.curveBias - inp.moveR * 0.75, -1.2, 1.2) * (3.5 + power * 5.5);
        p.kickCooldown = 0.28;
        room.lastTouchId = p.id;
        room.lastShotKmh = Math.round(Math.hypot(room.ball.vx, room.ball.vy, room.ball.vz) * 3.85);
        room.lastSpinRpm = Math.round(Math.abs(room.ball.spinY) * 95);
        room.pendingEvents.push({ kind: 'kick', power, spin: room.ball.spinY });
      }
    }
  }

  private kickClearAsKeeper(room: Room, spec: ArenaSpec, p: ServerSimPlayer, clearDirX: number): void {
    room.ballOwnerId = null;
    room.stealCooldown = 0.32;
    let targetZ = (p.z >= 0 ? -1 : 1) * (spec.halfWidth * 0.35);
    for (const mate of room.simPlayers) {
      if (mate.team === p.team && mate.id !== p.id) {
        targetZ = clamp(mate.z * 0.75, -spec.halfWidth * 0.65, spec.halfWidth * 0.65);
        break;
      }
    }
    const dxC = clearDirX * 16;
    const dzC = targetZ - room.ball.z;
    const lenC = Math.hypot(dxC, dzC) || 1;
    const clearPower = 20.5;
    room.ball.x = p.x + clearDirX * (room.ball.radius + 0.65);
    room.ball.vx = (dxC / lenC) * clearPower;
    room.ball.vy = 5.4;
    room.ball.vz = (dzC / lenC) * clearPower;
    room.ball.spinY = (Math.random() - 0.5) * 2.4;
    p.kickCooldown = 0.65;
    p.yaw = clearDirX > 0 ? Math.PI / 2 : -Math.PI / 2;
    room.lastTouchId = p.id;
    room.lastShotKmh = Math.round(Math.hypot(room.ball.vx, room.ball.vy, room.ball.vz) * 3.85);
    room.lastSpinRpm = Math.round(Math.abs(room.ball.spinY) * 95);
    room.pendingEvents.push({ kind: 'kick', power: 0.78, spin: room.ball.spinY });
  }

  private stepBot(room: Room, p: ServerSimPlayer, spec: ArenaSpec, dt: number): void {
    const oppGoalX = p.team === 'home' ? spec.halfLength : -spec.halfLength;
    const ownGoalX = -oppGoalX;
    const clearDirX = p.team === 'home' ? 1 : -1;
    let tx = p.x;
    let tz = p.z;

    if (p.isKeeper) {
      const boxDepth = Math.min(7.5, Math.max(5.5, spec.halfLength * 0.28));
      const boxHalfZ = spec.goalWidth * 0.9;
      const ballInKeeperBox =
        Math.abs(room.ball.x - ownGoalX) <= boxDepth &&
        Math.abs(room.ball.z) <= boxHalfZ &&
        room.ball.y < spec.goalHeight + 1.4;

      tx = p.team === 'home' ? -spec.halfLength + 1.55 : spec.halfLength - 1.55;
      tz = clamp(room.ball.z * 0.68, -spec.goalWidth * 0.44, spec.goalWidth * 0.44);
      if (ballInKeeperBox && p.kickCooldown <= 0) {
        tx = room.ball.x;
        tz = room.ball.z;
      }

      const distXZ = Math.hypot(room.ball.x - p.x, room.ball.z - p.z);
      if (
        ((ballInKeeperBox && distXZ < 1.65 && room.ball.y < 2.15) ||
          (distXZ < 1.45 && room.ball.y < 1.85)) &&
        p.kickCooldown <= 0
      ) {
        this.kickClearAsKeeper(room, spec, p, clearDirX);
        return;
      }
    } else {
      const botHasBall = room.ballOwnerId === p.id;
      if (botHasBall) {
        tx = oppGoalX;
        tz = Math.sin(room.tickCount * 0.04 + p.x) * (spec.goalWidth * 0.35);
        const distOpp = Math.hypot(oppGoalX - p.x, p.z);
        if ((distOpp < spec.halfLength * 0.75 || Math.random() < 0.015) && p.kickCooldown <= 0) {
          room.ballOwnerId = null;
          room.stealCooldown = 0.28;
          const dxS = oppGoalX - room.ball.x;
          const dzS = (Math.random() - 0.5) * (spec.goalWidth * 0.65) - room.ball.z;
          const lenS = Math.hypot(dxS, dzS) || 1;
          room.ball.vx = (dxS / lenS) * 16.5;
          room.ball.vy = 2.4;
          room.ball.vz = (dzS / lenS) * 16.5;
          p.kickCooldown = 0.6;
          room.lastTouchId = p.id;
          room.pendingEvents.push({ kind: 'kick', power: 0.6, spin: 0 });
        }
      } else {
        tx = room.ball.x;
        tz = room.ball.z;
        const dist = Math.hypot(room.ball.x - p.x, room.ball.z - p.z);
        if (dist < 1.3 && p.kickCooldown <= 0 && room.ball.y < 1.3 && !room.ballOwnerId) {
          const dx = oppGoalX - room.ball.x;
          const dz = (Math.random() - 0.5) * (spec.goalWidth * 0.65) - room.ball.z;
          const len = Math.hypot(dx, dz) || 1;
          room.ball.vx = (dx / len) * 16.5;
          room.ball.vy = 2.4;
          room.ball.vz = (dz / len) * 16.5;
          p.kickCooldown = 0.6;
          room.lastTouchId = p.id;
          room.pendingEvents.push({ kind: 'kick', power: 0.6, spin: 0 });
        }
      }
    }

    const dx = tx - p.x;
    const dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    const spd = p.isKeeper ? 9.2 : 8.0;
    if (d > 0.25) {
      p.vx = damp(p.vx, (dx / d) * spd, 8, dt);
      p.vz = damp(p.vz, (dz / d) * spd, 8, dt);
      p.yaw = dampAngle(p.yaw, Math.atan2(dx, dz), 10, dt);
    } else {
      p.vx = damp(p.vx, 0, 8, dt);
      p.vz = damp(p.vz, 0, 8, dt);
    }
  }

  private stepBall(room: Room, spec: ArenaSpec, dt: number): void {
    room.stealCooldown = Math.max(0, room.stealCooldown - dt);
    const b = room.ball;
    const r = b.radius;

    // Active ball control / dribble tether
    if (room.ballOwnerId) {
      let owner = room.simPlayers.find((p) => p.id === room.ballOwnerId);
      if (!owner || owner.isKeeper || owner.kickCooldown > 0 || owner.y > 0.55) {
        room.ballOwnerId = null;
      } else {
        if (room.stealCooldown <= 0) {
          for (const other of room.simPlayers) {
            if (other.team !== owner.team && other.kickCooldown <= 0 && other.y < 0.6) {
              const distBall = Math.hypot(b.x - other.x, b.z - other.z);
              const distOwner = Math.hypot(owner.x - other.x, owner.z - other.z);
              if (other.isKeeper) {
                if (distBall < 1.45 || distOwner < 1.45) {
                  this.kickClearAsKeeper(room, spec, other, other.team === 'home' ? 1 : -1);
                  return;
                }
              } else if (distBall < 1.05 || distOwner < 1.12) {
                room.ballOwnerId = other.id;
                room.stealCooldown = 0.36;
                room.lastTouchId = other.id;
                room.pendingEvents.push({ kind: 'bounce' });
                owner = other;
                break;
              }
            }
          }
        }

        const carryDist = r + 0.54;
        const rawX = owner.x + Math.sin(owner.yaw) * carryDist;
        const rawZ = owner.z + Math.cos(owner.yaw) * carryDist;
        const halfG = spec.goalWidth / 2;
        const inGoalOpening = Math.abs(rawZ) < halfG - r * 0.25;
        const targetX = inGoalOpening ? rawX : clamp(rawX, -spec.halfLength + r, spec.halfLength - r);
        const targetZ = clamp(rawZ, -spec.halfWidth + r, spec.halfWidth - r);
        b.x = damp(b.x, targetX, 24, dt);
        b.z = damp(b.z, targetZ, 24, dt);
        b.y = damp(b.y, r, 22, dt);
        b.vx = owner.vx;
        b.vy = 0;
        b.vz = owner.vz;
        b.spinY = 0;
        room.lastTouchId = owner.id;

        if (inGoalOpening && b.y < spec.goalHeight) {
          if (b.x > spec.halfLength + r * 0.5) {
            this.triggerGoal(room, 'home');
            return;
          }
          if (b.x < -spec.halfLength - r * 0.5) {
            this.triggerGoal(room, 'away');
            return;
          }
        }
        return;
      }
    }

    b.vy -= 18.5 * dt;

    if (Math.abs(b.spinY) > 0.05) {
      const hSpd = Math.hypot(b.vx, b.vz);
      if (hSpd > 2) {
        const m = 0.115 * b.spinY;
        b.vx += -b.vz * m * dt;
        b.vz += b.vx * m * dt;
      }
      b.spinY *= Math.pow(0.55, dt);
    }

    const fric = b.y <= r + 0.03 ? Math.pow(spec.groundFriction, dt * 60) : Math.pow(0.996, dt * 60);
    b.vx *= fric;
    b.vz *= fric;

    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;

    if (b.y < r) {
      b.y = r;
      if (b.vy < -1.4) {
        b.vy = -b.vy * spec.ballRestitution;
        room.pendingEvents.push({ kind: 'bounce' });
      } else {
        b.vy = 0;
      }
    }

    // Player-ball control capture or contact
    for (const p of room.simPlayers) {
      const dx = b.x - p.x;
      const dy = b.y - (p.y + 0.24);
      const dz = b.z - p.z;
      const dist = Math.hypot(dx, dy, dz);
      const minD = r + 0.54;
      if (p.isKeeper) {
        if (p.kickCooldown <= 0 && b.y < 2.1 && dist < minD + 0.55) {
          this.kickClearAsKeeper(room, spec, p, p.team === 'home' ? 1 : -1);
          break;
        }
      } else if (p.kickCooldown <= 0 && p.y < 0.45 && b.y < 1.05 && dist < minD + 0.16) {
        room.ballOwnerId = p.id;
        room.stealCooldown = 0.28;
        room.lastTouchId = p.id;
        room.pendingEvents.push({ kind: 'bounce' });
        break;
      }
      if (dist < minD && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        const nz = dz / dist;
        b.x = p.x + nx * minD;
        b.y = Math.max(r, p.y + 0.24 + ny * minD);
        b.z = p.z + nz * minD;
        const relDot = (b.vx - p.vx) * nx + (b.vz - p.vz) * nz;
        if (relDot < 0) {
          b.vx -= relDot * nx * 1.45;
          b.vz -= relDot * nz * 1.45;
        }
        const pushMult = 1.15;
        b.vx += p.vx * 0.42 * pushMult + nx * 1.8;
        b.vz += p.vz * 0.42 * pushMult + nz * 1.8;
        room.lastTouchId = p.id;
      }
    }

    // Goalposts
    const halfG = spec.goalWidth / 2;
    const postR = 0.095;
    for (const gx of [-spec.halfLength, spec.halfLength]) {
      for (const gz of [-halfG, halfG]) {
        if (b.y <= spec.goalHeight + r) {
          const dx = b.x - gx;
          const dz = b.z - gz;
          const dist = Math.hypot(dx, dz);
          if (dist < r + postR && dist > 0.001) {
            const nx = dx / dist;
            const nz = dz / dist;
            b.x = gx + nx * (r + postR);
            b.z = gz + nz * (r + postR);
            const dot = b.vx * nx + b.vz * nz;
            if (dot < 0) {
              b.vx -= 1.85 * dot * nx;
              b.vz -= 1.85 * dot * nz;
              room.pendingEvents.push({ kind: 'post' });
            }
          }
        }
      }
      if (Math.abs(b.z) <= halfG + r) {
        const dx = b.x - gx;
        const dy = b.y - spec.goalHeight;
        const dist = Math.hypot(dx, dy);
        if (dist < r + postR && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = gx + nx * (r + postR);
          b.y = spec.goalHeight + ny * (r + postR);
          const dot = b.vx * nx + b.vy * ny;
          if (dot < 0) {
            b.vx -= 1.85 * dot * nx;
            b.vy -= 1.85 * dot * ny;
            room.pendingEvents.push({ kind: 'post' });
          }
        }
      }
    }

    const inGoalZ = Math.abs(b.z) < halfG - r * 0.25;
    const inGoalY = b.y < spec.goalHeight;
    if (inGoalZ && inGoalY) {
      if (b.x > spec.halfLength + r * 0.5) {
        this.triggerGoal(room, 'home');
        return;
      }
      if (b.x < -spec.halfLength - r * 0.5) {
        this.triggerGoal(room, 'away');
        return;
      }
    }

    // Walls
    if (b.z > spec.halfWidth - r) {
      b.z = spec.halfWidth - r;
      if (b.vz > 0) {
        b.vz = -b.vz * spec.wallRestitution;
        room.pendingEvents.push({ kind: 'bounce' });
      }
    } else if (b.z < -spec.halfWidth + r) {
      b.z = -spec.halfWidth + r;
      if (b.vz < 0) {
        b.vz = -b.vz * spec.wallRestitution;
        room.pendingEvents.push({ kind: 'bounce' });
      }
    }

    if (!inGoalZ || !inGoalY) {
      if (b.x > spec.halfLength - r) {
        b.x = spec.halfLength - r;
        if (b.vx > 0) {
          b.vx = -b.vx * spec.wallRestitution;
          room.pendingEvents.push({ kind: 'bounce' });
        }
      } else if (b.x < -spec.halfLength + r) {
        b.x = -spec.halfLength + r;
        if (b.vx < 0) {
          b.vx = -b.vx * spec.wallRestitution;
          room.pendingEvents.push({ kind: 'bounce' });
        }
      }
    }
  }

  private triggerGoal(room: Room, team: 'home' | 'away'): void {
    room.ballOwnerId = null;
    room.stealCooldown = 0;
    if (team === 'home') room.scoreHome++;
    else room.scoreAway++;
    const scorer = room.simPlayers.find((p) => p.id === room.lastTouchId);
    room.goalScorerId = scorer ? scorer.id : '';
    room.goalScorerName = scorer ? scorer.name : team === 'home' ? 'TIME AZUL' : 'TIME VERMELHO';
    room.goalTeam = team;
    room.goalCelebration = GOAL_CELEBRATION_TYPES[room.celebrationCycle % GOAL_CELEBRATION_TYPES.length];
    room.celebrationCycle++;
    room.phase = 'goal';
    room.goalTimer = 2.0;
    room.pendingEvents.push({ kind: 'goal' });
  }

  public dispose(): void {
    if (this.intervalId) clearInterval(this.intervalId);
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

function dampAngle(current: number, target: number, lambda: number, dt: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}
