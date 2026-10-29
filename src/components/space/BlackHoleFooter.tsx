"use client";

import { useEffect, useRef } from "react";
import { animate, onScroll } from "animejs";
import { profile } from "@/data/portfolio";
import { cn } from "@/lib/utils";
import { mountBlackHole } from "./black-hole";

const mono = "font-[family-name:var(--re-mono)]";

export default function BlackHoleFooter() {
  const footerRef = useRef<HTMLElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const footer = footerRef.current;
    const scene = sceneRef.current;
    if (!footer || !scene) return;

    const unmount = mountBlackHole(scene);
    const reveal = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? null
      : animate(scene, {
          opacity: [0, 1],
          scale: [0.92, 1],
          ease: "out(3)",
          autoplay: onScroll({
            target: footer,
            enter: { target: "top", container: "bottom" },
            leave: { target: "center", container: "center" },
            sync: 0.25,
          }),
        });

    return () => {
      reveal?.revert();
      unmount();
    };
  }, []);

  return (
    <footer ref={footerRef} aria-labelledby="footer-title" className="relative overflow-hidden bg-[#111111] text-white">
      <div
        ref={sceneRef}
        role="img"
        aria-label="A black hole with a glowing accretion disk bent over and under its shadow, as in Interstellar"
        className="relative h-[62svh] w-full md:h-[82vh]"
      />
      <div className="mx-auto -mt-4 flex max-w-[1400px] flex-col items-center px-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] text-center sm:px-10 md:-mt-8">
        <p className={cn(mono, "text-[10px] uppercase tracking-[0.22em] text-white/40")}>Event horizon</p>
        <h2 id="footer-title" className="mt-3 max-w-md text-[1.6rem] font-medium leading-tight tracking-[-0.03em] md:text-[2rem]">
          That&apos;s the edge of the map.
        </h2>
        <a
          href="#launch"
          className={cn(
            mono,
            "mt-6 inline-flex min-h-[40px] items-center rounded-full border border-white/20 px-5 text-[11px] uppercase tracking-[0.16em] text-white/80 transition-colors hover:border-white/60 hover:text-white",
          )}
        >
          Back to launch ↑
        </a>
        <p className={cn(mono, "mt-10 text-[10px] uppercase tracking-[0.18em] text-white/30")}>
          © {new Date().getFullYear()} {profile.name}
        </p>
      </div>
    </footer>
  );
}
