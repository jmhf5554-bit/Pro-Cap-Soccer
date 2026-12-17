import React, { useState } from 'react';
import {
  ARENA_SPECS,
  CameraMode,
  GOAL_CELEBRATION_LABELS,
  HudState,
  PenaltyDiveDir,
  TrainingDrill,
} from '../types/game';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronDown,
  ChevronUp,
  Glasses,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MobileTouchControls } from './MobileTouchControls';

interface MatchHUDProps {
  hud: HudState;
  touchEnabled: boolean;
  onToggleTouch: () => void;
  onTouchMove: (moveF: number, moveR: number) => void;
  onTouchAimDelta: (dx: number, dy: number) => void;
  onTouchShootChange: (pressed: boolean) => void;
  onTouchChip: () => void;
  onTouchPass: () => void;
  onTouchJump: () => void;
  onPenaltyDive: (dir: PenaltyDiveDir) => void;
  onCycleCamera: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onReturnMenu: () => void;
  onRestartMatch: () => void;
  onOpenLocker: () => void;
  onSelectDrill: (drill: TrainingDrill) => void;
  onResetBall: () => void;
  onSkipReplay: () => void;
  onCycleReplayAngle: () => void;
  onContinueCup?: () => void;
}

const CAMERA_LABELS: Record<CameraMode, string> = {
  pro: 'Trás Pro',
  'pro-ballcam': 'Trás Pro · Ball Cam',
  broadcast: 'TV Broadcast',
  overhead: 'Tática',
};

const CAMERA_SHORT_LABELS: Record<CameraMode, string> = {
  pro: 'Pro',
  'pro-ballcam': 'Ball Cam',
  broadcast: 'TV',
  overhead: 'Tática',
};

const DRILL_OPTIONS: { id: TrainingDrill; label: string }[] = [
  { id: 'free', label: 'Livre' },
  { id: 'targets', label: 'Alvos 3D' },
  { id: 'pass-machine', label: 'Máquina Passes' },
  { id: 'free-kick', label: 'Falta Barreira' },
];

export const MatchHUD: React.FC<MatchHUDProps> = ({
  hud,
  touchEnabled,
  onToggleTouch,
  onTouchMove,
  onTouchAimDelta,
  onTouchShootChange,
  onTouchChip,
  onTouchPass,
  onTouchJump,
  onPenaltyDive,
  onCycleCamera,
  onTogglePause,
  onToggleMute,
  onReturnMenu,
  onRestartMatch,
  onOpenLocker,
  onSelectDrill,
  onResetBall,
  onSkipReplay,
  onCycleReplayAngle,
  onContinueCup,
}) => {
  const [controlsCollapsed, setControlsCollapsed] = useState(false);

  const arenaSpec = ARENA_SPECS[hud.arena];
  const isTraining = hud.arena === 'training';
  const mins = Math.floor(hud.timeRemaining / 60);
  const secs = Math.floor(hud.timeRemaining % 60);
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const ps = hud.penaltyState;
  const penHomeGoals = ps ? ps.homeResults.filter((r) => r === 'goal').length : 0;
  const penAwayGoals = ps ? ps.awayResults.filter((r) => r === 'goal').length : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4 2xl:p-6">
      {/* Top Row */}
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Shot Telemetry & Aim Hint */}
        <div className="pointer-events-auto order-2 sm:order-1 flex flex-col gap-1.5">
          <div className="hidden sm:block rounded-lg border border-white/10 bg-[#090d14]/88 px-3.5 py-2 text-xs text-slate-300">
            <div className="flex items-center gap-3">
              <span>
                Último Chute:{' '}
                <strong className="font-mono-num text-white">{hud.lastShotKmh} km/h</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Curva: <strong className="font-mono-num text-sky-400">{hud.lastSpinRpm} RPM</strong>
              </span>
            </div>
            {!touchEnabled &&
              !hud.pointerLocked &&
              !hud.isPenaltyShootout &&
              (hud.cameraMode === 'pro' || hud.cameraMode === 'pro-ballcam') &&
              hud.phase === 'playing' &&
              !hud.paused && (
                <div className="mt-1 text-[11px] text-sky-300">
                  Mova o mouse para girar a câmera · Clique na quadra para travar cursor
                </div>
              )}
          </div>
        </div>

        {/* Top-Center: Scoreboard */}
        <div className="order-1 sm:order-2 flex flex-col items-center gap-1.5 rounded-lg border border-white/12 bg-[#090d14]/92 px-2.5 py-1.5 sm:px-5 sm:py-2 2xl:px-6 2xl:py-2.5 shadow-lg">
          {hud.isPenaltyShootout && ps ? (
            <>
              <div className="flex items-center gap-3 sm:gap-5">
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="h-2.5 w-1.5 rounded-sm bg-sky-400" />
                  <span className="font-display text-sm sm:text-base font-bold text-white">AZUL</span>
                  <span className="font-mono-num text-xl sm:text-2xl font-bold text-sky-400">
                    {penHomeGoals}
                  </span>
                </div>
                <div className="flex flex-col items-center px-1">
                  <span className="font-display text-xs sm:text-sm font-bold tracking-wide text-amber-400">
                    PÊNALTIS · R{ps.round}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="font-mono-num text-xl sm:text-2xl font-bold text-red-400">
                    {penAwayGoals}
                  </span>
                  <span className="font-display text-sm sm:text-base font-bold text-white">VERM</span>
                  <span className="h-2.5 w-1.5 rounded-sm bg-red-500" />
                </div>
              </div>
              <div className="flex items-center gap-4 text-[10px]">
                <div className="flex items-center gap-1">
                  {ps.homeResults.map((res, i) => (
                    <span
                      key={`h_${i}`}
                      className={`h-2.5 w-2.5 rounded-full border ${
                        res === 'goal'
                          ? 'border-emerald-300 bg-emerald-400'
                          : res === 'miss'
                            ? 'border-red-400 bg-red-500/80'
                            : 'border-white/30 bg-white/10'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-slate-500">|</span>
                <div className="flex items-center gap-1">
                  {ps.awayResults.map((res, i) => (
                    <span
                      key={`a_${i}`}
                      className={`h-2.5 w-2.5 rounded-full border ${
                        res === 'goal'
                          ? 'border-emerald-300 bg-emerald-400'
                          : res === 'miss'
                            ? 'border-red-400 bg-red-500/80'
                            : 'border-white/30 bg-white/10'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </>
          ) : isTraining ? (
            <div className="flex items-center gap-2 sm:gap-3 text-xs sm:text-sm">
              <span className="font-display text-base sm:text-lg font-bold text-white">{arenaSpec.name}</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-[11px] sm:text-xs text-slate-300">
                Pontos:{' '}
                <strong className="font-mono-num text-amber-400">{hud.trainingScore}</strong>
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 sm:gap-4">
              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <span className="h-2.5 sm:h-3 w-1.5 rounded-sm bg-sky-400" />
                <span className="font-display text-sm sm:text-base 2xl:text-lg font-bold tracking-wide text-white">
                  AZUL
                </span>
                <span className="font-mono-num text-lg sm:text-2xl 2xl:text-3xl font-bold text-white">
                  {hud.scoreHome}
                </span>
              </div>

              <div className="flex flex-col items-center px-1 sm:px-2">
                <span className="font-mono-num text-xs sm:text-base 2xl:text-lg font-bold text-amber-400">
                  {hud.isOvertime ? 'GOL DE OURO' : timeStr}
                </span>
                <span className="hidden sm:block text-[10px] text-slate-400">
                  {hud.cupLabel
                    ? hud.cupLabel
                    : hud.isOnline && hud.onlineRoomCode
                      ? `Online #${hud.onlineRoomCode} · ${arenaSpec.name}`
                      : arenaSpec.name}
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2.5">
                <span className="font-mono-num text-lg sm:text-2xl 2xl:text-3xl font-bold text-white">
                  {hud.scoreAway}
                </span>
                <span className="font-display text-sm sm:text-base 2xl:text-lg font-bold tracking-wide text-white">
                  <span className="sm:hidden">VERM</span>
                  <span className="hidden sm:inline">VERMELHO</span>
                </span>
                <span className="h-2.5 sm:h-3 w-1.5 rounded-sm bg-red-500" />
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Camera / Mute / Pause */}
        <div className="pointer-events-auto order-3 flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onCycleCamera}
            className="flex min-h-[36px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-white/15 bg-[#090d14]/88 px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-white transition-colors hover:bg-[#141d2e] whitespace-nowrap shrink-0"
          >
            <Camera className="h-3.5 w-3.5 text-sky-400" />
            <span className="sm:hidden">{CAMERA_SHORT_LABELS[hud.cameraMode]}</span>
            <span className="hidden sm:inline">{CAMERA_LABELS[hud.cameraMode]}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTouch}
            title={touchEnabled ? 'Ocultar controles touch' : 'Ativar controles mobile'}
            aria-label={touchEnabled ? 'Ocultar controles touch' : 'Ativar controles mobile'}
            className={`flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border p-1.5 sm:p-2 transition-colors ${
              touchEnabled
                ? 'border-sky-400 bg-sky-500/20 text-sky-300'
                : 'border-white/15 bg-[#090d14]/88 text-slate-200 hover:bg-[#141d2e]'
            }`}
          >
            <Smartphone className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={hud.soundMuted ? 'Ativar áudio' : 'Silenciar áudio'}
            className="flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border border-white/15 bg-[#090d14]/88 p-1.5 sm:p-2 text-slate-200 transition-colors hover:bg-[#141d2e]"
          >
            {hud.soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          {hud.isOnline ? (
            <button
              type="button"
              onClick={onReturnMenu}
              className="min-h-[36px] sm:min-h-0 rounded-lg border border-white/15 bg-[#090d14]/88 px-2.5 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-slate-200 transition-colors hover:bg-[#141d2e] whitespace-nowrap"
            >
              Sair
            </button>
          ) : (
            <button
              type="button"
              onClick={onTogglePause}
              aria-label="Pausar"
              className="flex min-h-[36px] min-w-[36px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border border-white/15 bg-[#090d14]/88 p-1.5 sm:p-2 text-slate-200 transition-colors hover:bg-[#141d2e]"
            >
              <Pause className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Center Goal Banner / Replay Overlay */}
      {hud.phase === 'goal' && (
        <div className="mx-auto flex flex-col items-center rounded-xl border border-white/15 bg-[#090d14]/92 px-6 py-4 sm:px-10 sm:py-6 text-center shadow-2xl">
          <div className="text-[11px] sm:text-xs font-semibold tracking-widest text-amber-400">
            {hud.goalTeam === 'home' ? 'TIME AZUL MARCA' : 'TIME VERMELHO MARCA'}
          </div>
          <div className="font-display mt-1 text-4xl sm:text-6xl font-extrabold tracking-tight text-white">
            GOOOOL!
          </div>
          <div className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-slate-300">
            {hud.goalScorerName} · <span className="font-mono-num">{hud.lastShotKmh} km/h</span>
          </div>
          {hud.goalCelebration && (
            <div className="mt-2 rounded-md border border-amber-400/30 bg-amber-400/10 px-3 py-0.5 text-[11px] sm:text-xs font-bold text-amber-300">
              Comemoração: {GOAL_CELEBRATION_LABELS[hud.goalCelebration]}
            </div>
          )}
        </div>
      )}

      {hud.phase === 'replay' && (
        <div className="pointer-events-auto mx-auto mb-auto mt-4 sm:mt-6 flex flex-wrap items-center justify-center gap-2 sm:gap-4 rounded-lg border border-amber-400/40 bg-[#090d14]/90 px-3 sm:px-4 py-2 text-xs text-white shadow-lg">
          <span className="font-display text-sm font-bold text-amber-400">REPLAY DO GOL</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <button
            type="button"
            onClick={onCycleReplayAngle}
            className="font-semibold text-sky-400 hover:text-sky-300 whitespace-nowrap"
          >
            Ângulo {hud.replayAngle + 1}/3 (Clique)
          </button>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <button
            type="button"
            onClick={onSkipReplay}
            className="flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 font-semibold text-white hover:bg-white/20 whitespace-nowrap"
          >
            <SkipForward className="h-3.5 w-3.5" />
            Pular (Espaço)
          </button>
        </div>
      )}

      {/* Penalty Shootout Prompt & Keeper Dive Controls */}
      {hud.phase === 'playing' && !hud.paused && hud.isPenaltyShootout && ps && (
        <div className="pointer-events-none mx-auto mb-auto mt-3 flex flex-col items-center gap-3 px-2 text-center">
          <div className="rounded-xl border border-amber-400/35 bg-[#090d14]/90 px-4 py-2 sm:px-6 sm:py-2.5 shadow-xl">
            <div className="font-display text-xl sm:text-2xl font-extrabold text-white">
              {ps.bannerText}
            </div>
            {ps.stage === 'ready' && (
              <div className="mt-0.5 text-[11px] sm:text-xs text-slate-300">
                {ps.turn === 'home' ? (
                  <>
                    Mire com o mouse (ou A/D) e segure <strong className="text-sky-300">Clique / K / Chutar</strong> ·{' '}
                    <span className="font-mono-num text-amber-400">{Math.ceil(ps.turnTimer)}s</span>
                  </>
                ) : ps.awaitingDiveChoice ? (
                  <>
                    Escolha onde seu goleiro vai pular ·{' '}
                    <span className="font-mono-num text-amber-400">{ps.turnTimer.toFixed(1)}s</span>
                  </>
                ) : (
                  'Batedor preparando...'
                )}
              </div>
            )}
          </div>

          {ps.awaitingDiveChoice && (
            <div className="pointer-events-auto grid grid-cols-3 gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onPenaltyDive('left')}
                className="flex min-h-[52px] min-w-[96px] sm:min-w-[124px] flex-col items-center justify-center gap-1 rounded-xl border border-sky-400/50 bg-[#0d1f35]/95 px-3 py-2 text-xs font-bold text-white shadow-lg transition-colors hover:bg-sky-500 hover:text-slate-950 active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
                <span>Esquerda (A)</span>
              </button>
              <button
                type="button"
                onClick={() => onPenaltyDive('center')}
                className="flex min-h-[52px] min-w-[96px] sm:min-w-[124px] flex-col items-center justify-center gap-1 rounded-xl border border-amber-400/50 bg-[#1a1810]/95 px-3 py-2 text-xs font-bold text-amber-200 shadow-lg transition-colors hover:bg-amber-400 hover:text-slate-950 active:scale-95"
              >
                <ArrowUp className="h-5 w-5" />
                <span>Centro (W)</span>
              </button>
              <button
                type="button"
                onClick={() => onPenaltyDive('right')}
                className="flex min-h-[52px] min-w-[96px] sm:min-w-[124px] flex-col items-center justify-center gap-1 rounded-xl border border-sky-400/50 bg-[#0d1f35]/95 px-3 py-2 text-xs font-bold text-white shadow-lg transition-colors hover:bg-sky-500 hover:text-slate-950 active:scale-95"
              >
                <ArrowRight className="h-5 w-5" />
                <span>Direita (D)</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile Virtual Analog Stick + Kick & Chip Buttons */}
      {hud.phase === 'playing' && !hud.paused && touchEnabled && !ps?.awaitingDiveChoice && (
        <MobileTouchControls
          shotCharge={hud.shotCharge}
          onMove={onTouchMove}
          onAimDelta={onTouchAimDelta}
          onShootChange={onTouchShootChange}
          onChip={onTouchChip}
          onPass={onTouchPass}
          onJump={onTouchJump}
        />
      )}

      {/* Bottom Row: Tactical Radar (Left) + Collapsible Dock (Center) */}
      {hud.phase === 'playing' && !touchEnabled && !ps?.awaitingDiveChoice && (
        <div className="relative flex w-full items-end justify-center">
          {/* Live 2D Tactical Radar */}
          {!hud.isPenaltyShootout && (
            <div className="hidden md:block absolute bottom-0 left-0 rounded-lg border border-white/15 bg-[#090d14]/90 p-2 shadow-xl">
            <div
              className={`relative h-[96px] w-[156px] overflow-hidden rounded border border-white/15 ${
                hud.arena === 'futsal'
                  ? 'bg-[#163b8a]'
                  : hud.arena === 'street'
                    ? 'bg-[#1e2430]'
                    : 'bg-[#123322]'
              }`}
            >
              {/* Halfway Line & Center Circle */}
              <div className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
              <div className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/25" />
              {/* Left & Right Goal Areas */}
              <div className="absolute left-0 top-1/2 h-11 w-4 -translate-y-1/2 border border-l-0 border-white/25" />
              <div className="absolute right-0 top-1/2 h-11 w-4 -translate-y-1/2 border border-r-0 border-white/25" />

              {/* Players */}
              {hud.radar.players.map((rp) => {
                const leftPct = (rp.x * 0.5 + 0.5) * 100;
                const topPct = (rp.z * 0.5 + 0.5) * 100;
                return (
                  <div
                    key={rp.id}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                      rp.isUser
                        ? 'h-3 w-3 bg-sky-300 ring-2 ring-white'
                        : rp.team === 'home'
                          ? 'h-2.5 w-2.5 bg-sky-500'
                          : 'h-2.5 w-2.5 bg-red-500'
                    }`}
                    style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                  />
                );
              })}

              {/* Ball */}
              <div
                className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300 ring-1 ring-black"
                style={{
                  left: `${(hud.radar.ballX * 0.5 + 0.5) * 100}%`,
                  top: `${(hud.radar.ballZ * 0.5 + 0.5) * 100}%`,
                }}
              />
            </div>
          </div>
          )}

          {/* Center Control Dock */}
          <div className="pointer-events-auto flex w-full max-w-3xl flex-col items-center">
            <button
              type="button"
              onClick={() => setControlsCollapsed((v) => !v)}
              className="mb-1 flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#090d14]/90 px-3 py-1 text-[11px] font-medium text-slate-300 hover:text-white"
            >
              {controlsCollapsed ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" /> Mostrar Painel
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" /> Ocultar Painel
                </>
              )}
            </button>

            {!controlsCollapsed && (
              <div className="w-full rounded-xl border border-white/12 bg-[#090d14]/90 px-4 py-3 shadow-xl">
                {isTraining && (
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                    <div className="flex items-center gap-1 rounded-lg bg-[#111927] p-1">
                      {DRILL_OPTIONS.map((dr) => (
                        <button
                          key={dr.id}
                          type="button"
                          onClick={() => onSelectDrill(dr.id)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                            hud.trainingDrill === dr.id
                              ? 'bg-sky-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {dr.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={onResetBall}
                      className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#152033] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1e2c44] whitespace-nowrap"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Resetar Bola (R)
                    </button>
                  </div>
                )}

                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-300">
                    <span>Força do Chute (Clique Esq. / K)</span>
                    <span className="font-mono-num text-amber-400">
                      {Math.round(hud.shotCharge * 100)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-gradient-to-r from-sky-400 via-amber-400 to-red-500 transition-all duration-75"
                      style={{ width: `${Math.round(hud.shotCharge * 100)}%` }}
                    />
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>
                    <strong className="text-slate-200">WASD</strong> Mover ·{' '}
                    <strong className="text-slate-200">E / Dir.</strong> Passe ·{' '}
                    <strong className="text-slate-200">Q</strong> Cavadinha ·{' '}
                    <strong className="text-slate-200">Espaço</strong> Pular
                  </span>
                  <span>
                    <strong className="text-slate-200">Tab</strong> Ball Cam ·{' '}
                    <strong className="text-slate-200">C</strong> Câmera
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Pause Modal */}
      {hud.paused && hud.phase === 'playing' && !hud.isOnline && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#090d14]/82 p-4">
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto overscroll-contain touch-pan-y rounded-xl border border-white/12 bg-[#101724] p-5 sm:p-6 shadow-2xl">
            <h2 className="font-display text-3xl font-bold text-white">Partida Pausada</h2>
            <p className="mt-1 text-xs text-slate-400">{arenaSpec.name}</p>

            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
              >
                <Play className="h-4 w-4 fill-current" />
                Continuar
              </button>
              <button
                type="button"
                onClick={onOpenLocker}
                className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#152033] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1e2c44]"
              >
                <Glasses className="h-4 w-4 text-sky-400" />
                Vestiário 3D (Trocar Estilo)
              </button>
              <button
                type="button"
                onClick={onRestartMatch}
                className="min-h-[44px] rounded-lg border border-white/15 bg-[#152033] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1e2c44]"
              >
                Reiniciar Partida
              </button>
              <button
                type="button"
                onClick={onReturnMenu}
                className="min-h-[44px] rounded-lg border border-white/10 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-300 hover:bg-white/5"
              >
                Voltar ao Menu Principal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Match Modal */}
      {hud.phase === 'ended' && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#090d14]/88 p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain touch-pan-y rounded-xl border border-white/12 bg-[#101724] p-6 sm:p-7 text-center shadow-2xl">
            <div className="text-xs font-semibold tracking-wide text-sky-400">
              {hud.cupLabel || (hud.isPenaltyShootout ? `Disputa de Pênaltis · ${arenaSpec.name}` : arenaSpec.name)}
            </div>
            <h2 className="font-display mt-1 text-4xl font-extrabold text-white">
              {hud.isPenaltyShootout && ps
                ? ps.winner === 'home'
                  ? 'Vitória nos Pênaltis!'
                  : 'Derrota nos Pênaltis!'
                : hud.scoreHome > hud.scoreAway
                  ? 'Vitória da Equipe Azul!'
                  : 'Vitória da Equipe Vermelha!'}
            </h2>

            <div className="my-5 flex items-center justify-center gap-6 rounded-lg border border-white/10 bg-[#090d14] py-4">
              <div>
                <div className="text-xs text-sky-400">AZUL</div>
                <div className="font-mono-num text-4xl font-bold text-white">
                  {hud.isPenaltyShootout && ps ? penHomeGoals : hud.scoreHome}
                </div>
              </div>
              <div className="text-xl text-slate-500">:</div>
              <div>
                <div className="text-xs text-red-400">VERMELHO</div>
                <div className="font-mono-num text-4xl font-bold text-white">
                  {hud.isPenaltyShootout && ps ? penAwayGoals : hud.scoreAway}
                </div>
              </div>
            </div>
            {hud.isPenaltyShootout && (hud.scoreHome > 0 || hud.scoreAway > 0) && (
              <div className="mb-4 text-xs text-slate-400">
                Tempo Normal:{' '}
                <span className="font-mono-num font-bold text-slate-200">
                  {hud.scoreHome} x {hud.scoreAway}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2.5 sm:flex-row">
              {hud.cupLabel && onContinueCup ? (
                <button
                  type="button"
                  onClick={onContinueCup}
                  className="flex-1 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-300"
                >
                  Ver Chave da Copa
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onRestartMatch}
                  className="flex-1 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
                >
                  Jogar Novamente
                </button>
              )}
              <button
                type="button"
                onClick={onReturnMenu}
                className="flex-1 rounded-lg border border-white/15 bg-[#152033] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1e2c44]"
              >
                Voltar ao Menu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
