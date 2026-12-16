import React, { useState } from 'react';
import {
  ARENA_SPECS,
  ArenaId,
  OnlineRoomState,
  OnlineRoomSummary,
} from '../types/game';
import {
  ArrowLeftRight,
  Copy,
  Globe,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Search,
  Users,
  X,
} from 'lucide-react';

interface OnlineLobbyModalProps {
  connected: boolean;
  selfId: string;
  rooms: OnlineRoomSummary[];
  currentRoom: OnlineRoomState | null;
  errorMsg: string | null;
  searching: boolean;
  searchingCount: number;
  onRefreshRooms: () => void;
  onQuickMatch: () => void;
  onCancelSearch: () => void;
  onCreateRoom: (name: string, arena: ArenaId, teamSize: 1 | 2 | 3 | 4, fillBots: boolean) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onSwitchTeam: () => void;
  onToggleReady: () => void;
  onStartOnlineMatch: () => void;
  onClose: () => void;
}

export const OnlineLobbyModal: React.FC<OnlineLobbyModalProps> = ({
  connected,
  selfId,
  rooms,
  currentRoom,
  errorMsg,
  searching,
  searchingCount,
  onRefreshRooms,
  onQuickMatch,
  onCancelSearch,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSwitchTeam,
  onToggleReady,
  onStartOnlineMatch,
  onClose,
}) => {
  const [roomName, setRoomName] = useState('Arena dos Craques');
  const [arena, setArena] = useState<ArenaId>('futsal');
  const [teamSize, setTeamSize] = useState<1 | 2 | 3 | 4>(2);
  const [fillBots, setFillBots] = useState(true);
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);

  const handleCopyCode = () => {
    if (!currentRoom) return;
    navigator.clipboard?.writeText(currentRoom.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/92 p-4">
      <div className="flex max-h-[720px] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-white/12 bg-[#101724] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Globe className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="font-display text-2xl font-bold text-white">Multiplayer Online</h2>
              <p className="text-xs text-slate-400">
                {connected ? 'Conectado ao servidor WebSocket' : 'Conectando ao servidor...'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Multiplayer"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="border-b border-red-500/30 bg-red-500/15 px-6 py-2.5 text-xs font-medium text-red-200">
            {errorMsg}
          </div>
        )}

        {!currentRoom ? (
          <div className="grid flex-1 grid-cols-1 gap-6 overflow-y-auto p-6 md:grid-cols-12">
            {/* Left: Create Room */}
            <div className="space-y-4 rounded-xl border border-white/10 bg-[#0b101b] p-5 md:col-span-5">
              <h3 className="font-display text-xl font-bold text-white">Criar Nova Sala</h3>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Nome da Sala</label>
                <input
                  type="text"
                  maxLength={24}
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#101724] px-3 py-2 text-sm text-white outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Arena</label>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#101724] p-1">
                  {(['futsal', 'street', 'stadium'] as ArenaId[]).map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => setArena(a)}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                        arena === a ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {a === 'futsal' ? 'Futsal' : a === 'street' ? 'Street' : 'Estádio'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">Formato</label>
                <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#101724] p-1">
                  {([1, 2, 3, 4] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setTeamSize(sz)}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                        teamSize === sz ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {sz}v{sz}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-[#101724] px-3 py-2.5 text-xs text-slate-200">
                <span>Preencher vagas vazias com IA</span>
                <input
                  type="checkbox"
                  checked={fillBots}
                  onChange={(e) => setFillBots(e.target.checked)}
                  className="h-4 w-4 accent-sky-500"
                />
              </label>

              <button
                type="button"
                disabled={!connected}
                onClick={() => onCreateRoom(roomName, arena, teamSize, fillBots)}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Criar Sala Online
              </button>
            </div>

            {/* Right: Matchmaking Search, Join by Code & Public Rooms */}
            <div className="flex flex-col space-y-4 md:col-span-7">
              {searching ? (
                <div className="flex w-full items-center justify-between gap-4 rounded-xl border border-amber-400/45 bg-[#1b1a10] px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <Loader2 className="h-5 w-5 animate-spin text-amber-400 shrink-0" />
                    <div>
                      <div className="font-display text-lg font-bold text-white">
                        Buscando outro jogador online...
                      </div>
                      <div className="text-xs text-slate-300">
                        A partida iniciará automaticamente assim que outra pessoa também buscar.
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onCancelSearch}
                    className="rounded-lg border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={!connected}
                  onClick={onQuickMatch}
                  className="flex w-full items-center justify-between rounded-xl border border-sky-400/40 bg-[#0f2338] px-4 py-3 text-left transition-colors hover:bg-[#163352] disabled:opacity-50"
                >
                  <div>
                    <div className="font-display text-lg font-bold text-white">
                      Buscar Partida Online
                    </div>
                    <div className="text-xs text-slate-300">
                      {searchingCount > 0
                        ? `${searchingCount} jogador procurando agora — clique para parear!`
                        : 'Procura automaticamente quando outra pessoa estiver buscando'}
                    </div>
                  </div>
                  <span className="flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 whitespace-nowrap shrink-0">
                    <Search className="h-3.5 w-3.5" />
                    Buscar Sala
                  </span>
                </button>
              )}

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={4}
                  placeholder="Código da sala (ex: A7K2)"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  className="font-mono-num flex-1 rounded-lg border border-white/15 bg-[#0b101b] px-3.5 py-2 text-sm font-bold tracking-widest text-white uppercase outline-none focus:border-sky-500"
                />
                <button
                  type="button"
                  disabled={!connected || joinCode.trim().length < 2}
                  onClick={() => onJoinRoom(joinCode)}
                  className="rounded-lg bg-white/15 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/25 disabled:opacity-40 whitespace-nowrap"
                >
                  Entrar por Código
                </button>
              </div>

              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold text-white">Salas Disponíveis</h3>
                <button
                  type="button"
                  onClick={onRefreshRooms}
                  className="flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Atualizar
                </button>
              </div>

              <div className="flex-1 space-y-2 overflow-y-auto pr-1">
                {rooms.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-[#0b101b] p-6 text-center text-xs text-slate-400">
                    Nenhuma sala aberta no momento. Crie uma sala e compartilhe o código com seus
                    amigos!
                  </div>
                ) : (
                  rooms.map((r) => (
                    <div
                      key={r.code}
                      className="flex items-center justify-between rounded-lg border border-white/10 bg-[#0b101b] px-4 py-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-display text-base font-bold text-white">
                            {r.name}
                          </span>
                          <span className="font-mono-num text-xs text-sky-400">#{r.code}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {ARENA_SPECS[r.arena].name} · {r.teamSize}v{r.teamSize} ·{' '}
                          <span className="font-mono-num">
                            {r.playerCount}/{r.maxPlayers}
                          </span>{' '}
                          jogadores · {r.status === 'playing' ? 'Em andamento' : 'No Lobby'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onJoinRoom(r.code)}
                        className="rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400 whitespace-nowrap"
                      >
                        Entrar
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Inside Room Lobby */
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0b101b] p-4">
              <div>
                <div className="text-xs text-slate-400">{ARENA_SPECS[currentRoom.arena].name}</div>
                <div className="flex items-center gap-3">
                  <h3 className="font-display text-2xl font-bold text-white">{currentRoom.name}</h3>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="flex items-center gap-1.5 rounded-md border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-xs font-bold text-sky-300"
                  >
                    <span className="font-mono-num tracking-widest">{currentRoom.code}</span>
                    <Copy className="h-3 w-3" />
                    {copied ? 'Copiado!' : 'Copiar'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSwitchTeam}
                  className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#152033] px-3 py-2 text-xs font-semibold text-white hover:bg-[#1e2c44]"
                >
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                  Trocar Time
                </button>
                <button
                  type="button"
                  onClick={onLeaveRoom}
                  className="rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
                >
                  Sair da Sala
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {(['home', 'away'] as const).map((teamKey) => {
                const teamPlayers = currentRoom.players.filter((p) => p.team === teamKey);
                const isBlue = teamKey === 'home';
                return (
                  <div
                    key={teamKey}
                    className="rounded-xl border border-white/10 bg-[#0b101b] p-4"
                  >
                    <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2">
                      <span
                        className={`font-display text-lg font-bold ${
                          isBlue ? 'text-sky-400' : 'text-red-400'
                        }`}
                      >
                        {isBlue ? 'Time Azul' : 'Time Vermelho'}
                      </span>
                      <span className="font-mono-num flex items-center gap-1 text-xs text-slate-400">
                        <Users className="h-3.5 w-3.5" />
                        {teamPlayers.length}/{currentRoom.teamSize}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {teamPlayers.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-lg bg-[#101724] px-3 py-2 text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono-num font-bold text-slate-300">
                              #{p.custom.number}
                            </span>
                            <span className="font-semibold text-white">{p.custom.name}</span>
                            {p.id === selfId && (
                              <span className="text-[11px] text-sky-400">(Você)</span>
                            )}
                            {p.isHost && (
                              <span className="text-[11px] text-amber-400">· Líder</span>
                            )}
                          </div>
                          <span
                            className={`font-semibold ${
                              p.ready ? 'text-emerald-400' : 'text-slate-500'
                            }`}
                          >
                            {p.ready ? 'Pronto' : 'Aguardando'}
                          </span>
                        </div>
                      ))}
                      {teamPlayers.length === 0 && (
                        <div className="py-4 text-center text-xs text-slate-500">
                          {currentRoom.fillBots
                            ? 'Vagas serão preenchidas por IA'
                            : 'Nenhum jogador neste time'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={onToggleReady}
                className="rounded-lg border border-white/15 bg-[#152033] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1e2c44]"
              >
                Alternar Pronto
              </button>

              {currentRoom.hostId === selfId ? (
                <button
                  type="button"
                  onClick={onStartOnlineMatch}
                  className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-sky-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Iniciar Partida Online
                </button>
              ) : (
                <div className="flex flex-1 items-center justify-center rounded-lg border border-white/10 bg-[#0b101b] px-4 py-3 text-xs text-slate-300">
                  Aguardando o líder iniciar a partida...
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
