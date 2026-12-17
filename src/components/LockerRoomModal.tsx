import React, { useEffect, useRef, useState } from 'react';
import { Check, Coins, Glasses, Lock, Palette, Shuffle, Sparkles, X } from 'lucide-react';
import {
  BALL_OPTIONS,
  CAP_STYLE_OPTIONS,
  COLOR_PALETTE,
  GLASSES_OPTIONS,
  HAT_OPTIONS,
  itemUnlockKey,
  PATTERN_OPTIONS,
  PlayerCustomization,
  ShopCategory,
  TRAIL_OPTIONS,
} from '../types/game';
import { LockerPreviewStudio } from '../three/lockerPreview';

interface LockerRoomModalProps {
  customization: PlayerCustomization;
  coins: number;
  unlockedItems: string[];
  onChange: (next: PlayerCustomization) => void;
  onBuyItem: (itemKey: string, price: number) => boolean;
  onClose: () => void;
}

type StudioTab = 'cap' | 'eyewear' | 'effects';

interface PendingPurchase {
  category: ShopCategory;
  itemId: string;
  itemKey: string;
  label: string;
  price: number;
  applyToCustom: (c: PlayerCustomization) => PlayerCustomization;
}

export const LockerRoomModal: React.FC<LockerRoomModalProps> = ({
  customization,
  coins,
  unlockedItems,
  onChange,
  onBuyItem,
  onClose,
}) => {
  const [tab, setTab] = useState<StudioTab>('cap');
  const [pendingBuy, setPendingBuy] = useState<PendingPurchase | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const studioRef = useRef<LockerPreviewStudio | null>(null);

  const previewCustom = pendingBuy ? pendingBuy.applyToCustom(customization) : customization;

  const isUnlocked = (category: ShopCategory, id: string, price: number): boolean => {
    if (price <= 0) return true;
    return unlockedItems.includes(itemUnlockKey(category, id));
  };

  useEffect(() => {
    if (!mountRef.current) return;
    const studio = new LockerPreviewStudio(mountRef.current, previewCustom);
    studioRef.current = studio;
    return () => {
      studio.dispose();
      studioRef.current = null;
    };
  }, []);

  useEffect(() => {
    studioRef.current?.updateModel(previewCustom);
  }, [previewCustom]);

  const update = <K extends keyof PlayerCustomization>(key: K, val: PlayerCustomization[K]) => {
    setPendingBuy(null);
    onChange({ ...customization, [key]: val });
  };

  const handleSelectShopItem = <K extends keyof PlayerCustomization>(
    category: ShopCategory,
    key: K,
    id: PlayerCustomization[K],
    label: string,
    price: number,
  ) => {
    if (isUnlocked(category, String(id), price)) {
      update(key, id);
    } else {
      setPendingBuy({
        category,
        itemId: String(id),
        itemKey: itemUnlockKey(category, String(id)),
        label,
        price,
        applyToCustom: (base) => ({ ...base, [key]: id }),
      });
    }
  };

  const handleConfirmPurchase = () => {
    if (!pendingBuy) return;
    const ok = onBuyItem(pendingBuy.itemKey, pendingBuy.price);
    if (ok) {
      onChange(pendingBuy.applyToCustom(customization));
      setPendingBuy(null);
    }
  };

  const randomize = () => {
    setPendingBuy(null);
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const uCaps = CAP_STYLE_OPTIONS.filter((o) => isUnlocked('cap', o.id, o.price));
    const uPats = PATTERN_OPTIONS.filter((o) => isUnlocked('pattern', o.id, o.price));
    const uGlasses = GLASSES_OPTIONS.filter((o) => o.id !== 'none' && isUnlocked('glasses', o.id, o.price));
    const uHats = HAT_OPTIONS.filter((o) => isUnlocked('hat', o.id, o.price));
    const uTrails = TRAIL_OPTIONS.filter((o) => isUnlocked('trail', o.id, o.price));
    const uBalls = BALL_OPTIONS.filter((o) => isUnlocked('ball', o.id, o.price));

    onChange({
      ...customization,
      capStyle: pick(uCaps.length ? uCaps : CAP_STYLE_OPTIONS).id,
      pattern: pick(uPats.length ? uPats : PATTERN_OPTIONS).id,
      primaryColor: pick(COLOR_PALETTE),
      secondaryColor: pick(COLOR_PALETTE),
      rimColor: pick(['#e2e8f0', '#fbbf24', '#0f172a', '#38bdf8', '#f97316']),
      glasses: pick(uGlasses.length ? uGlasses : GLASSES_OPTIONS).id,
      glassesTint: pick(['#0f172a', '#06b6d4', '#f97316', '#ec4899', '#facc15']),
      hat: pick(uHats.length ? uHats : HAT_OPTIONS).id,
      trail: pick(uTrails.length ? uTrails : TRAIL_OPTIONS).id,
      ballStyle: pick(uBalls.length ? uBalls : BALL_OPTIONS).id,
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090d14]/92 p-0 sm:p-4 lg:p-6">
      <div className="flex h-dvh w-full max-w-6xl 2xl:max-w-7xl flex-col overflow-hidden bg-[#101724] shadow-2xl sm:h-[90dvh] sm:max-h-[780px] sm:rounded-xl sm:border sm:border-white/10 lg:flex-row">
        {/* Left: Live 3D Tampinha Turntable */}
        <div className="relative flex h-[34dvh] min-h-[190px] max-h-[290px] shrink-0 flex-col bg-[#0c121e] lg:h-auto lg:max-h-none lg:flex-1">
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 sm:px-5 sm:py-3.5">
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white">
                Vestiário 3D & Loja
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400">
                Arraste para girar 360° · Clique em itens bloqueados para testar
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#1b1810] px-2.5 py-1.5 text-xs font-bold text-amber-400 whitespace-nowrap shrink-0">
                <Coins className="h-3.5 w-3.5" />
                <span className="font-mono-num">{coins}</span>
              </div>
              <button
                type="button"
                onClick={randomize}
                className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Aleatório</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar Vestiário"
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div ref={mountRef} className="relative flex-1 min-h-0 cursor-grab active:cursor-grabbing" />

          <div className="flex items-center justify-between border-t border-white/10 bg-[#090d14]/80 px-4 py-2 sm:px-5 sm:py-3 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white">{previewCustom.name || 'CRAQUE 10'}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-sky-400">#{previewCustom.number}</span>
            </div>
            <div className="text-slate-400">
              {pendingBuy
                ? `Prévia: ${pendingBuy.label}`
                : CAP_STYLE_OPTIONS.find((c) => c.id === customization.capStyle)?.label}
            </div>
          </div>
        </div>

        {/* Right: Studio Controls */}
        <div className="flex min-h-0 flex-1 flex-col border-t border-white/10 bg-[#111927] lg:w-[460px] xl:w-[500px] lg:flex-none lg:border-l lg:border-t-0">
          {/* Header + Tabs */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 py-2.5 sm:px-5 sm:py-3.5">
            <div className="flex flex-1 items-center gap-1 overflow-x-auto rounded-lg bg-[#090d14] p-1">
              <button
                type="button"
                onClick={() => setTab('cap')}
                className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
                className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
                className={`flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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
              className="hidden lg:flex rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Scrollable Tab Body */}
          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain touch-pan-y p-4 sm:p-5">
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
                    {CAP_STYLE_OPTIONS.map((opt) => {
                      const unlocked = isUnlocked('cap', opt.id, opt.price);
                      const isEquipped = customization.capStyle === opt.id && !pendingBuy;
                      const isPreviewing = pendingBuy?.itemKey === itemUnlockKey('cap', opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectShopItem('cap', 'capStyle', opt.id, opt.label, opt.price)}
                          className={`rounded-lg border p-2.5 text-left transition-colors ${
                            isPreviewing
                              ? 'border-amber-400 bg-amber-500/15 text-white'
                              : isEquipped
                                ? 'border-sky-400 bg-sky-500/15 text-white'
                                : unlocked
                                  ? 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                                  : 'border-white/10 bg-[#090d14] text-slate-400 hover:border-amber-400/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-semibold truncate">{opt.label}</span>
                            {!unlocked && (
                              <span className="inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold text-amber-400 shrink-0">
                                <Lock className="h-3 w-3" />
                                {opt.price}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Padrão da Camisa
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {PATTERN_OPTIONS.map((pat) => {
                      const unlocked = isUnlocked('pattern', pat.id, pat.price);
                      const isEquipped = customization.pattern === pat.id && !pendingBuy;
                      const isPreviewing = pendingBuy?.itemKey === itemUnlockKey('pattern', pat.id);
                      return (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() => handleSelectShopItem('pattern', 'pattern', pat.id, pat.label, pat.price)}
                          className={`flex items-center justify-between gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors ${
                            isPreviewing
                              ? 'border-amber-400 bg-amber-500/15 text-white'
                              : isEquipped
                                ? 'border-sky-400 bg-sky-500/15 text-white'
                                : unlocked
                                  ? 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                                  : 'border-white/10 bg-[#090d14] text-slate-400 hover:border-amber-400/50'
                          }`}
                        >
                          <span className="truncate">{pat.label}</span>
                          {!unlocked && (
                            <span className="inline-flex items-center gap-0.5 font-mono-num text-[10px] font-bold text-amber-400 shrink-0">
                              <Lock className="h-2.5 w-2.5" />
                              {pat.price}
                            </span>
                          )}
                        </button>
                      );
                    })}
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
                    {GLASSES_OPTIONS.map((g) => {
                      const unlocked = isUnlocked('glasses', g.id, g.price);
                      const isEquipped = customization.glasses === g.id && !pendingBuy;
                      const isPreviewing = pendingBuy?.itemKey === itemUnlockKey('glasses', g.id);
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => handleSelectShopItem('glasses', 'glasses', g.id, g.label, g.price)}
                          className={`flex items-center justify-between gap-1 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                            isPreviewing
                              ? 'border-amber-400 bg-amber-500/15 text-white'
                              : isEquipped
                                ? 'border-sky-400 bg-sky-500/15 text-white'
                                : unlocked
                                  ? 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                                  : 'border-white/10 bg-[#090d14] text-slate-400 hover:border-amber-400/50'
                          }`}
                        >
                          <span className="truncate">{g.label}</span>
                          {!unlocked ? (
                            <span className="inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold text-amber-400 shrink-0">
                              <Lock className="h-3 w-3" />
                              {g.price}
                            </span>
                          ) : (
                            customization.glasses === g.id && <Check className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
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
                    {HAT_OPTIONS.map((h) => {
                      const unlocked = isUnlocked('hat', h.id, h.price);
                      const isEquipped = customization.hat === h.id && !pendingBuy;
                      const isPreviewing = pendingBuy?.itemKey === itemUnlockKey('hat', h.id);
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => handleSelectShopItem('hat', 'hat', h.id, h.label, h.price)}
                          className={`flex items-center justify-between gap-1 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                            isPreviewing
                              ? 'border-amber-400 bg-amber-500/15 text-white'
                              : isEquipped
                                ? 'border-sky-400 bg-sky-500/15 text-white'
                                : unlocked
                                  ? 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                                  : 'border-white/10 bg-[#090d14] text-slate-400 hover:border-amber-400/50'
                          }`}
                        >
                          <span className="truncate">{h.label}</span>
                          {!unlocked ? (
                            <span className="inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold text-amber-400 shrink-0">
                              <Lock className="h-3 w-3" />
                              {h.price}
                            </span>
                          ) : (
                            customization.hat === h.id && <Check className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {tab === 'effects' && (
              <>
                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Rastro de Movimento
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {TRAIL_OPTIONS.map((tr) => {
                      const unlocked = isUnlocked('trail', tr.id, tr.price);
                      const isEquipped = customization.trail === tr.id && !pendingBuy;
                      const isPreviewing = pendingBuy?.itemKey === itemUnlockKey('trail', tr.id);
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => handleSelectShopItem('trail', 'trail', tr.id, tr.label, tr.price)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors ${
                            isPreviewing
                              ? 'border-amber-400 bg-amber-500/15 text-white'
                              : isEquipped
                                ? 'border-sky-400 bg-sky-500/15 text-white'
                                : unlocked
                                  ? 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                                  : 'border-white/10 bg-[#090d14] text-slate-400 hover:border-amber-400/50'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="h-3 w-3 rounded-full shrink-0"
                              style={{ backgroundColor: tr.color }}
                            />
                            <span className="truncate">{tr.label}</span>
                          </div>
                          {!unlocked && (
                            <span className="inline-flex items-center gap-0.5 font-mono-num text-[11px] font-bold text-amber-400 shrink-0">
                              <Lock className="h-3 w-3" />
                              {tr.price}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-medium text-slate-300">
                    Estilo da Bola
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    {BALL_OPTIONS.map((b) => {
                      const unlocked = isUnlocked('ball', b.id, b.price);
                      const isEquipped = customization.ballStyle === b.id && !pendingBuy;
                      const isPreviewing = pendingBuy?.itemKey === itemUnlockKey('ball', b.id);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleSelectShopItem('ball', 'ballStyle', b.id, b.label, b.price)}
                          className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                            isPreviewing
                              ? 'border-amber-400 bg-amber-500/15 text-white'
                              : isEquipped
                                ? 'border-sky-400 bg-sky-500/15 text-white'
                                : unlocked
                                  ? 'border-white/10 bg-[#0c121e] text-slate-300 hover:border-white/25'
                                  : 'border-white/10 bg-[#090d14] text-slate-400 hover:border-amber-400/50'
                          }`}
                        >
                          <span>{b.label}</span>
                          {!unlocked ? (
                            <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold text-amber-400">
                              <Lock className="h-3.5 w-3.5" />
                              {b.price} Moedas
                            </span>
                          ) : (
                            customization.ballStyle === b.id && (
                              <Check className="h-3.5 w-3.5 text-sky-400" />
                            )
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer Purchase Bar or Save CTA */}
          <div className="border-t border-white/10 bg-[#0d1420] p-3.5 sm:p-4 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            {pendingBuy ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-white">
                    Prévia: <span className="text-amber-400">{pendingBuy.label}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPendingBuy(null)}
                    className="text-slate-400 hover:text-white underline"
                  >
                    Cancelar Prévia
                  </button>
                </div>
                {coins >= pendingBuy.price ? (
                  <button
                    type="button"
                    onClick={handleConfirmPurchase}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
                  >
                    <Coins className="h-4 w-4" />
                    Comprar e Equipar por {pendingBuy.price} Moedas
                  </button>
                ) : (
                  <div className="rounded-lg border border-red-500/35 bg-red-500/10 px-3 py-2.5 text-center text-xs text-red-200">
                    Moedas insuficientes (faltam{' '}
                    <strong className="font-mono-num">{pendingBuy.price - coins}</strong>). Jogue
                    partidas ou resgate Missões!
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[46px] w-full rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-sky-400"
              >
                Salvar e Voltar ao Campo
              </button>
            )}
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
          className={`h-9 w-9 sm:h-7 sm:w-7 rounded-md border transition-transform ${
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
