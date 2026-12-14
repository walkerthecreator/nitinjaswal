"use client";

import { useRef, useState } from "react";
import { u } from "./metrics";

export type WindowFrame = { id: string; title: string; x: number; y: number; w: number; h: number; z: number };

type Props = {
  frame: WindowFrame;
  active: boolean;
  scale: number;
  bounds: { width: number; height: number };
  info?: React.ReactNode;
  children: React.ReactNode;
  onFocus: () => void;
  onClose: () => void;
  onMove: (x: number, y: number) => void;
  // Windows that can fill the screen get a zoom box on the right of the title bar.
  onZoom?: () => void;
};

// A window: striped title bar with a close box when active, plain when not. Dragging the
// title bar moves the window with the pointer; the position is committed on release.
export default function Window({ frame, active, scale, bounds, info, children, onFocus, onClose, onMove, onZoom }: Props) {
  const [dragged, setDragged] = useState<{ x: number; y: number } | null>(null);
  const drag = useRef<{ startX: number; startY: number; x: number; y: number; moved: boolean } | null>(null);

  const clamp = (x: number, y: number) => ({
    x: Math.min(bounds.width - 40, Math.max(40 - frame.w, x)),
    y: Math.min(bounds.height - 20, Math.max(20, y)),
  });

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startX: event.clientX, startY: event.clientY, x: frame.x, y: frame.y, moved: false };
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = (event.clientX - d.startX) / scale;
    const dy = (event.clientY - d.startY) / scale;
    if (!d.moved && Math.hypot(dx, dy) < 2) return;
    d.moved = true;
    setDragged(clamp(d.x + dx, d.y + dy));
  };

  const onPointerUp = () => {
    if (dragged) onMove(dragged.x, dragged.y);
    drag.current = null;
    setDragged(null);
  };

  return (
    <>
      <section
        role="dialog"
        aria-label={frame.title}
        className={`mac-win${active ? " is-active" : ""}`}
        style={{ left: u(dragged?.x ?? frame.x), top: u(dragged?.y ?? frame.y), width: u(frame.w), height: u(frame.h), zIndex: frame.z }}
        onPointerDown={onFocus}
      >
        <div className="mac-win-bar" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          {active && (
            <button
              type="button"
              className="mac-win-close"
              aria-label={`Close ${frame.title}`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onClose}
            />
          )}
          <h2 className="mac-win-title">{frame.title}</h2>
          {active && onZoom && (
            <button
              type="button"
              className="mac-win-zoom"
              aria-label={`Zoom ${frame.title}`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={onZoom}
            />
          )}
        </div>
        {info && <div className="mac-win-info">{info}</div>}
        <div className="mac-win-body">{children}</div>
      </section>
    </>
  );
}
