import React, { useRef, useState } from 'react';

interface MobileTouchControlsProps {
  shotCharge: number;
  onMove: (moveF: number, moveR: number, sprint: boolean) => void;
  onAimDelta: (dx: number, dy: number) => void;
  onShootChange: (pressed: boolean) => void;
  onChip: () => void;
  onPass: () => void;
  onJump: () => void;
}

const JOYSTICK_MAX_RADIUS = 44;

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
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isSprinting, setIsSprinting] = useState(false);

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
    setIsSprinting(false);
    onMove(0, 0, false);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    let dx = clientX - joyCenter.current.x;
    let dy = clientY - joyCenter.current.y;
    const dist = Math.hypot(dx, dy);
    if (dist > JOYSTICK_MAX_RADIUS) {
      dx = (dx / dist) * JOYSTICK_MAX_RADIUS;
      dy = (dy / dist) * JOYSTICK_MAX_RADIUS;
    }
    setKnobPos({ x: dx, y: dy });

    const normDist = Math.min(1, dist / JOYSTICK_MAX_RADIUS);
    const sprint = normDist > 0.82;
    setIsSprinting(sprint);

    const moveR = dx / JOYSTICK_MAX_RADIUS;
    const moveF = -dy / JOYSTICK_MAX_RADIUS;
    onMove(moveF, moveR, sprint);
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
        className={`pointer-events-auto fixed bottom-6 left-6 z-30 flex h-32 w-32 touch-none select-none items-center justify-center rounded-full border-2 transition-colors ${
          isSprinting
            ? 'border-emerald-400/80 bg-[#090d14]/80'
            : 'border-white/25 bg-[#090d14]/70'
        }`}
        aria-label="Analógico de movimento"
      >
        {/* Crosshair guide */}
        <div className="pointer-events-none absolute h-20 w-px bg-white/10" />
        <div className="pointer-events-none absolute h-px w-20 bg-white/10" />

        {/* Movable Thumb Knob */}
        <div
          className={`pointer-events-none h-14 w-14 rounded-full border-2 border-white shadow-lg ${
            isSprinting ? 'bg-emerald-400' : 'bg-sky-400'
          }`}
          style={{
            transform: `translate3d(${knobPos.x}px, ${knobPos.y}px, 0)`,
          }}
        />
      </div>

      {/* Right Bottom: Action Buttons (Chutar, Cavadinha, Passe, Pular) */}
      <div className="pointer-events-auto fixed bottom-6 right-6 z-30 touch-none select-none">
        <div className="relative h-44 w-48">
          {/* Pular */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onJump();
            }}
            className="absolute right-2 top-0 flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-[#111927]/90 text-[11px] font-bold text-slate-100 active:scale-95 active:bg-white/20"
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
            className="absolute bottom-24 right-16 flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-amber-200/80 bg-amber-400 text-[11px] font-extrabold text-slate-950 shadow-lg active:scale-95 active:bg-amber-300"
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
            className="absolute bottom-2 right-24 flex h-14 w-14 items-center justify-center rounded-full border border-white/30 bg-[#152033]/95 text-xs font-bold text-white shadow-lg active:scale-95 active:bg-[#223350]"
          >
            Passe
          </button>

          {/* Chutar (Hold to Charge, Release to Shoot) */}
          <button
            type="button"
            onPointerDown={handleShootDown}
            onPointerUp={handleShootUp}
            onPointerCancel={handleShootUp}
            className={`absolute bottom-0 right-0 flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 text-xs font-extrabold shadow-xl transition-transform active:scale-95 ${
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
