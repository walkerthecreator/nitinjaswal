"use client";

import { useEffect, useRef, useState } from "react";
import { profile } from "@/data/portfolio";
import { cn } from "@/lib/utils";
import { mountRocketEngine } from "./rocket-engine";

const mono = "font-[family-name:var(--re-mono)]";

export default function RocketHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const [stage, setStage] = useState(0);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || !stageRef.current) return;

    return mountRocketEngine(section, stageRef.current, {
      onStage: setStage,
      onTelemetry: ({ progress }) => {
        if (progressRef.current) progressRef.current.style.transform = `scaleX(${progress})`;
        if (headerRef.current) {
          const opacity = progress < 0.5 ? 1 : progress < 0.72 ? 0.4 : Math.max(0, 0.4 * (1 - (progress - 0.72) / 0.12));
          headerRef.current.style.opacity = String(opacity);
        }
      },
    });
  }, []);

  return (
    <section
      ref={sectionRef}
      id="launch"
      aria-label={`${profile.name}, ${profile.role}`}
      className="re-root relative h-[360vh] bg-[#111111] text-white"
    >
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        <div className="mx-auto grid h-full max-w-[1400px] grid-rows-[auto_minmax(0,1fr)] px-5 sm:px-10 md:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] md:grid-rows-1 md:gap-x-10">
          <header ref={headerRef} className="pt-8 transition-opacity duration-300 sm:pt-10 md:self-center md:pt-0">
            <p className={cn(mono, "text-[10px] uppercase tracking-[0.22em] text-white/50")}>{profile.role}</p>
            <p className="mt-4 max-w-[36rem] text-[15px] leading-[1.6] text-white/60 md:mt-6 md:text-[clamp(1.05rem,1.55vw,1.35rem)]">
              {profile.summary}
            </p>
            {/* Signed like a note: the name closes the intro instead of headlining it. */}
            <h1 className="mt-5 text-[14px] font-normal md:mt-7 md:text-[16px]">— {profile.name}</h1>
            <p className={cn(mono, "mt-8 hidden max-w-[36rem] text-[11px] leading-relaxed text-white/40 md:block")}>
              {profile.availability}
            </p>
            <p
              className={cn(
                mono,
                "mt-8 hidden text-[10px] uppercase tracking-[0.22em] text-white/50 transition-opacity duration-500 md:block",
                stage === 0 ? "opacity-100" : "opacity-0",
              )}
            >
              Scroll to launch ↓
            </p>
          </header>
          <div ref={stageRef} className="min-h-0 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-4 md:py-8" />
        </div>

        <div className="absolute inset-x-0 top-0 h-px bg-white/10">
          <div ref={progressRef} className="h-full origin-left scale-x-0 bg-white" />
        </div>
      </div>
    </section>
  );
}
