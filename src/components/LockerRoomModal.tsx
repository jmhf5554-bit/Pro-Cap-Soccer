import React, { useEffect, useRef, useState } from 'react';
import { Check, Glasses, Palette, Shuffle, Sparkles, X } from 'lucide-react';
import {
  BALL_OPTIONS,
  CAP_STYLE_OPTIONS,
  COLOR_PALETTE,
  GLASSES_OPTIONS,
  HAT_OPTIONS,
  PATTERN_OPTIONS,
  PlayerCustomization,
  TRAIL_OPTIONS,
} from '../types/game';
import { LockerPreviewStudio } from '../three/lockerPreview';

interface LockerRoomModalProps {
  customization: PlayerCustomization;
  onChange: (next: PlayerCustomization) => void;
  onClose: () => void;
}

type StudioTab = 'cap' | 'eyewear' | 'effects';

export const LockerRoomModal: React.FC<LockerRoomModalProps> = ({
  customization,
  onChange,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('cap');
  const mountRef = useRef<HTMLDivElement | null>(null);
  const studioRef = useRef<LockerPreviewStudio | null>(null);

  useEffect(() => {
    if (!mountRef.current) return;
    const studio = new LockerPreviewStudio(mountRef.current, customization);
    studioRef.current = studio;
    return () => {
      studio.dispose();
      studioRef.current = null;
    };
  }, []);

  useEffect(() => {
    studioRef.current?.updateModel(customization);
  }, [customization]);

  const update = <K extends keyof PlayerCustomization>(key: K, val: PlayerCustomization[K]) => {
    onChange({ ...customization, [key]: val });
  };

  const randomize = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    onChange({
      ...customization,
      capStyle: pick(CAP_STYLE_OPTIONS).id,
      pattern: pick(PATTERN_OPTIONS).id,
      primaryColor: pick(COLOR_PALETTE),
      secondaryColor: pick(COLOR_PALETTE),
      rimColor: pick(['#e2e8f0', '#fbbf24', '#0f172a', '#38bdf8', '#f97316']),
      glasses: pick(GLASSES_OPTIONS.filter((g) => g.id !== 'none')).id,
      glassesTint: pick(['#0f172a', '#06b6d4', '#f97316', '#ec4899', '#facc15']),
      hat: pick(HAT_OPTIONS).id,
      trail: pick(TRAIL_OPTIONS).id,
      ballStyle: pick(BALL_OPTIONS).id,
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/92 p-4 md:p-6">
      <div className="flex h-full max-h-[760px] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-white/10 bg-[#101724] shadow-2xl lg:flex-row">
        {/* Left: Live 3D Tampinha Turntable */}
        <div className="relative flex min-h-[300px] flex-1 flex-col bg-[#0c121e]">
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-white">
                Vestiário 3D
              </h2>
              <p className="text-xs text-slate-400">
                Arraste para girar 360° · Scroll para aproximar
              </p>
            </div>
            <button
              type="button"
              onClick={randomize}
              className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Estilo Aleatório
            </button>
          </div>

          <div ref={mountRef} className="relative flex-1 cursor-grab active:cursor-grabbing" />

          <div className="flex items-center justify-between border-t border-white/10 bg-[#090d14]/80 px-5 py-3 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white">{customization.name || 'CRAQUE 10'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-sky-400">#{customization.number}</span>
            </div>
            <div className="text-slate-400">
              {CAP_STYLE_OPTIONS.find((c) => c.id === customization.capStyle)?.label}
            </div>
          </div>
        </div>

        {/* Right: Studio Controls */}
        <div className="flex w-full flex-col border-t border-white/10 bg-[#111927] lg:w-[460px] lg:border-l lg:border-t-0">
          {/* Header + Tabs */}
          <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
            <div className="flex items-center gap-1 rounded-lg bg-[#090d14] p-1">
              <button
                type="button"
                onClick={() => setTab('cap')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'cap'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Palette className="h-3.5 w-3.5" />
                Tampinha
              </button>
              <button
                type="button"
                onClick={() => setTab('eyewear')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'eyewear'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Glasses className="h-3.5 w-3.5" />
                Óculos & Cabeça
              </button>
              <button
                type="button"
                onClick={() => setTab('effects')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'effects'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Efeitos & Bola
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Vestiário"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable Tab Body */}
          <div className="flex-1 space-y-5 overflow-y-auto p-5">
            {tab === 'cap' && (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Nome do Jogador
                    </label>
                    <input
                      type="text"
                      maxLength={14}
                      value={customization.name}
                      onChange={(e) => update('name', e.target.value.toUpperCase())}
                      className="w-full rounded-lg border border-white/15 bg-[#090d14] px-3 py-2 text-sm font-semibold text-white outline-none focus:border-sky-500"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-300">
                      Número
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={customization.number}
                      onChange={(e) =>
                        update('number', Math.max(0, Math.min(99, Number(e.target.value) || 0)))
                      }
                      className="font-mono-num w-full rounded-lg border border-white/15 bg-[#090d14] px-3 py-2 text-sm font-bold text-white outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Modelo da Tampinha
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {CAP_STYLE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update('capStyle', opt.id)}
                        className={`rounded-lg border p-2.5 text-left transition-colors ${
                          customization.capStyle === opt.id
                            ? 'border-sky-400 bg-sky-500/15 text-white'
                            : 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Padrão da Camisa
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PATTERN_OPTIONS.map((pat) => (
                      <button
                        key={pat.id}
                        type="button"
                        onClick={() => update('pattern', pat.id)}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                          customization.pattern === pat.id
                            ? 'border-sky-400 bg-sky-500/15 text-white'
                            : 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {pat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <ColorPickerRow
                    label="Cor Principal"
                    value={customization.primaryColor}
                    onChange={(c) => update('primaryColor', c)}
                  />
                  <ColorPickerRow
                    label="Cor Secundária"
                    value={customization.secondaryColor}
                    onChange={(c) => update('secondaryColor', c)}
                  />
                  <ColorPickerRow
                    label="Cor da Borda Metálica"
                    value={customization.rimColor}
                    onChange={(c) => update('rimColor', c)}
                  />
                </div>
              </>
            )}

            {tab === 'eyewear' && (
              <>
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Óculos
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {GLASSES_OPTIONS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => update('glasses', g.id)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                          customization.glasses === g.id
                            ? 'border-sky-400 bg-sky-500/15 text-white'
                            : 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span>{g.label}</span>
                        {customization.glasses === g.id && <Check className="h-3.5 w-3.5 text-sky-400" />}
                      </button>
                    ))}
                  </div>
                </div>

                <ColorPickerRow
                  label="Cor da Lente"
                  value={customization.glassesTint}
                  onChange={(c) => update('glassesTint', c)}
                />

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Acessório de Cabeça
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {HAT_OPTIONS.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => update('hat', h.id)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                          customization.hat === h.id
                            ? 'border-sky-400 bg-sky-500/15 text-white'
                            : 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span>{h.label}</span>
                        {customization.hat === h.id && <Check className="h-3.5 w-3.5 text-sky-400" />}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'effects' && (
              <>
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Rastro de Sprint
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {TRAIL_OPTIONS.map((tr) => (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => update('trail', tr.id)}
                        className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                          customization.trail === tr.id
                            ? 'border-sky-400 bg-sky-500/15 text-white'
                            : 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: tr.color }}
                        />
                        <span>{tr.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Estilo da Bola
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {BALL_OPTIONS.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => update('ballStyle', b.id)}
                        className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                          customization.ballStyle === b.id
                            ? 'border-sky-400 bg-sky-500/15 text-white'
                            : 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <span>{b.label}</span>
                        {customization.ballStyle === b.id && (
                          <Check className="h-3.5 w-3.5 text-sky-400" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer Save CTA */}
          <div className="border-t border-white/10 bg-[#0d1420] p-4">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400"
            >
              Salvar e Voltar ao Campo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const ColorPickerRow: React.FC<{
  label: string;
  value: string;
  onChange: (color: string) => void;
}> = ({ label, value, onChange }) => (
  <div>
    <div className="mb-1.5 flex items-center justify-between">
      <span className="text-xs font-medium text-slate-300">{label}</span>
      <span className="font-mono-num text-[11px] text-slate-400">{value}</span>
    </div>
    <div className="flex flex-wrap items-center gap-2">
      {COLOR_PALETTE.map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => onChange(c)}
          aria-label={`${label} ${c}`}
          className={`h-7 w-7 rounded-md border transition-transform ${
            value.toLowerCase() === c.toLowerCase()
              ? 'scale-110 border-white ring-2 ring-sky-400'
              : 'border-white/20 hover:scale-105'
          }`}
          style={{ backgroundColor: c }}
        />
      ))}
    </div>
  </div>
);
