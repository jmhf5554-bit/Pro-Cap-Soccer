import React from 'react';
import {
  ARENA_SPECS,
  ArenaId,
  Difficulty,
  MatchSettings,
  PlayerCustomization,
  PlayerStats,
} from '../types/game';
import { Glasses, Globe, Play, Shield, Trophy, Volume2, VolumeX, Zap } from 'lucide-react';

interface MainMenuOverlayProps {
  settings: MatchSettings;
  customization: PlayerCustomization;
  stats: PlayerStats;
  soundMuted: boolean;
  onSelectArena: (arena: ArenaId) => void;
  onChangeSettings: (next: MatchSettings) => void;
  onStartMatch: () => void;
  onQuickMatchOnline: () => void;
  onOpenLocker: () => void;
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
  onStartMatch,
  onQuickMatchOnline,
  onOpenLocker,
  onOpenCup,
  onOpenOnline,
  onToggleMute,
}) => {
  const activeArena = ARENA_SPECS[settings.arena];
  const isTraining = settings.arena === 'training';

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-t from-[#090d14]/92 via-[#090d14]/45 to-[#090d14]/82 p-5 md:p-8">
      {/* Top Bar Contract: Brand | Nav/Quick Info | Primary Action */}
      <header className="pointer-events-auto mx-auto flex w-full max-w-6xl items-center justify-between gap-8 border-b border-white/10 pb-4">
        <span className="font-display text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
          Pro Cap Soccer
        </span>

        <div className="hidden md:flex items-center gap-4 text-xs text-slate-300 whitespace-nowrap">
          <span className="font-semibold text-white">{customization.name}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-num text-sky-400">#{customization.number}</span>
          <span aria-hidden="true">·</span>
          <span>Câmera Trás Pro</span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={soundMuted ? 'Ativar áudio' : 'Silenciar áudio'}
            className="rounded-lg border border-white/15 bg-[#101724] p-2 text-slate-200 transition-colors hover:bg-[#1a2436]"
          >
            {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenCup}
            className="flex items-center gap-2 rounded-lg border border-amber-400/35 bg-[#1a1812] px-3.5 py-2 text-xs font-semibold text-amber-300 transition-colors hover:bg-[#272316] whitespace-nowrap shrink-0"
          >
            <Trophy className="h-4 w-4 text-amber-400" />
            Copa Mundial
          </button>
          <button
            type="button"
            onClick={onOpenOnline}
            className="flex items-center gap-2 rounded-lg border border-sky-400/35 bg-[#0f1f33] px-3.5 py-2 text-xs font-semibold text-sky-300 transition-colors hover:bg-[#152d4a] whitespace-nowrap shrink-0"
          >
            <Globe className="h-4 w-4 text-sky-400" />
            Online
          </button>
          <button
            type="button"
            onClick={onOpenLocker}
            className="flex items-center gap-2 rounded-lg border border-white/20 bg-[#101724] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1a2436] whitespace-nowrap shrink-0"
          >
            <Glasses className="h-4 w-4 text-sky-400" />
            Vestiário 3D
          </button>
        </div>
      </header>

      {/* Main Content Split */}
      <main className="pointer-events-auto mx-auto my-auto grid w-full max-w-6xl grid-cols-1 gap-8 py-4 lg:grid-cols-12 lg:items-end">
        {/* Left: Hero & Arena Picker */}
        <section className="space-y-5 lg:col-span-7">
          <div className="space-y-2">
            <div className="text-xs font-semibold tracking-wide text-sky-400">
              {activeArena.subtitle}
            </div>
            <h1 className="font-display text-4xl font-extrabold leading-none tracking-tight text-white sm:text-5xl text-balance">
              {activeArena.name}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-slate-300">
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
                  className={`flex flex-col items-start rounded-lg border p-3 text-left transition-colors ${
                    selected
                      ? 'border-sky-400 bg-[#122238] text-white'
                      : 'border-white/12 bg-[#0e1522]/90 text-slate-300 hover:border-white/30 hover:bg-[#141d2e]'
                  }`}
                >
                  <span className="font-display text-base font-bold tracking-tight">
                    {spec.name.replace(' Pro', '').replace('Quadra ', '')}
                  </span>
                  <span className="mt-1 text-[11px] text-slate-400">
                    {id === 'training'
                      ? 'Alvos & Passes'
                      : id === 'futsal'
                        ? 'Madeira · 3v3'
                        : id === 'street'
                          ? 'Cage · 2v2'
                          : 'Campo · 4v4'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Career Stats Strip */}
          <div className="grid grid-cols-5 gap-3 border-t border-white/10 pt-4">
            <div>
              <div className="text-[11px] text-slate-400">Gols</div>
              <div className="font-mono-num text-xl font-bold text-white">{stats.goals}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Vitórias</div>
              <div className="font-mono-num text-xl font-bold text-white">
                {stats.matchesWon}
                <span className="text-xs font-normal text-slate-400">/{stats.matchesPlayed}</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Chute Máx</div>
              <div className="font-mono-num text-xl font-bold text-sky-400">
                {stats.topShotKmh} <span className="text-xs font-normal">km/h</span>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Copas</div>
              <div className="font-mono-num text-xl font-bold text-amber-400">
                {stats.cupsWon}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Alvos</div>
              <div className="font-mono-num text-xl font-bold text-emerald-400">
                {stats.targetsHit}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Match Setup & Start CTA */}
        <aside className="rounded-xl border border-white/12 bg-[#0e1522]/94 p-5 shadow-xl lg:col-span-5">
          <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="font-display text-xl font-bold text-white">Configurar Partida</h2>
            <span className="text-xs text-slate-400">Física Pura · Zero Assist</span>
          </div>

          {!isTraining ? (
            <div className="space-y-4">
              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-300">Formato da Equipe</div>
                <div className="grid grid-cols-4 gap-1.5 rounded-lg bg-[#090d14] p-1">
                  {([1, 2, 3, 4] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => onChangeSettings({ ...settings, teamSize: sz })}
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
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
                      className={`font-mono-num rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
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
                      className={`rounded-md py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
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

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={onStartMatch}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap"
            >
              <Play className="h-4 w-4 fill-current" />
              {isTraining ? 'Iniciar Treino' : 'Jogar Partida'}
            </button>
            <button
              type="button"
              onClick={onOpenLocker}
              className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#152033] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1e2c44] whitespace-nowrap"
            >
              <Shield className="h-4 w-4 text-amber-400" />
              Personalizar
            </button>
          </div>

          <button
            type="button"
            onClick={onQuickMatchOnline}
            className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-lg border border-sky-400/35 bg-[#0f2338] px-4 py-2.5 text-sm font-bold text-sky-300 transition-colors hover:bg-[#163352] whitespace-nowrap"
          >
            <Zap className="h-4 w-4 text-sky-400" />
            Buscar Partida Online
          </button>
        </aside>
      </main>

      {/* Subtle bottom control strip */}
      <footer className="pointer-events-auto mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-3 text-xs text-slate-400">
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
  );
};
