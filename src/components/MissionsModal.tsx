import React from 'react';
import { CheckCircle2, Coins, Target, X } from 'lucide-react';
import { MISSIONS_CATALOG, PlayerStats } from '../types/game';

interface MissionsModalProps {
  stats: PlayerStats;
  onClaimMission: (missionId: string, rewardCoins: number) => void;
  onClose: () => void;
}

export const MissionsModal: React.FC<MissionsModalProps> = ({
  stats,
  onClaimMission,
  onClose,
}) => {
  const claimableCount = MISSIONS_CATALOG.filter(
    (m) => !stats.claimedMissions.includes(m.id) && m.getProgress(stats) >= m.target,
  ).length;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/92 p-3 sm:p-4">
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-white/12 bg-[#101724] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-500/15 text-amber-400 shrink-0">
              <Target className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Missões & Recompensas
              </h2>
              <p className="text-xs text-slate-400">
                Complete desafios em campo para ganhar Moedas e comprar itens no Vestiário 3D
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Missões"
            className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Balance & Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b1019] px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Coins className="h-4 w-4 text-amber-400" />
            <span>Seu Saldo:</span>
            <strong className="font-mono-num text-base font-bold text-amber-400">
              {stats.coins} Moedas
            </strong>
          </div>
          <div className="text-xs text-slate-400">
            {claimableCount > 0 ? (
              <span className="font-semibold text-emerald-400">
                {claimableCount} {claimableCount === 1 ? 'recompensa pronta' : 'recompensas prontas'} para resgatar
              </span>
            ) : (
              <span>
                Concluídas:{' '}
                <strong className="font-mono-num text-white">
                  {stats.claimedMissions.length}/{MISSIONS_CATALOG.length}
                </strong>
              </span>
            )}
          </div>
        </div>

        {/* Missions List */}
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5">
          {MISSIONS_CATALOG.map((m) => {
            const current = Math.min(m.target, m.getProgress(stats));
            const pct = Math.min(100, Math.round((current / m.target) * 100));
            const claimed = stats.claimedMissions.includes(m.id);
            const completed = current >= m.target;

            return (
              <div
                key={m.id}
                className={`flex flex-col gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                  claimed
                    ? 'border-emerald-500/25 bg-[#0c1a18]/70'
                    : completed
                      ? 'border-amber-400/50 bg-[#1a1811]'
                      : 'border-white/10 bg-[#0c121e]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-lg font-bold text-white">{m.title}</span>
                    <span className="font-mono-num text-xs font-bold text-amber-400">
                      +{m.rewardCoins} Moedas
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">{m.description}</p>
                  <div className="mt-2.5 flex items-center gap-2.5">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all ${
                          claimed
                            ? 'bg-emerald-500'
                            : completed
                              ? 'bg-amber-400'
                              : 'bg-sky-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono-num text-xs font-semibold text-slate-300 shrink-0">
                      {current}/{m.target}
                    </span>
                  </div>
                </div>

                <div className="shrink-0">
                  {claimed ? (
                    <div className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs font-bold text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" />
                      Resgatado
                    </div>
                  ) : completed ? (
                    <button
                      type="button"
                      onClick={() => onClaimMission(m.id, m.rewardCoins)}
                      className="flex min-h-[42px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
                    >
                      <Coins className="h-3.5 w-3.5" />
                      Resgatar +{m.rewardCoins}
                    </button>
                  ) : (
                    <div className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-white/10 bg-[#131b2b] px-3.5 py-2 text-xs font-semibold text-slate-400 whitespace-nowrap">
                      Em progresso
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="border-t border-white/10 bg-[#0d1420] p-3.5 sm:p-4 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] w-full rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400"
          >
            Voltar
          </button>
        </div>
      </div>
    </div>
  );
};
