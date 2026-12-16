import React from 'react';
import { ARENA_SPECS, CUP_ROUNDS, CupProgress } from '../types/game';
import { Award, CheckCircle2, Play, RotateCcw, Trophy, X } from 'lucide-react';

interface CupModalProps {
  cup: CupProgress;
  cupsWon: number;
  onStartRound: () => void;
  onResetCup: () => void;
  onClose: () => void;
}

export const CupModal: React.FC<CupModalProps> = ({
  cup,
  cupsWon,
  onStartRound,
  onResetCup,
  onClose,
}) => {
  const isChampion = cup.roundIndex >= CUP_ROUNDS.length;
  const currentRound = !isChampion ? CUP_ROUNDS[cup.roundIndex] : null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/90 p-2 sm:p-4">
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/12 bg-[#101724] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <Trophy className="h-5 w-5 text-amber-400 shrink-0" />
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">Copa Mundial de Tampinhas</h2>
              <p className="text-xs text-slate-400">
                3 fases eliminatórias · Taças conquistadas:{' '}
                <strong className="font-mono-num text-amber-400">{cupsWon}</strong>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Copa"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-6">
          {/* Bracket Progression */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {CUP_ROUNDS.map((round, idx) => {
              const cleared = cup.roundIndex > idx;
              const current = cup.roundIndex === idx && !cup.eliminated;
              const arenaName = ARENA_SPECS[round.arena].name;
              return (
                <div
                  key={round.stageName}
                  className={`rounded-lg border p-3.5 transition-colors ${
                    cleared
                      ? 'border-emerald-500/40 bg-emerald-500/10'
                      : current
                        ? 'border-sky-400 bg-sky-500/15'
                        : 'border-white/10 bg-[#0b101b]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-400">
                    <span>{round.stageName}</span>
                    {cleared && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  </div>
                  <div className="font-display mt-1 text-lg font-bold text-white">
                    vs {round.clubName}
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    {arenaName} · {round.teamSize}v{round.teamSize}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Nível:{' '}
                    {round.difficulty === 'amateur'
                      ? 'Fácil'
                      : round.difficulty === 'pro'
                        ? 'Médio'
                        : 'Difícil'}
                  </div>
                </div>
              );
            })}
          </div>

          {isChampion && (
            <div className="flex flex-col items-center rounded-xl border border-amber-400/40 bg-amber-500/10 p-6 text-center">
              <Award className="h-12 w-12 text-amber-400" />
              <h3 className="font-display mt-2 text-3xl font-extrabold text-white">
                Campeão Mundial!
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                Você venceu todas as fases e levantou o troféu da Copa Mundial de Tampinhas.
              </p>
            </div>
          )}

          {cup.eliminated && !isChampion && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 p-4 text-center">
              <div className="font-display text-2xl font-bold text-white">Eliminado na Copa</div>
              <p className="mt-1 text-xs text-slate-300">
                Reinicie a chave para tentar conquistar a taça novamente.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-2.5 sm:flex-row">
            {currentRound && !cup.eliminated && (
              <button
                type="button"
                onClick={onStartRound}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400"
              >
                <Play className="h-4 w-4 fill-current" />
                Jogar {currentRound.stageName} ({currentRound.teamSize}v{currentRound.teamSize})
              </button>
            )}
            <button
              type="button"
              onClick={onResetCup}
              className="flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#152033] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1e2c44]"
            >
              <RotateCcw className="h-4 w-4" />
              {isChampion || cup.eliminated ? 'Nova Copa' : 'Reiniciar Chave'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
