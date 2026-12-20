"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { X } from "lucide-react";

interface BottomSheetProps {
  label: string;
  // true while the exit animation plays; the owner unmounts the sheet once
  // it's done (see useSheet below).
  closing: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}

// The phone's bottom sheet (dashboard, below lg only). Drag the top strip
// down to dismiss, like a native sheet; the drag lives on that strip alone,
// so the sheet's own content still scrolls normally.
export default function BottomSheet({ label, closing, onClose, title, children }: BottomSheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const drag = useRef<{ startY: number; startTime: number; offset: number } | null>(null);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.focus({ preventScroll: true });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.({ preventScroll: true });
    };
  }, []);

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    drag.current = { startY: e.clientY, startTime: performance.now(), offset: 0 };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    const delta = e.clientY - drag.current.startY;
    // Upward drags meet resistance: the sheet is already fully open.
    const offset = delta > 0 ? delta : -Math.sqrt(-delta) * 2;
    drag.current.offset = offset;
    setDragOffset(offset);
  };

  const onPointerUp = () => {
    if (!drag.current) return;
    const { offset, startTime } = drag.current;
    const velocity = offset / Math.max(1, performance.now() - startTime); // px per ms
    drag.current = null;
    setDragging(false);
    if (offset > 90 || velocity > 0.5) {
      onClose();
    } else {
      setDragOffset(0);
    }
  };

  return (
    <div className="lg:hidden fixed inset-0 z-[55]" role="dialog" aria-modal="true" aria-label={label}>
      <button
        type="button"
        aria-label="Close"
        tabIndex={-1}
        className={`absolute inset-0 w-full h-full cursor-default ${closing ? "anim-fade-out" : "anim-fade-in"}`}
        style={{ background: "rgba(0,0,0,0.42)" }}
        onClick={onClose}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`absolute left-0 right-0 bottom-0 flex flex-col rounded-t-[24px] outline-none ${closing ? "anim-sheet-out" : "anim-slide-up"}`}
        style={{
          background: "var(--bg)",
          boxShadow: "var(--shadow-lg)",
          maxHeight: "calc(100dvh - 4rem)",
          transform: closing ? undefined : `translateY(${dragOffset}px)`,
          transition: dragging || closing ? "none" : "transform 0.3s cubic-bezier(0.16, 1, 0.3, 1)",
        }}
      >
        <div
          className="flex-shrink-0 relative pt-2.5 pb-2 touch-none cursor-grab active:cursor-grabbing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="mx-auto w-10 h-[5px] rounded-full" style={{ background: "var(--bd)" }} aria-hidden="true" />
          <button
            type="button"
            onClick={onClose}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label="Close"
            className="bk-press absolute right-3 top-2 w-9 h-9 rounded-full flex items-center justify-center"
            style={{ background: "var(--bg2)", color: "var(--tx2)" }}
          >
            <X size={18} />
          </button>
        </div>
        <div
          className="flex-1 overflow-y-auto overscroll-contain px-4 pt-1"
          style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom, 0px))" }}
        >
          {title && (
            <h2 className="text-[22px] font-bold tracking-tight px-1 mb-3" style={{ color: "var(--tx)" }}>
              {title}
            </h2>
          )}
          {children}
        </div>
      </div>
    </div>
  );
}

// Open/close state for a BottomSheet, with the exit animation in between.
// `close` plays the slide-down; `dismiss` drops it at once (for when a tap
// in the sheet navigates away, and there's no point animating over a page
// that's about to change).
export function useSheet<T extends string>() {
  const [open, setOpen] = useState<T | null>(null);
  const [closing, setClosing] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const show = (name: T) => {
    if (timer.current) window.clearTimeout(timer.current);
    setClosing(false);
    setOpen(name);
  };
  const close = () => {
    if (open === null || closing) return;
    setClosing(true);
    timer.current = window.setTimeout(() => {
      setOpen(null);
      setClosing(false);
    }, 200);
  };
  const dismiss = () => {
    if (timer.current) window.clearTimeout(timer.current);
    setOpen(null);
    setClosing(false);
  };

  return { open, closing, isOpen: (name: T) => open === name && !closing, show, close, dismiss };
}
