"use client";

import { useEffect, useRef, useState } from "react";
import { profile } from "@/data/portfolio";
import { createMacScene } from "./scene";
import { paintTexture, SCREEN_H, SCREEN_W, TEXTURE_H, TEXTURE_W, type ScreenState } from "./screen";
import Desktop from "./os/Desktop";
import { desktopMetrics, type Metrics } from "./os/metrics";

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function clock() {
  return new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

// A full-screen 3D scene of the computer on a desk. Scrolling (or a swipe, key or click)
// starts a scripted camera move from the wide shot to the screen. As it arrives, the live
// desktop fades in exactly over the screen glass, following it until the camera settles, with
// the case still in view around it: from there on, it's clicks, not scrolling.
export default function MacExperience() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const desktopRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [active, setActive] = useState(false);
  const goRef = useRef<((to: 0 | 1) => void) | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const desktop = desktopRef.current;
    const intro = introRef.current;
    if (!section || !canvas || !desktop || !intro) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state: ScreenState = { cursor: true, clock: clock() };

    const texture = document.createElement("canvas");
    texture.width = TEXTURE_W;
    texture.height = TEXTURE_H;
    paintTexture(texture, state);

    let scene: ReturnType<typeof createMacScene>;
    try {
      scene = createMacScene(canvas, texture);
    } catch {
      // No WebGL: go straight to the live desktop.
      setMetrics(desktopMetrics(window.innerWidth, window.innerHeight));
      desktop.style.opacity = "1";
      desktop.style.pointerEvents = "auto";
      setActive(true);
      return;
    }

    // Landscape: the desktop lives on the screen itself. Portrait phones: the screen is too
    // small to use, so the desktop takes over the whole viewport instead.
    let onGlass = false;
    let rest = { x: 0, y: 0, w: 1, h: 1 };
    let settled = false;

    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      scene.resize(width, height);
      settled = false;
      onGlass = width >= height;
      if (!onGlass) {
        Object.assign(desktop.style, { left: "0px", top: "0px", width: "100%", height: "100%", transform: "", borderRadius: "" });
        setMetrics(desktopMetrics(width, height));
        return;
      }
      // Bitmap fonts and pixel art only stay crisp at a whole number of device pixels per
      // screen pixel, so snap the scale and centre the desktop where the screen will be.
      const at = scene.restingScreenRect();
      const dpr = window.devicePixelRatio || 1;
      const px = Math.max(1, Math.round((at.w / SCREEN_W) * dpr)) / dpr;
      const snap = (n: number) => Math.round(n * dpr) / dpr;
      rest = {
        w: SCREEN_W * px,
        h: SCREEN_H * px,
        x: snap(at.x + at.w / 2 - (SCREEN_W * px) / 2),
        y: snap(at.y + at.h / 2 - (SCREEN_H * px) / 2),
      };
      Object.assign(desktop.style, {
        left: `${rest.x}px`,
        top: `${rest.y}px`,
        width: `${rest.w}px`,
        height: `${rest.h}px`,
        borderRadius: `${rest.w * 0.012}px`,
      });
      setMetrics({ px, width: SCREEN_W, height: SCREEN_H, ox: 0, compact: false });
    };

    const repaint = () => {
      paintTexture(texture, state);
      scene.screenChanged();
    };

    document.fonts.ready.then(repaint);
    const blink = window.setInterval(() => {
      state.cursor = !state.cursor;
      state.clock = clock();
      repaint();
    }, 530);

    const pointer = { x: 0, y: 0 };
    const pointerTarget = { x: 0, y: 0 };
    const onPointer = (event: PointerEvent) => {
      pointerTarget.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.y = (event.clientY / window.innerHeight) * 2 - 1;
    };

    // The camera move is scripted, not tied to the scroll position: one scroll, swipe, key or
    // click starts a fixed-length move in or out, so wheel ticks and trackpad momentum can't
    // make it stutter or leave it stranded half way.
    const IN_MS = 2300;
    const OUT_MS = 1700;
    let shown = 0;
    let goal = 0;
    let tween: { from: number; to: number; start: number; ms: number } | null = null;
    let last = performance.now();
    let raf = 0;
    let onScreen = true;
    let live = false;

    const go = (to: 0 | 1) => {
      if (to === goal) return;
      goal = to;
      const ms = still ? 0 : Math.abs(to - shown) * (to ? IN_MS : OUT_MS);
      tween = { from: shown, to, start: performance.now(), ms };
      gestureUntil = performance.now() + ms;
      play();
    };
    goRef.current = go;

    // Frame-time watch: if the machine can't keep up, render at a lower resolution.
    let slowFrames = 0;
    let sampled = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;

      if (tween) {
        const k = tween.ms ? Math.min(1, (now - tween.start) / tween.ms) : 1;
        shown = tween.from + (tween.to - tween.from) * k;
        if (k >= 1) tween = null;
      }
      pointer.x += (pointerTarget.x - pointer.x) * (1 - Math.exp(-dt * 4));
      pointer.y += (pointerTarget.y - pointer.y) * (1 - Math.exp(-dt * 4));

      intro.style.opacity = String(1 - smoothstep(0.0, 0.12, shown));
      const handoff = smoothstep(0.93, 0.99, shown);
      desktop.style.opacity = String(handoff);
      // The desktop only takes clicks once it has fully replaced the 3D view.
      const nowLive = handoff > 0.995;
      if (nowLive !== live) {
        live = nowLive;
        desktop.style.pointerEvents = live ? "auto" : "none";
        // Lets the page hide the site's floating nav while you're inside the computer.
        document.documentElement.toggleAttribute("data-mac-live", live);
        setActive(live);
      }

      // Once the camera has come to rest the frame doesn't change, so stop drawing it.
      if (handoff < 1 || !settled) {
        scene.render(shown, still ? { x: 0, y: 0 } : pointer, still ? 0 : now / 1000);
        settled = handoff >= 1;
        if (onGlass && handoff > 0) {
          // Pin the desktop onto the glass while the camera is still drifting in.
          const at = scene.screenRect();
          const k = at.w / rest.w;
          desktop.style.transform = `translate(${at.x - rest.x}px, ${at.y - rest.y}px) scale(${k})`;
        }
        if (dt > 0) {
          sampled++;
          if (dt > 1 / 45) slowFrames++;
          if (sampled === 40) {
            if (slowFrames > 20) scene.degrade();
            sampled = 0;
            slowFrames = 0;
          }
        }
      }
      raf = requestAnimationFrame(frame);
    };

    const play = () => {
      cancelAnimationFrame(raf);
      if (onScreen && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      play();
    });
    observer.observe(section);
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", play);

    // Gestures. While a move runs, and until the wheel goes quiet (trackpad momentum can run
    // on for a second), further wheel events are ignored. Inside the computer, only gestures
    // over the bare desktop lead back out: scrolling a window never does.
    let gestureUntil = 0;
    let lastWheel = 0;
    let wheelSum = 0;
    const inWindow = (target: EventTarget | null) => target instanceof Element && !!target.closest(".mac-win, .mac-menu");
    const onWheel = (event: WheelEvent) => {
      const now = performance.now();
      const quiet = now - lastWheel > 220;
      lastWheel = now;
      if (now < gestureUntil || (!quiet && wheelSum === Infinity)) return;
      if (quiet) wheelSum = 0;
      if (goal === 1 && inWindow(event.target)) return;
      wheelSum += event.deltaY;
      if (goal === 0 && wheelSum > 12) {
        wheelSum = Infinity;
        go(1);
      } else if (goal === 1 && wheelSum < -50) {
        wheelSum = Infinity;
        go(0);
      }
    };

    let touch: { y: number; inWindow: boolean } | null = null;
    const onTouchStart = (event: TouchEvent) => {
      touch = { y: event.touches[0].clientY, inWindow: inWindow(event.target) };
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!touch || performance.now() < gestureUntil) return;
      const dy = touch.y - event.touches[0].clientY;
      if (goal === 0 && dy > 24) {
        touch = null;
        go(1);
      } else if (goal === 1 && !touch.inWindow && dy < -60) {
        touch = null;
        go(0);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (goal === 0 && ["ArrowDown", "PageDown", " ", "Enter"].includes(event.key)) {
        event.preventDefault();
        go(1);
      }
    };
    const onClick = () => goal === 0 && go(1);

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("keydown", onKey);
    canvas.addEventListener("click", onClick);

    resize();
    play();

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(blink);
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("keydown", onKey);
      canvas.removeEventListener("click", onClick);
      document.removeEventListener("visibilitychange", play);
      goRef.current = null;
      scene.dispose();
      document.documentElement.removeAttribute("data-mac-live");
    };
  }, []);

  return (
    <section ref={sectionRef} className="relative h-[100svh] overflow-hidden">
      <div className="absolute inset-0">
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full cursor-pointer" />

        <div ref={introRef} className="pointer-events-none absolute inset-0 text-[10.5px] uppercase tracking-[0.16em] text-[#e8e2d4]">
          <div className="absolute left-6 top-6 sm:left-10 sm:top-9">
            <h1 className="font-medium">{profile.name}</h1>
            <p className="mt-1.5 text-[#e8e2d4]/50">{profile.role}</p>
          </div>
          <p className="absolute right-6 top-6 text-right text-[#e8e2d4]/50 sm:right-10 sm:top-9">
            Fig. 01
            <br />
            The machine
          </p>
          <div className="absolute bottom-24 left-6 flex items-end gap-3 text-[#e8e2d4]/70 sm:bottom-9 sm:left-10">
            <span className="mac-scroll-line" />
            <span>Scroll to power in</span>
          </div>
        </div>

        <div ref={desktopRef} style={{ opacity: 0, pointerEvents: "none" }} className="mac-glass absolute inset-0">
          {metrics && <Desktop metrics={metrics} active={active} onShutDown={() => goRef.current?.(0)} />}
        </div>
      </div>
    </section>
  );
}
