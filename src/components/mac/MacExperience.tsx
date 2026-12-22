"use client";

import { useEffect, useRef, useState } from "react";
import { profile } from "@/data/portfolio";
import { createMacScene } from "./scene";
import { paintTexture, SCREEN_H, SCREEN_W, TEXTURE_H, TEXTURE_W, type ScreenState } from "./screen";
import Desktop from "./os/Desktop";
import { desktopMetrics, isCompact, restingScale, type Metrics } from "./os/metrics";
import { PATTERNS } from "./os/patterns";
import { getSettings, subscribeSettings } from "./os/system";
import { getHifi, subscribeHifi, toggle as toggleMusic } from "./os/hifi";
import NowPlaying from "./os/NowPlaying";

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
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [active, setActive] = useState(false);
  const [loadProgress, setLoadProgress] = useState(0.08);
  const [loadDone, setLoadDone] = useState(false);
  const [hideLoader, setHideLoader] = useState(false);
  const goRef = useRef<((to: 0 | 1) => void) | null>(null);
  const powerRef = useRef<((to: "on" | "off") => void) | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const desktop = desktopRef.current;
    if (!section || !canvas || !desktop) return;

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The machine starts switched off; the scroll that flies the camera in also switches it
    // on, and Shut Down switches it off again.
    const state: ScreenState = { cursor: true, clock: clock(), mode: "off", pattern: PATTERNS[getSettings().pattern].rows };

    const texture = document.createElement("canvas");
    texture.width = TEXTURE_W;
    texture.height = TEXTURE_H;
    paintTexture(texture, state);

    let finished = false;
    let doneTimer = 0;
    let removeTimer = 0;
    const finishLoading = () => {
      if (finished) return;
      finished = true;
      setLoadProgress(1);
      const hold = still ? 0 : 280;
      doneTimer = window.setTimeout(() => {
        setLoadDone(true);
        removeTimer = window.setTimeout(() => setHideLoader(true), still ? 0 : 620);
      }, hold);
    };
    const safetyTimer = window.setTimeout(finishLoading, 5000);

    let scene: ReturnType<typeof createMacScene>;
    try {
      scene = createMacScene(canvas, texture, (progress) => {
        setLoadProgress((prev) => Math.max(prev, progress));
        if (progress >= 0.999) finishLoading();
      });
    } catch {
      // No WebGL: go straight to the live desktop.
      window.clearTimeout(safetyTimer);
      setLoadDone(true);
      setHideLoader(true);
      setMetrics(desktopMetrics(section.clientWidth, section.clientHeight));
      desktop.style.opacity = "1";
      desktop.style.pointerEvents = "auto";
      setActive(true);
      return;
    }

    // The desktop lives on the screen itself, except on phones: there the screen is too small
    // to use, so the desktop takes over the whole viewport, inside the notch and home bar.
    let onGlass = false;
    let rest = { x: 0, y: 0, w: 1, h: 1 };
    let settled = false;

    const resize = () => {
      const width = section.clientWidth;
      const height = section.clientHeight;
      scene.resize(width, height);
      settled = false;
      onGlass = !isCompact(width, height);
      if (!onGlass) {
        Object.assign(desktop.style, {
          left: "env(safe-area-inset-left, 0px)",
          top: "env(safe-area-inset-top, 0px)",
          right: "env(safe-area-inset-right, 0px)",
          bottom: "env(safe-area-inset-bottom, 0px)",
          width: "auto",
          height: "auto",
          transform: "",
          borderRadius: "",
        });
        setMetrics(desktopMetrics(desktop.offsetWidth, desktop.offsetHeight));
        return;
      }
      // The same scale the camera came to rest at, centred where the screen will be.
      const at = scene.restingScreenRect();
      const dpr = window.devicePixelRatio || 1;
      const px = restingScale(width, height, dpr);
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
    // The Control Panel's desktop pattern shows on the 3D screen too.
    const unsubscribe = subscribeSettings(() => {
      state.pattern = PATTERNS[getSettings().pattern].rows;
      repaint();
    });
    powerRef.current = (to) => {
      state.mode = to === "on" ? "desktop" : "off";
      repaint();
      if (to === "off") go(0);
    };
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

    let warmUp = 0;
    const go = (to: 0 | 1) => {
      if (to === goal) return;
      goal = to;
      // Switching on: the tube lights a moment after the move starts.
      if (to === 1 && state.mode === "off") {
        window.clearTimeout(warmUp);
        warmUp = window.setTimeout(() => {
          if (state.mode === "off" && goal === 1) {
            state.mode = "boot";
            repaint();
          }
        }, 350);
      }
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
    // In the wide shot a click on the speaker plays or pauses the music; anywhere else, it
    // flies the camera in.
    const onClick = (event: MouseEvent) => {
      if (goal !== 0) return;
      const box = canvas.getBoundingClientRect();
      if (scene.pick(event.clientX - box.left, event.clientY - box.top) === "speaker") toggleMusic();
      else go(1);
    };
    const showMusic = () => scene.setMusic(getHifi().playing, getHifi().volume);
    showMusic();
    const unsubscribeMusic = subscribeHifi(showMusic);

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
      window.clearTimeout(warmUp);
      window.clearTimeout(safetyTimer);
      window.clearTimeout(doneTimer);
      window.clearTimeout(removeTimer);
      unsubscribe();
      unsubscribeMusic();
      powerRef.current = null;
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
    <section ref={sectionRef} className="relative h-[100dvh] overflow-hidden">
      <div className="absolute inset-0">
        <h1 className="sr-only">{profile.name}</h1>
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full cursor-pointer" />

        <div ref={desktopRef} style={{ opacity: 0, pointerEvents: "none" }} className="mac-glass absolute inset-0">
          {metrics && <Desktop metrics={metrics} active={active} onPower={(to) => powerRef.current?.(to)} />}
        </div>

        {!active && <NowPlaying />}

        {!hideLoader && (
          <div className={`mac-loader${loadDone ? " is-done" : ""}`} role="status" aria-live="polite" aria-label="Getting system ready">
            <div className="mac-loader-inner">
              <p className="mac-loader-label">Getting system ready</p>
              <div className="mac-loader-track" aria-hidden="true">
                <div className="mac-loader-fill" style={{ width: `${Math.round(loadProgress * 100)}%` }} />
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
