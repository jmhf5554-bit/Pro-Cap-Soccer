/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ARENA_SPECS,
  ArenaId,
  CUP_ROUNDS,
  CupProgress,
  DEFAULT_CUSTOMIZATION,
  DEFAULT_STATS,
  HudState,
  itemUnlockKey,
  MatchSettings,
  OnlineRoomState,
  OnlineRoomSummary,
  OnlineSnapshot,
  PenaltyDiveDir,
  PlayerCustomization,
  PlayerStats,
  STARTER_UNLOCKED_ITEMS,
  TrainingDrill,
} from './types/game';
import { FootballGameEngine } from './three/gameEngine';
import { MainMenuOverlay } from './components/MainMenuOverlay';
import { MatchHUD } from './components/MatchHUD';
import { LockerRoomModal } from './components/LockerRoomModal';
import { CupModal } from './components/CupModal';
import { OnlineLobbyModal } from './components/OnlineLobbyModal';
import { MissionsModal } from './components/MissionsModal';

const STORAGE_CUSTOM_KEY = 'wof3d_custom_v1';
const STORAGE_STATS_KEY = 'wof3d_stats_v1';
const STORAGE_SETTINGS_KEY = 'wof3d_settings_v1';
const STORAGE_CUP_KEY = 'wof3d_cup_v1';

const DEFAULT_CUP: CupProgress = {
  active: false,
  roundIndex: 0,
  eliminated: false,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function loadStatsSafe(custom: PlayerCustomization): PlayerStats {
  const loaded = loadJson<PlayerStats>(STORAGE_STATS_KEY, DEFAULT_STATS);
  const ownedSet = new Set<string>([
    ...STARTER_UNLOCKED_ITEMS,
    ...(Array.isArray(loaded.unlockedItems) ? loaded.unlockedItems : []),
    itemUnlockKey('cap', custom.capStyle),
    itemUnlockKey('pattern', custom.pattern),
    itemUnlockKey('glasses', custom.glasses),
    itemUnlockKey('hat', custom.hat),
    itemUnlockKey('trail', custom.trail),
    itemUnlockKey('ball', custom.ballStyle),
  ]);
  return {
    ...DEFAULT_STATS,
    ...loaded,
    coins: typeof loaded.coins === 'number' && Number.isFinite(loaded.coins) ? loaded.coins : DEFAULT_STATS.coins,
    unlockedItems: Array.from(ownedSet),
    claimedMissions: Array.isArray(loaded.claimedMissions) ? loaded.claimedMissions : [],
  };
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<FootballGameEngine | null>(null);
  const activeCupMatchRef = useRef(false);
  const standalonePenaltyRef = useRef(false);

  // WebSocket multiplayer refs
  const wsRef = useRef<WebSocket | null>(null);
  const selfIdRef = useRef('');
  const pendingQuickMatchRef = useRef<{ arena: ArenaId; custom: PlayerCustomization } | null>(null);

  const [customization, setCustomization] = useState<PlayerCustomization>(() =>
    loadJson(STORAGE_CUSTOM_KEY, DEFAULT_CUSTOMIZATION),
  );
  const [stats, setStats] = useState<PlayerStats>(() =>
    loadStatsSafe(loadJson(STORAGE_CUSTOM_KEY, DEFAULT_CUSTOMIZATION)),
  );
  const [settings, setSettings] = useState<MatchSettings>(() =>
    loadJson<MatchSettings>(STORAGE_SETTINGS_KEY, {
      arena: 'futsal',
      teamSize: 3,
      durationSec: 180,
      difficulty: 'pro',
      playerRole: 'outfield',
    }),
  );
  const [cup, setCup] = useState<CupProgress>(() =>
    loadJson<CupProgress>(STORAGE_CUP_KEY, DEFAULT_CUP),
  );

  const [lockerOpen, setLockerOpen] = useState(false);
  const [missionsOpen, setMissionsOpen] = useState(false);
  const [cupModalOpen, setCupModalOpen] = useState(false);
  const [onlineModalOpen, setOnlineModalOpen] = useState(false);

  // Online lobby state
  const [onlineConnected, setOnlineConnected] = useState(false);
  const [onlineSelfId, setOnlineSelfId] = useState('');
  const [onlineRooms, setOnlineRooms] = useState<OnlineRoomSummary[]>([]);
  const [currentRoom, setCurrentRoom] = useState<OnlineRoomState | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchingCount, setSearchingCount] = useState(0);
  const [touchEnabled, setTouchEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(pointer: coarse)')?.matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0
    );
  });

  const [hud, setHud] = useState<HudState>({
    phase: 'menu',
    arena: settings.arena,
    cameraMode: 'pro',
    scoreHome: 0,
    scoreAway: 0,
    timeRemaining: settings.durationSec,
    isOvertime: false,
    shotCharge: 0,
    curveInput: 0,
    lastShotKmh: 0,
    lastSpinRpm: 0,
    goalScorerName: '',
    goalTeam: null,
    goalCelebration: 'backflip',
    trainingDrill: 'free',
    trainingScore: 0,
    pointerLocked: false,
    paused: false,
    replayAngle: 0,
    soundMuted: false,
    radar: { ballX: 0, ballZ: 0, players: [] },
    isOnline: false,
    onlineRoomCode: null,
    cupLabel: null,
    isPenaltyShootout: false,
    penaltyState: null,
  });

  const sendWs = useCallback((payload: unknown) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  }, []);

  const ensureWebSocket = useCallback(() => {
    const existing = wsRef.current;
    if (
      existing &&
      (existing.readyState === WebSocket.OPEN || existing.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setOnlineConnected(true);
      setOnlineError(null);
    };

    ws.onclose = () => {
      setOnlineConnected(false);
      if (wsRef.current === ws) {
        wsRef.current = null;
      }
    };

    ws.onerror = () => {
      setOnlineError('Não foi possível conectar ao servidor multiplayer.');
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');
      if (type === 'connected') {
        const cid = String(msg.clientId || '');
        selfIdRef.current = cid;
        setOnlineSelfId(cid);
        setOnlineRooms((msg.rooms as OnlineRoomSummary[]) || []);
        setSearchingCount(Number(msg.searchingCount) || 0);
        if (pendingQuickMatchRef.current) {
          const req = pendingQuickMatchRef.current;
          pendingQuickMatchRef.current = null;
          setSearching(true);
          sendWs({ type: 'find_match', arena: req.arena, role: 'outfield', custom: req.custom });
        }
      } else if (type === 'rooms_list') {
        setOnlineRooms((msg.rooms as OnlineRoomSummary[]) || []);
        if (msg.searchingCount !== undefined) {
          setSearchingCount(Number(msg.searchingCount) || 0);
        }
      } else if (type === 'searching') {
        setSearching(Boolean(msg.searching));
        if (msg.searchingCount !== undefined) {
          setSearchingCount(Number(msg.searchingCount) || 0);
        }
      } else if (type === 'room_state') {
        setCurrentRoom((msg.room as OnlineRoomState) || null);
        setSearching(false);
        setOnlineError(null);
      } else if (type === 'match_started') {
        const room = msg.room as OnlineRoomState;
        if (!room) return;
        setSearching(false);
        setCurrentRoom(room);
        setOnlineModalOpen(false);
        setCupModalOpen(false);
        activeCupMatchRef.current = false;
        engineRef.current?.startOnlineMatch(room, selfIdRef.current, (input) => {
          sendWs({ type: 'input', input });
        });
      } else if (type === 'state') {
        engineRef.current?.applyOnlineSnapshot(msg.snapshot as OnlineSnapshot);
      } else if (type === 'error') {
        setOnlineError(String(msg.message || 'Erro na sala online.'));
      }
    };
  }, [sendWs]);

  // Mount Three.js engine once
  useEffect(() => {
    const container = canvasMountRef.current;
    if (!container) return;

    const engine = new FootballGameEngine(container, customization, settings, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onGoalScored: (team, isUserScorer, shotKmh, wasChip) => {
        if (team === 'home' && isUserScorer) {
          setStats((prev) => {
            const updated: PlayerStats = {
              ...prev,
              goals: prev.goals + 1,
              chipGoals: prev.chipGoals + (wasChip ? 1 : 0),
              coins: prev.coins + 15,
              topShotKmh: Math.max(prev.topShotKmh, shotKmh),
            };
            localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(updated));
            return updated;
          });
        }
      },
      onMatchEnded: (won, _sH, _sA, wasPenaltyShootout) => {
        let wonFullCup = false;
        if (activeCupMatchRef.current) {
          activeCupMatchRef.current = false;
          setCup((prev) => {
            let nextCup: CupProgress;
            if (won) {
              const nextRound = prev.roundIndex + 1;
              if (nextRound >= CUP_ROUNDS.length) {
                wonFullCup = true;
              }
              nextCup = {
                active: nextRound < CUP_ROUNDS.length,
                roundIndex: nextRound,
                eliminated: false,
              };
            } else {
              nextCup = {
                ...prev,
                active: false,
                eliminated: true,
              };
            }
            localStorage.setItem(STORAGE_CUP_KEY, JSON.stringify(nextCup));
            return nextCup;
          });
        }

        const reward =
          (won ? (wasPenaltyShootout ? 45 : 60) : 20) + (wonFullCup ? 120 : 0);

        setStats((prev) => {
          const updated: PlayerStats = {
            ...prev,
            matchesPlayed: prev.matchesPlayed + 1,
            matchesWon: prev.matchesWon + (won ? 1 : 0),
            cupsWon: prev.cupsWon + (wonFullCup ? 1 : 0),
            penaltiesWon: prev.penaltiesWon + (won && wasPenaltyShootout ? 1 : 0),
            coins: prev.coins + reward,
          };
          localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(updated));
          return updated;
        });
      },
      onShotStats: (kmh) => {
        setStats((prev) => {
          if (kmh <= prev.topShotKmh) return prev;
          const updated = { ...prev, topShotKmh: kmh };
          localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(updated));
          return updated;
        });
      },
      onTargetHit: () => {
        setStats((prev) => {
          const updated = {
            ...prev,
            targetsHit: prev.targetsHit + 1,
            coins: prev.coins + 8,
          };
          localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(updated));
          return updated;
        });
      },
    });

    engineRef.current = engine;
    engine.setTouchActive(touchEnabled);
    return () => {
      engine.dispose();
      engineRef.current = null;
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setTouchActive(touchEnabled);
  }, [touchEnabled]);

  const handleCustomizationChange = (next: PlayerCustomization) => {
    setCustomization(next);
    localStorage.setItem(STORAGE_CUSTOM_KEY, JSON.stringify(next));
    engineRef.current?.updateCustomization(next);
    if (currentRoom) {
      sendWs({ type: 'update_custom', custom: next });
    }
  };

  const handlePlayerNameChange = (name: string) => {
    handleCustomizationChange({ ...customization, name });
  };

  const handleSelectArena = (arena: ArenaId) => {
    const nextSettings: MatchSettings = {
      ...settings,
      arena,
      teamSize: ARENA_SPECS[arena].defaultTeamSize,
    };
    setSettings(nextSettings);
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(nextSettings));
    engineRef.current?.loadScenario(arena, 'menu');
  };

  const handleChangeSettings = (next: MatchSettings) => {
    setSettings(next);
    localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(next));
  };

  const handleStartMatch = () => {
    if (currentRoom) {
      sendWs({ type: 'leave_room' });
      setCurrentRoom(null);
    }
    activeCupMatchRef.current = false;
    standalonePenaltyRef.current = false;
    engineRef.current?.startMatch(settings);
    engineRef.current?.requestCameraLock(touchEnabled);
  };

  const handleStartPenalties = () => {
    if (currentRoom) {
      sendWs({ type: 'leave_room' });
      setCurrentRoom(null);
    }
    activeCupMatchRef.current = false;
    standalonePenaltyRef.current = true;
    engineRef.current?.startPenaltyShootout(settings.arena, settings.difficulty);
    engineRef.current?.requestCameraLock(touchEnabled);
  };

  const handleBuyItem = (itemKey: string, price: number): boolean => {
    if (stats.unlockedItems.includes(itemKey)) return true;
    if (stats.coins < price) return false;
    const updated: PlayerStats = {
      ...stats,
      coins: stats.coins - price,
      unlockedItems: [...stats.unlockedItems, itemKey],
    };
    setStats(updated);
    localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(updated));
    return true;
  };

  const handleClaimMission = (missionId: string, rewardCoins: number) => {
    setStats((prev) => {
      if (prev.claimedMissions.includes(missionId)) return prev;
      const updated: PlayerStats = {
        ...prev,
        coins: prev.coins + rewardCoins,
        claimedMissions: [...prev.claimedMissions, missionId],
      };
      localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const handleStartCupRound = () => {
    if (cup.roundIndex >= CUP_ROUNDS.length || cup.eliminated) return;
    if (currentRoom) {
      sendWs({ type: 'leave_room' });
      setCurrentRoom(null);
    }
    const round = CUP_ROUNDS[cup.roundIndex];
    const nextCup: CupProgress = { ...cup, active: true };
    setCup(nextCup);
    localStorage.setItem(STORAGE_CUP_KEY, JSON.stringify(nextCup));
    setCupModalOpen(false);
    activeCupMatchRef.current = true;
    standalonePenaltyRef.current = false;
    engineRef.current?.startMatch(
      {
        arena: round.arena,
        teamSize: round.teamSize,
        durationSec: round.durationSec,
        difficulty: round.difficulty,
        playerRole: 'outfield',
      },
      `${round.stageName} · vs ${round.clubName}`,
    );
    engineRef.current?.requestCameraLock(touchEnabled);
  };

  const handleResetCup = () => {
    const fresh: CupProgress = { active: false, roundIndex: 0, eliminated: false };
    setCup(fresh);
    localStorage.setItem(STORAGE_CUP_KEY, JSON.stringify(fresh));
  };

  const handleOpenOnline = () => {
    ensureWebSocket();
    setOnlineModalOpen(true);
    sendWs({ type: 'list_rooms' });
  };

  const handleQuickMatchOnline = () => {
    const targetArena: ArenaId = settings.arena === 'training' ? 'futsal' : settings.arena;
    setOnlineModalOpen(true);
    setOnlineError(null);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && selfIdRef.current) {
      setSearching(true);
      sendWs({ type: 'find_match', arena: targetArena, role: 'outfield', custom: customization });
    } else {
      setSearching(true);
      pendingQuickMatchRef.current = { arena: targetArena, custom: customization };
      ensureWebSocket();
    }
  };

  const handleCancelSearch = () => {
    pendingQuickMatchRef.current = null;
    setSearching(false);
    sendWs({ type: 'cancel_search' });
  };

  const handleReturnMenu = () => {
    activeCupMatchRef.current = false;
    standalonePenaltyRef.current = false;
    if (hud.isOnline) {
      sendWs({ type: 'leave_room' });
      setCurrentRoom(null);
    }
    engineRef.current?.returnToMenu();
  };

  const handleRestartMatch = () => {
    if (hud.isOnline) {
      if (currentRoom && currentRoom.hostId === onlineSelfId) {
        sendWs({ type: 'rematch' });
      } else {
        setOnlineModalOpen(true);
      }
      return;
    }
    if (standalonePenaltyRef.current) {
      handleStartPenalties();
      return;
    }
    handleStartMatch();
  };

  const handleContinueCup = () => {
    activeCupMatchRef.current = false;
    standalonePenaltyRef.current = false;
    engineRef.current?.returnToMenu();
    setCupModalOpen(true);
  };

  return (
    <div className="relative h-dvh w-screen overflow-hidden bg-[#090d14]">
      {/* Isolated WebGL Viewport Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0 h-full w-full" />

      {/* Main Menu Overlay */}
      {hud.phase === 'menu' && !lockerOpen && !missionsOpen && !cupModalOpen && !onlineModalOpen && (
        <MainMenuOverlay
          settings={settings}
          customization={customization}
          stats={stats}
          soundMuted={hud.soundMuted}
          onSelectArena={handleSelectArena}
          onChangeSettings={handleChangeSettings}
          onChangePlayerName={handlePlayerNameChange}
          onStartMatch={handleStartMatch}
          onStartPenalties={handleStartPenalties}
          onQuickMatchOnline={handleQuickMatchOnline}
          onOpenLocker={() => setLockerOpen(true)}
          onOpenMissions={() => setMissionsOpen(true)}
          onOpenCup={() => setCupModalOpen(true)}
          onOpenOnline={handleOpenOnline}
          onToggleMute={() => engineRef.current?.toggleMute()}
        />
      )}

      {/* In-Game HUD */}
      {hud.phase !== 'menu' && (
        <MatchHUD
          hud={hud}
          touchEnabled={touchEnabled}
          onToggleTouch={() => setTouchEnabled((v) => !v)}
          onTouchMove={(f, r) => engineRef.current?.setTouchMove(f, r)}
          onTouchAimDelta={(dx, dy) => engineRef.current?.addTouchAim(dx, dy)}
          onTouchShootChange={(pressed) => engineRef.current?.setTouchShoot(pressed)}
          onTouchChip={() => engineRef.current?.triggerTouchChip()}
          onTouchPass={() => engineRef.current?.triggerTouchPass()}
          onTouchJump={() => engineRef.current?.triggerTouchJump()}
          onPenaltyDive={(dir: PenaltyDiveDir) => engineRef.current?.choosePenaltyDive(dir)}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onTogglePause={() => {
            engineRef.current?.togglePause();
          }}
          onToggleMute={() => engineRef.current?.toggleMute()}
          onReturnMenu={handleReturnMenu}
          onRestartMatch={handleRestartMatch}
          onOpenLocker={() => setLockerOpen(true)}
          onSelectDrill={(drill: TrainingDrill) => engineRef.current?.setTrainingDrill(drill)}
          onResetBall={() => engineRef.current?.resetTrainingBall()}
          onSkipReplay={() => engineRef.current?.skipReplay()}
          onCycleReplayAngle={() => engineRef.current?.cycleReplayAngle()}
          onContinueCup={handleContinueCup}
        />
      )}

      {/* 3D Locker Room Customization Studio & Shop */}
      {lockerOpen && (
        <LockerRoomModal
          customization={customization}
          coins={stats.coins}
          unlockedItems={stats.unlockedItems}
          onChange={handleCustomizationChange}
          onBuyItem={handleBuyItem}
          onClose={() => setLockerOpen(false)}
        />
      )}

      {/* Missions Modal */}
      {missionsOpen && (
        <MissionsModal
          stats={stats}
          onClaimMission={handleClaimMission}
          onClose={() => setMissionsOpen(false)}
        />
      )}

      {/* Tournament Cup Modal */}
      {cupModalOpen && (
        <CupModal
          cup={cup}
          cupsWon={stats.cupsWon}
          onStartRound={handleStartCupRound}
          onResetCup={handleResetCup}
          onClose={() => setCupModalOpen(false)}
        />
      )}

      {/* Online Multiplayer Lobby Modal */}
      {onlineModalOpen && (
        <OnlineLobbyModal
          connected={onlineConnected}
          selfId={onlineSelfId}
          playerName={customization.name}
          rooms={onlineRooms}
          currentRoom={currentRoom}
          errorMsg={onlineError}
          searching={searching}
          searchingCount={searchingCount}
          onChangePlayerName={handlePlayerNameChange}
          onRefreshRooms={() => sendWs({ type: 'list_rooms' })}
          onQuickMatch={handleQuickMatchOnline}
          onCancelSearch={handleCancelSearch}
          onCreateRoom={(name, arena, teamSize, fillBots) =>
            sendWs({
              type: 'create_room',
              name,
              arena,
              teamSize,
              fillBots,
              role: 'outfield',
              custom: customization,
            })
          }
          onJoinRoom={(code) =>
            sendWs({
              type: 'join_room',
              code,
              role: 'outfield',
              custom: customization,
            })
          }
          onLeaveRoom={() => {
            sendWs({ type: 'leave_room' });
            setCurrentRoom(null);
          }}
          onSwitchTeam={() => sendWs({ type: 'switch_team' })}
          onToggleReady={() => sendWs({ type: 'toggle_ready' })}
          onStartOnlineMatch={() => {
            engineRef.current?.requestCameraLock(touchEnabled);
            sendWs({ type: 'start_match' });
          }}
          onClose={() => {
            if (searching) handleCancelSearch();
            setOnlineModalOpen(false);
          }}
        />
      )}
    </div>
  );
}
