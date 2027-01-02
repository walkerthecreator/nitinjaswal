"use client";

import { useEffect, useRef, useState } from "react";
import type { SectionId, SectionPhase } from "./agents";

type SectionFrameProps = {
  id: SectionId;
  label: string;
  accent: string;
  phase: SectionPhase;
  children: React.ReactNode;
  className?: string;
};

/**
 * Figma-style drafting frame wrapping a portfolio section.
 * Keeps its real DOM geometry in all phases (zero CLS) while animating the
 * selection border, resize handles, label pill, alignment guides, and size readout.
 */
export default function SectionFrame({
  id,
  label,
  accent,
  phase,
  children,
  className = "",
}: SectionFrameProps) {
  const ref = useRef<HTMLElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      setSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const isActive = phase === "framing" || phase === "building";
  const isFraming = phase === "framing";

  return (
    <section
      ref={ref}
      id={`swarm-${id}`}
      data-swarm-section={id}
      className={`relative ${className}`}
    >
      {/* Subtle Figma drafting selection overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-3 -inset-y-2.5 z-20 transition-opacity duration-500 ease-out sm:-inset-x-5 sm:-inset-y-3.5"
        style={{
          opacity: isActive ? 1 : 0,
        }}
      >
        {/* Top-left frame label */}
        <div
          className="absolute -top-[18px] left-0 flex items-center gap-1.5 font-mono text-[9.5px] leading-none tracking-[0.01em] transition-transform duration-300"
          style={{
            color: accent,
            transform: isActive ? "translateY(0)" : "translateY(3px)",
          }}
        >
          <span
            className="inline-block h-1.5 w-1.5 rounded-[1px]"
            style={{ backgroundColor: accent }}
          />
          <span className="font-medium">{label}</span>
          <span className="text-muted-foreground/70">
            {isFraming ? "· framing" : "· building"}
          </span>
        </div>

        {/* Bounding rectangle */}
        <div
          className="absolute inset-0 rounded-[4px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            border: `1px solid ${accent}`,
            backgroundColor: isFraming
              ? `color-mix(in srgb, ${accent} 3.5%, transparent)`
              : `color-mix(in srgb, ${accent} 1.2%, transparent)`,
            transform: isFraming ? "scale(0.985)" : "scale(1)",
            opacity: isActive ? 0.72 : 0,
          }}
        />

        {/* Faint horizontal alignment redline while snapping into place */}
        <div
          className="absolute -inset-x-10 top-0 h-px transition-opacity duration-500 sm:-inset-x-24"
          style={{
            borderTop: `1px dashed color-mix(in srgb, ${accent} 32%, transparent)`,
            opacity: isFraming ? 1 : 0,
          }}
        />

        {/* 4 corner resize handles */}
        {(
          [
            "-left-[3px] -top-[3px]",
            "-right-[3px] -top-[3px]",
            "-bottom-[3px] -left-[3px]",
            "-bottom-[3px] -right-[3px]",
          ] as const
        ).map((pos) => (
          <span
            key={pos}
            className={`absolute h-[6px] w-[6px] rounded-[1px] bg-background transition-transform duration-300 dark:bg-stone-950 ${pos}`}
            style={{
              border: `1.5px solid ${accent}`,
              transform: isActive ? "scale(1)" : "scale(0)",
            }}
          />
        ))}

        {/* Bottom-right dimension readout pill */}
        {size && (
          <div
            className="absolute -bottom-[17px] right-0 rounded-[3px] px-1.5 py-[2px] font-mono text-[9px] leading-none text-white shadow-sm"
            style={{
              backgroundColor: accent,
              opacity: isActive ? 0.92 : 0,
            }}
          >
            {size.w} × {size.h}
          </div>
        )}
      </div>

      {children}
    </section>
  );
}
