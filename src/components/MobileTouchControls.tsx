import React, { useRef, useState } from 'react';

interface MobileTouchControlsProps {
  shotCharge: number;
  onMove: (moveF: number, moveR: number) => void;
  onAimDelta: (dx: number, dy: number) => void;
  onShootChange: (pressed: boolean) => void;
  onChip: () => void;
  onPass: () => void;
  onJump: () => void;
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  shotCharge,
  onMove,
  onAimDelta,
  onShootChange,
  onChip,
  onPass,
  onJump,
}) => {
  const joyPointerId = useRef<number | null>(null);
  const joyCenter = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const joyMaxRadius = useRef<number>(40);
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const aimPointerId = useRef<number | null>(null);
  const lastAimPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const shootPointerId = useRef<number | null>(null);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    joyCenter.current = { x: cx, y: cy };
    joyMaxRadius.current = Math.max(28, rect.width * 0.35);
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== e.pointerId) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setKnobPos({ x: 0, y: 0 });
    onMove(0, 0);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    let dx = clientX - joyCenter.current.x;
    let dy = clientY - joyCenter.current.y;
    const maxR = joyMaxRadius.current;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobPos({ x: dx, y: dy });

    const moveR = dx / maxR;
    const moveF = -dy / maxR;
    onMove(moveF, moveR);
  };

  const handleAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (aimPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    aimPointerId.current = e.pointerId;
    lastAimPos.current = { x: e.clientX, y: e.clientY };
  };

  const handleAimMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (aimPointerId.current !== e.pointerId) return;
    const dx = e.clientX - lastAimPos.current.x;
    const dy = e.clientY - lastAimPos.current.y;
    lastAimPos.current = { x: e.clientX, y: e.clientY };
    onAimDelta(dx, dy);
  };

  const handleAimUp = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (aimPointerId.current !== e.pointerId) return;
    aimPointerId.current = null;
  };

  const handleShootDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (shootPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    shootPointerId.current = e.pointerId;
    onShootChange(true);
  };

  const handleShootUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (shootPointerId.current !== e.pointerId) return;
    shootPointerId.current = null;
    onShootChange(false);
  };

  return (
    <>
      {/* Right-half camera aim swipe zone */}
      <div
        onPointerDown={handleAimDown}
        onPointerMove={handleAimMove}
        onPointerUp={handleAimUp}
        onPointerCancel={handleAimUp}
        className="pointer-events-auto fixed inset-y-0 right-0 z-10 w-1/2 touch-none select-none"
        aria-label="Área de giro da câmera"
      />

      {/* Left Bottom: Virtual Analog Stick */}
      <div
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        className="pointer-events-auto fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-3 sm:bottom-6 sm:left-6 z-30 flex h-24 w-24 sm:h-32 sm:w-32 md:h-36 md:w-36 touch-none select-none items-center justify-center rounded-full border-2 border-white/25 bg-[#090d14]/70 transition-colors"
        aria-label="Analógico de movimento"
      >
        {/* Crosshair guide */}
        <div className="pointer-events-none absolute h-16 sm:h-20 w-px bg-white/10" />
        <div className="pointer-events-none absolute h-px w-16 sm:w-20 bg-white/10" />

        {/* Movable Thumb Knob */}
        <div
          className="pointer-events-none h-11 w-11 sm:h-14 sm:w-14 rounded-full border-2 border-white bg-sky-400 shadow-lg"
          style={{
            transform: `translate3d(${knobPos.x}px, ${knobPos.y}px, 0)`,
          }}
        />
      </div>

      {/* Right Bottom: Action Buttons (Chutar, Cavadinha, Passe, Pular) */}
      <div className="pointer-events-auto fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-3 sm:bottom-6 sm:right-6 z-30 touch-none select-none">
        <div className="relative h-36 w-40 sm:h-44 sm:w-48">
          {/* Pular */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="absolute right-1 top-0 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border border-white/25 bg-[#111927]/90 text-[11px] font-bold text-slate-100 active:scale-95 active:bg-white/20"
          >
            Pular
          </button>

          {/* Cavadinha */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onChip();
            }}
            className="absolute bottom-20 right-14 sm:bottom-24 sm:right-16 flex h-14 w-14 sm:h-16 sm:w-16 flex-col items-center justify-center rounded-full border-2 border-amber-200/80 bg-amber-400 text-[10px] sm:text-[11px] font-extrabold text-slate-950 shadow-lg active:scale-95 active:bg-amber-300"
          >
            Cavadinha
          </button>

          {/* Passe */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onPass();
            }}
            className="absolute bottom-1 right-20 sm:bottom-2 sm:right-24 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full border border-white/30 bg-[#152033]/95 text-[11px] sm:text-xs font-bold text-white shadow-lg active:scale-95 active:bg-[#223350]"
          >
            Passe
          </button>

          {/* Chutar (Hold to Charge, Release to Shoot) */}
          <button
            type="button"
            onPointerDown={handleShootDown}
            onPointerUp={handleShootUp}
            onPointerCancel={handleShootUp}
            className={`absolute bottom-0 right-0 flex h-16 w-16 sm:h-20 sm:w-20 flex-col items-center justify-center rounded-full border-2 text-[11px] sm:text-xs font-extrabold shadow-xl transition-transform active:scale-95 ${
              shotCharge > 0.05
                ? 'border-amber-300 bg-red-500 text-white'
                : 'border-white/80 bg-sky-500 text-slate-950'
            }`}
          >
            <span>CHUTAR</span>
            {shotCharge > 0.05 && (
              <span className="font-mono-num text-[10px]">
                {Math.round(shotCharge * 100)}%
              </span>
            )}
          </button>
        </div>
      </div>
    </>
  );
};
