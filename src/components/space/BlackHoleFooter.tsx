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
        aria-label="A black hole drawn in fine particles, its accretion disk bent over and under its shadow"
        className="relative h-[62svh] w-full md:h-[82vh]"
      />
      <div className="flex flex-col items-center px-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] text-center">
        <h2 id="footer-title" className="text-[1.6rem] font-normal leading-tight tracking-[-0.03em] md:text-[2rem]">
          That&apos;s the edge of the map.
        </h2>
        <p className={cn(mono, "mt-4 text-[10px] uppercase tracking-[0.18em] text-white/30")}>
          © {new Date().getFullYear()} {profile.name}
        </p>
      </div>
    </footer>
  );
}
