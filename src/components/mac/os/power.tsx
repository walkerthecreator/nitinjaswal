"use client";

import { useEffect, useRef } from "react";
import { STARTUP_GREY, patternUrl } from "./patterns";

// Power: what the screen shows while the computer starts up and shuts down, and the screen
// saver. These sit over the whole desktop.

export type BootStage = "dark" | "icon" | "hello";

// "hello", hand-lettered as one unbroken pen stroke so it can write itself out: an original
// drawing, made for this desktop. Baseline at y 70.
const HELLO =
  "M8 70C20 62 34 40 40 22C44 10 36 6 32 16C28 28 28 52 28 72" + // lead-in and the h's loop and stem
  "C32 56 40 44 50 46C58 48 58 58 58 70C60 74 66 72 72 66" + // the h's shoulder, out to the e
  "C80 60 92 52 88 44C84 38 72 44 72 56C72 70 86 74 98 64" + // e
  "C108 54 118 30 114 16C110 6 100 14 102 34C104 52 104 66 110 70" + // l
  "C116 74 124 66 128 56C134 40 140 24 136 14C132 6 122 14 124 34C126 52 126 66 132 70" + // l
  "C138 72 146 60 150 52C154 46 164 46 166 54C168 64 160 72 152 70C144 68 144 56 150 52" + // o
  "C158 48 170 48 182 50"; // the tail

export function Hello() {
  return (
    <svg viewBox="0 0 190 84" className="mac-hello" aria-hidden="true">
      <path d={HELLO} pathLength={1} />
    </svg>
  );
}

// The start-up icon: a small computer with a star on its screen. The same drawing is on the
// 3D screen while the camera flies in (see screen.ts).
export function StartupIcon() {
  return (
    <svg viewBox="0 0 32 32" shapeRendering="crispEdges" className="mac-boot-icon" aria-hidden="true">
      <path d="M7.5 2.5h17v22h-17z" className="is-paper" />
      <path d="M10.5 5.5h11v10h-11z" className="is-paper" />
      <path d="M16 7.5v6M13 10.5h6M14.5 9h3v3h-3z" className="is-line" />
      <path d="M17.5 19.5h4" className="is-line" />
      <path d="M8.5 24.5h15v3h-15z" className="is-paper" />
    </svg>
  );
}

export function StartupScreen({ stage }: { stage: BootStage }) {
  return (
    <div
      className={`mac-power is-${stage}`}
      style={stage === "icon" ? { backgroundImage: patternUrl(STARTUP_GREY) } : undefined}
      role="status"
      aria-label="Starting up"
    >
      {stage === "icon" && <StartupIcon />}
      {stage === "hello" && (
        <div className="mac-boot-hello">
          <Hello />
          <span className="mac-boot-bar">
            <span />
          </span>
        </div>
      )}
    </div>
  );
}

// After Shut Down: the old "safe to switch off" message, with a way to start again.
export function SafeScreen({ onRestart, onOff }: { onRestart: () => void; onOff: () => void }) {
  return (
    <div className="mac-power is-safe" onPointerDown={(event) => event.target === event.currentTarget && onOff()}>
      <div className="mac-safe" role="alertdialog" aria-label="It’s now safe to switch off your computer.">
        <svg viewBox="0 0 32 32" shapeRendering="crispEdges" aria-hidden="true">
          <path d="M16 4.5v11" className="is-line" />
          <path d="M10.6 8.2a10 10 0 1 0 10.8 0" className="is-line" />
        </svg>
        <p>It’s now safe to switch off your computer.</p>
        <button type="button" className="mac-btn mac-btn-default" onClick={onRestart} autoFocus>
          Restart
        </button>
      </div>
    </div>
  );
}

// The picture collapsing to a line and then a dot, as a tube does when it's switched off.
export function PowerOffScreen() {
  return (
    <div className="mac-power is-off-anim" aria-hidden="true">
      <span className="mac-crt" />
    </div>
  );
}

// ---------------------------------------------------------------- Screen saver

// Stars drifting outward from the middle, drawn one bit to the pixel. Any movement wakes it.
export function ScreenSaver({ width, height, still, onWake }: { width: number; height: number; still: boolean; onWake: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.width = width;
    canvas.height = height;
    const stars = Array.from({ length: 160 }, () => ({ x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: Math.random() }));
    let raf = 0;
    let last = performance.now();
    let acc = 0;

    const draw = () => {
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = "#e9ece8";
      for (const star of stars) {
        const k = 0.5 / (star.z + 0.02);
        const x = Math.round(width / 2 + star.x * k * width * 0.25);
        const y = Math.round(height / 2 + star.y * k * height * 0.25);
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        const size = star.z < 0.25 ? 2 : 1;
        ctx.fillRect(x, y, size, size);
      }
    };

    const frame = (now: number) => {
      // Stepped at about 20 frames a second, as the old savers ran.
      acc += now - last;
      last = now;
      if (acc > 50) {
        const dt = Math.min(acc, 200) / 1000;
        acc = 0;
        for (const star of stars) {
          star.z -= dt * 0.12;
          if (star.z <= 0.01) Object.assign(star, { x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: 1 });
        }
        draw();
      }
      raf = requestAnimationFrame(frame);
    };

    draw();
    if (!still) raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [width, height, still]);

  // Ignore the tiny movements that come straight after it starts.
  const armed = useRef(false);
  useEffect(() => {
    const timer = window.setTimeout(() => (armed.current = true), 400);
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => {
    const wake = () => armed.current && onWake();
    window.addEventListener("keydown", wake);
    window.addEventListener("wheel", wake, { passive: true });
    return () => {
      window.removeEventListener("keydown", wake);
      window.removeEventListener("wheel", wake);
    };
  }, [onWake]);

  return (
    <div
      className="mac-saver"
      aria-label="Screen saver. Move the mouse to wake."
      role="img"
      onPointerMove={() => armed.current && onWake()}
      onPointerDown={(event) => {
        event.stopPropagation();
        onWake();
      }}
    >
      <canvas ref={canvasRef} />
    </div>
  );
}
