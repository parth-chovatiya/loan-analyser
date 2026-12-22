import { useState, useRef, useLayoutEffect, useEffect } from 'react';
import { Info } from 'lucide-react';

interface Props {
  text: string;
}

const EDGE_GAP = 8;

export const InfoTooltip = ({ text }: Props) => {
  const [visible, setVisible] = useState(false);
  const [shift, setShift] = useState(0);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);

  // Keep the bubble inside the viewport on narrow screens.
  useLayoutEffect(() => {
    if (!visible || !bubbleRef.current) {
      setShift(0);
      return;
    }
    const rect = bubbleRef.current.getBoundingClientRect();
    const left = rect.left - shift;
    const right = rect.right - shift;
    if (left < EDGE_GAP) setShift(EDGE_GAP - left);
    else if (right > window.innerWidth - EDGE_GAP) setShift(window.innerWidth - EDGE_GAP - right);
    else setShift(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Touch devices: close when tapping anywhere else.
  useEffect(() => {
    if (!visible) return;
    const close = (e: PointerEvent) => {
      if (!wrapperRef.current?.contains(e.target as Node)) setVisible(false);
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [visible]);

  return (
    <span
      ref={wrapperRef}
      className="relative inline-flex"
      // Hover only for real mice; on touch, a tap fires enter + click and would cancel itself.
      onPointerEnter={(e) => e.pointerType === 'mouse' && setVisible(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setVisible(false)}
    >
      <button
        type="button"
        className="cursor-pointer -m-2 flex h-8 w-8 items-center justify-center rounded-full text-current opacity-40 transition-opacity hover:opacity-70"
        aria-label="More info"
        aria-expanded={visible}
        onClick={(e) => {
          e.stopPropagation();
          setVisible((v) => !v);
        }}
      >
        <Info className="h-3.5 w-3.5" strokeWidth={2} />
      </button>
      {visible && (
        <span
          ref={bubbleRef}
          role="tooltip"
          style={{ transform: `translateX(calc(-50% + ${shift}px))` }}
          className="absolute bottom-full left-1/2 z-50 mb-2 w-52 max-w-[calc(100vw-16px)] whitespace-normal rounded-lg bg-slate-900 px-3 py-2 text-xs font-normal normal-case tracking-normal leading-relaxed text-white shadow-lg text-center pointer-events-none"
        >
          {text}
          <span
            style={{ transform: `translateX(calc(-50% - ${shift}px))` }}
            className="absolute top-full left-1/2 border-4 border-transparent border-t-slate-900"
          />
        </span>
      )}
    </span>
  );
};
