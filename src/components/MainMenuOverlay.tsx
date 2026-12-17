import React from 'react';
import {
  ARENA_SPECS,
  ArenaId,
  Difficulty,
  MatchSettings,
  MISSIONS_CATALOG,
  PlayerCustomization,
  PlayerStats,
} from '../types/game';
import { Coins, Crosshair, Glasses, Globe, Pencil, Play, Shield, Target, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';

interface MainMenuOverlayProps {
  settings: MatchSettings;
  customization: PlayerCustomization;
  stats: PlayerStats;
  soundMuted: boolean;
  onSelectArena: (arena: ArenaId) => void;
  onChangeSettings: (next: MatchSettings) => void;
  onChangePlayerName: (name: string) => void;
  onStartMatch: () => void;
  onStartPenalties: () => void;
  onQuickMatchOnline: () => void;
  onOpenLocker: () => void;
  onOpenMissions: () => void;
  onOpenCup: () => void;
  onOpenOnline: () => void;
  onToggleMute: () => void;
}

const ARENA_ORDER: ArenaId[] = ['training', 'futsal', 'street', 'stadium'];

export const MainMenuOverlay: React.FC<MainMenuOverlayProps> = ({
  settings,
  customization,
  stats,
  soundMuted,
  onSelectArena,
  onChangeSettings,
  onChangePlayerName,
  onStartMatch,
  onStartPenalties,
  onQuickMatchOnline,
  onOpenLocker,
  onOpenMissions,
  onOpenCup,
  onOpenOnline,
  onToggleMute,
}) => {
  const activeArena = ARENA_SPECS[settings.arena];
  const isTraining = settings.arena === 'training';
  const claimableMissions = MISSIONS_CATALOG.filter(
    (m) => !stats.claimedMissions.includes(m.id) && m.getProgress(stats) >= m.target,
  ).length;

  return (
    <div className="pointer-events-auto fixed inset-0 z-20 overflow-y-auto overscroll-contain touch-pan-y bg-gradient-to-t from-[#090d14]/94 via-[#090d14]/50 to-[#090d14]/84">
      <div className="mx-auto flex min-h-full w-full max-w-7xl 2xl:max-w-[1440px] flex-col justify-between gap-6 px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-6 lg:px-8 lg:py-8 2xl:px-10 2xl:py-10">
        {/* Top Bar */}
        <header className="flex w-full flex-col gap-3 border-b border-white/10 pb-4 md:flex-row md:items-center md:justify-between md:gap-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              Pro Cap Soccer
            </span>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-lg border border-white/12 bg-[#0e1522] px-2.5 py-1.5 text-xs text-slate-300">
                <Pencil className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                <label htmlFor="menu-player-name" className="sr-only">
                  Nome do Jogador
                </label>
                <input
                  id="menu-player-name"
                  type="text"
                  maxLength={14}
                  value={customization.name}
                  onChange={(e) => onChangePlayerName(e.target.value.toUpperCase())}
                  placeholder="SEU NOME"
                  className="w-24 sm:w-28 lg:w-32 bg-transparent font-semibold text-white outline-none placeholder:text-slate-500"
                />
                <span aria-hidden="true" className="text-slate-500">·</span>
                <span className="font-mono-num text-sky-400">#{customization.number}</span>
              </div>

              <button
                type="button"
                onClick={onToggleMute}
                aria-label={soundMuted ? 'Ativar áudio' : 'Silenciar áudio'}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-white/15 bg-[#101724] p-2 text-slate-200 transition-colors hover:bg-[#1a2436] md:hidden"
              >
                {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 md:flex md:items-center md:gap-2.5 shrink-0">
            <div className="col-span-2 sm:col-span-4 md:col-span-1 flex items-center justify-between md:justify-start gap-2 rounded-lg border border-amber-400/35 bg-[#1a170e] px-3 py-2 md:py-1.5 text-xs font-bold text-amber-400 whitespace-nowrap shrink-0">
              <div className="flex items-center gap-1.5">
                <Coins className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="font-mono-num text-sm">{stats.coins}</span>
                <span className="text-[11px] font-medium text-amber-200/80">Moedas</span>
              </div>
              <button
                type="button"
                onClick={onOpenMissions}
                className="relative flex items-center gap-1 rounded bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-300 hover:bg-amber-400/30 md:hidden"
              >
                <Target className="h-3 w-3" />
                Missões
                {claimableMissions > 0 && (
                  <span className="ml-0.5 h-2 w-2 rounded-full bg-emerald-400" />
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={soundMuted ? 'Ativar áudio' : 'Silenciar áudio'}
              className="hidden md:flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-[#101724] p-2 text-slate-200 transition-colors hover:bg-[#1a2436]"
            >
              {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onOpenMissions}
              className="hidden md:flex relative min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-emerald-400/35 bg-[#0f1f1c] px-3.5 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-[#152e29] whitespace-nowrap shrink-0"
            >
              <Target className="h-4 w-4 text-emerald-400 shrink-0" />
              Missões
              {claimableMissions > 0 && (
                <span className="font-mono-num ml-0.5 rounded bg-emerald-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                  {claimableMissions}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onOpenCup}
              className="flex min-h-[42px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#1a1812] px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-[#272316] whitespace-nowrap shrink-0"
            >
              <Trophy className="h-4 w-4 text-amber-400 shrink-0" />
              <span className="sm:hidden">Copa</span>
              <span className="hidden sm:inline">Copa Mundial</span>
            </button>
            <button
              type="button"
              onClick={onOpenOnline}
              className="flex min-h-[42px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-sky-400/35 bg-[#0f1f33] px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-sky-300 transition-colors hover:bg-[#152d4a] whitespace-nowrap shrink-0"
            >
              <Globe className="h-4 w-4 text-sky-400 shrink-0" />
              Online
            </button>
            <button
              type="button"
              onClick={onOpenLocker}
              className="col-span-2 sm:col-span-2 md:col-span-1 flex min-h-[42px] md:min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/20 bg-[#101724] px-2.5 sm:px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1a2436] whitespace-nowrap shrink-0"
            >
              <Glasses className="h-4 w-4 text-sky-400 shrink-0" />
              <span className="sm:hidden">Vestiário & Loja</span>
              <span className="hidden sm:inline">Vestiário 3D</span>
            </button>
          </div>
        </header>

        {/* Main Content Split */}
        <main className="my-auto grid w-full grid-cols-1 gap-6 py-2 lg:grid-cols-12 lg:items-end lg:gap-8 lg:py-4">
          {/* Left: Hero & Arena Picker */}
          <section className="space-y-4 sm:space-y-5 lg:col-span-7">
            <div className="space-y-1.5 sm:space-y-2">
              <div className="text-xs font-semibold tracking-wide text-sky-400">
                {activeArena.subtitle}
              </div>
              <h1 className="font-display text-3xl font-extrabold leading-none tracking-tight text-white sm:text-5xl 2xl:text-6xl text-balance">
                {activeArena.name}
              </h1>
              <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-slate-300">
                {activeArena.description}
              </p>
            </div>

            {/* 4 Arenas Grid */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {ARENA_ORDER.map((id) => {
                const spec = ARENA_SPECS[id];
                const selected = settings.arena === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onSelectArena(id)}
                    className={`flex min-h-[64px] flex-col items-start justify-center rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? 'border-sky-400 bg-[#122238] text-white'
                        : 'border-white/12 bg-[#0e1522]/90 text-slate-300 hover:border-white/30 hover:bg-[#141d2e]'
                    }`}
                  >
                    <span className="font-display text-base font-bold tracking-tight">
                      {spec.name.replace(' Pro', '').replace('Quadra ', '')}
                    </span>
                    <span className="mt-0.5 text-[11px] text-slate-400">
                      {id === 'training'
                        ? 'Alvos & Passes'
                        : id === 'futsal'
                          ? 'Azul · 3v3'
                          : id === 'street'
                            ? 'Cage · 2v2'
                            : 'Campo · 4v4'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Career Stats Strip */}
            <div className="grid grid-cols-3 gap-3 border-t border-white/10 pt-3.5 sm:grid-cols-5">
              <div>
                <div className="text-[11px] text-slate-400">Gols</div>
                <div className="font-mono-num text-lg sm:text-xl font-bold text-white">{stats.goals}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Vitórias</div>
                <div className="font-mono-num text-lg sm:text-xl font-bold text-white">
                  {stats.matchesWon}
                  <span className="text-xs font-normal text-slate-400">/{stats.matchesPlayed}</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Chute Máx</div>
                <div className="font-mono-num text-lg sm:text-xl font-bold text-sky-400">
                  {stats.topShotKmh} <span className="text-xs font-normal">km/h</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Copas</div>
                <div className="font-mono-num text-lg sm:text-xl font-bold text-amber-400">
                  {stats.cupsWon}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Alvos</div>
                <div className="font-mono-num text-lg sm:text-xl font-bold text-emerald-400">
                  {stats.targetsHit}
                </div>
              </div>
            </div>
          </section>

          {/* Right: Match Setup & Start CTA */}
          <aside className="rounded-xl border border-white/12 bg-[#0e1522]/94 p-4 sm:p-5 shadow-xl lg:col-span-5">
            <div className="mb-3.5 sm:mb-4 flex items-center justify-between border-b border-white/10 pb-3">
              <h2 className="font-display text-xl font-bold text-white">Configurar Partida</h2>
              <span className="text-xs text-slate-400">Física Pura · Zero Assist</span>
            </div>

            {!isTraining ? (
              <div className="space-y-3.5 sm:space-y-4">
                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-300">Formato da Equipe</div>
                  <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#090d14] p-1">
                    {([1, 2, 3, 4] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onChangeSettings({ ...settings, teamSize: sz })}
                        className={`min-h-[38px] sm:min-h-[32px] rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          settings.teamSize === sz
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {sz}v{sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-300">Duração</div>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#090d14] p-1">
                    {[
                      { sec: 120, label: '2:00' },
                      { sec: 180, label: '3:00' },
                      { sec: 300, label: '5:00' },
                    ].map((d) => (
                      <button
                        key={d.sec}
                        type="button"
                        onClick={() => onChangeSettings({ ...settings, durationSec: d.sec })}
                        className={`font-mono-num min-h-[38px] sm:min-h-[32px] rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          settings.durationSec === d.sec
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 text-xs font-medium text-slate-300">Nível da IA</div>
                  <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#090d14] p-1">
                    {(
                      [
                        { id: 'amateur', label: 'Fácil' },
                        { id: 'pro', label: 'Médio' },
                        { id: 'legend', label: 'Difícil' },
                      ] as { id: Difficulty; label: string }[]
                    ).map((df) => (
                      <button
                        key={df.id}
                        type="button"
                        onClick={() => onChangeSettings({ ...settings, difficulty: df.id })}
                        className={`min-h-[38px] sm:min-h-[32px] rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                          settings.difficulty === df.id
                            ? 'bg-sky-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {df.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-lg border border-white/10 bg-[#090d14]/80 p-3.5 text-xs text-slate-300">
                <div className="flex items-center gap-2 font-semibold text-white">
                  <Trophy className="h-4 w-4 text-amber-400" />
                  Modo Treino Livre & Fundamentos
                </div>
                <p className="leading-relaxed text-slate-400">
                  Alterne entre Treino Livre, Alvos no Ângulo, Máquina de Passes e Cobrança de Falta
                  com Barreira diretamente no painel durante o treino.
                </p>
              </div>
            )}

            <div className="mt-4 sm:mt-5 flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onStartMatch}
                className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap"
              >
                <Play className="h-4 w-4 fill-current" />
                {isTraining ? 'Iniciar Treino' : 'Jogar Partida'}
              </button>
              <button
                type="button"
                onClick={onOpenLocker}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#152033] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1e2c44] whitespace-nowrap"
              >
                <Shield className="h-4 w-4 text-amber-400" />
                Personalizar
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={onStartPenalties}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-amber-400/40 bg-[#1d1910] px-4 py-2.5 text-sm font-bold text-amber-300 transition-colors hover:bg-[#2a2315] whitespace-nowrap"
              >
                <Crosshair className="h-4 w-4 text-amber-400" />
                Disputa de Pênaltis
              </button>
              <button
                type="button"
                onClick={onQuickMatchOnline}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-sky-400/35 bg-[#0f2338] px-4 py-2.5 text-sm font-bold text-sky-300 transition-colors hover:bg-[#163352] whitespace-nowrap"
              >
                <Zap className="h-4 w-4 text-sky-400" />
                Partida Online
              </button>
            </div>
          </aside>
        </main>

        {/* Bottom control strip for desktop/TV */}
        <footer className="hidden md:flex w-full flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-3 text-xs text-slate-400">
          <div>
            Controles: <span className="text-slate-200">WASD</span> Mover ·{' '}
            <span className="text-slate-200">Mouse</span> Câmera Trás Pro ·{' '}
            <span className="text-slate-200">Clique Esq.</span> Chute/Efeito ·{' '}
            <span className="text-slate-200">Q</span> Cavadinha ·{' '}
            <span className="text-slate-200">E / Dir.</span> Passe ·{' '}
            <span className="text-slate-200">Espaço</span> Pular
          </div>
          <div>
            <span className="text-slate-200">Tab</span> Ball Cam ·{' '}
            <span className="text-slate-200">C</span> Trocar Câmera
          </div>
        </footer>
      </div>
    </div>
  );
};
