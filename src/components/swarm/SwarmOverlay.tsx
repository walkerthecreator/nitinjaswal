"use client";

import { useEffect, useRef } from "react";
import {
  AGENTS,
  LEAD_WAYPOINTS,
  SWARM_CUES,
  TOTAL_DURATION_MS,
  type SectionId,
} from "./agents";
import FigmaCursor from "./FigmaCursor";

type Rect = { x: number; y: number; w: number; h: number };

type SwarmOverlayProps = {
  containerRef: React.RefObject<HTMLDivElement>;
  /** Changes on every Replay click to restart the RAF cursor choreography */
  runId: number;
  /** True while the build timeline is playing */
  isPlaying: boolean;
  /** Start timestamp (performance.now()) shared with the main timeline */
  startedAtRef: React.MutableRefObject<number>;
};

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * 60fps imperative cursor + tether engine.
 * Directly updates transform/opacity/path attributes through refs so React never
 * re-renders per frame while 12+ Figma-style arrows swarm across the canvas.
 */
export default function SwarmOverlay({
  containerRef,
  runId,
  isPlaying,
  startedAtRef,
}: SwarmOverlayProps) {
  const leadRefs = useRef<Record<"claude" | "codex", HTMLDivElement | null>>({
    claude: null,
    codex: null,
  });
  const leadStatusRefs = useRef<
    Record<"claude" | "codex", HTMLSpanElement | null>
  >({
    claude: null,
    codex: null,
  });
  const cueRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const cueStatusRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const tetherRefs = useRef<Record<string, SVGPathElement | null>>({});
  const svgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const sectionRects = new Map<SectionId, Rect>();
    const subRects = new Map<string, Rect>();
    let containerW = 1;
    let containerH = 1;

    const measure = () => {
      const base = container.getBoundingClientRect();
      containerW = Math.max(1, base.width);
      containerH = Math.max(1, base.height);

      if (svgRef.current) {
        svgRef.current.setAttribute(
          "viewBox",
          `0 0 ${Math.round(containerW)} ${Math.round(containerH)}`,
        );
      }

      container
        .querySelectorAll<HTMLElement>("[data-swarm-section]")
        .forEach((el) => {
          const id = el.dataset.swarmSection as SectionId;
          const r = el.getBoundingClientRect();
          sectionRects.set(id, {
            x: r.left - base.left,
            y: r.top - base.top,
            w: r.width,
            h: r.height,
          });
        });

      container
        .querySelectorAll<HTMLElement>("[data-swarm-subtarget]")
        .forEach((el) => {
          const key = el.dataset.swarmSubtarget;
          if (!key) return;
          const r = el.getBoundingClientRect();
          subRects.set(key, {
            x: r.left - base.left,
            y: r.top - base.top,
            w: r.width,
            h: r.height,
          });
        });
    };

    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(container);
    window.addEventListener("resize", measure);

    const resolveLeadPoint = (
      lead: "claude" | "codex",
      wp: (typeof LEAD_WAYPOINTS)["claude"][number],
    ): { x: number; y: number } => {
      if (wp.target === "entry" || wp.target === "exit") {
        return { x: wp.rx * containerW, y: wp.ry * containerH };
      }
      const r = sectionRects.get(wp.target);
      if (!r) return { x: containerW * 0.5, y: 120 };
      return { x: r.x + r.w * wp.rx, y: r.y + r.h * wp.ry };
    };

    const getLeadState = (lead: "claude" | "codex", nowMs: number) => {
      const list = LEAD_WAYPOINTS[lead];
      if (nowMs <= list[0].t) {
        const pt = resolveLeadPoint(lead, list[0]);
        return { ...pt, opacity: 0, status: "" };
      }
      if (nowMs >= list[list.length - 1].t) {
        const pt = resolveLeadPoint(lead, list[list.length - 1]);
        return { ...pt, opacity: 0, status: "" };
      }

      let idx = 0;
      for (let i = 0; i < list.length - 1; i++) {
        if (nowMs >= list[i].t && nowMs <= list[i + 1].t) {
          idx = i;
          break;
        }
      }

      const a = list[idx];
      const b = list[idx + 1];
      const pa = resolveLeadPoint(lead, a);
      const pb = resolveLeadPoint(lead, b);
      const rawT = clamp01((nowMs - a.t) / Math.max(1, b.t - a.t));
      const t = easeInOutCubic(rawT);

      // Gentle arc lift when traveling between sections
      const dx = pb.x - pa.x;
      const dy = pb.y - pa.y;
      const dist = Math.hypot(dx, dy);
      const arc = Math.min(34, dist * 0.08) * Math.sin(Math.PI * rawT);
      const dir = lead === "claude" ? -1 : 1;

      const fadeIn = clamp01(nowMs / 420);
      const fadeOut = clamp01((TOTAL_DURATION_MS - nowMs) / 520);

      // Micro organic drift so resting cursors feel alive
      const driftX = Math.sin(nowMs * 0.0042 + (lead === "claude" ? 0 : 2)) * 2.5;
      const driftY = Math.cos(nowMs * 0.0036 + (lead === "claude" ? 1 : 0)) * 2;

      return {
        x: lerp(pa.x, pb.x, t) + arc * dir * 0.45 + driftX,
        y: lerp(pa.y, pb.y, t) - arc * 0.5 + driftY,
        opacity: Math.min(fadeIn, fadeOut),
        status: b.status || a.status || "",
      };
    };

    const setStatus = (el: HTMLSpanElement | null, text: string) => {
      if (!el) return;
      if (el.textContent !== text) {
        el.textContent = text;
        el.style.display = text ? "inline-block" : "none";
      }
    };

    if (!isPlaying) {
      // Hide everything cleanly when skipped or completed
      (["claude", "codex"] as const).forEach((lead) => {
        const el = leadRefs.current[lead];
        if (el) el.style.opacity = "0";
      });
      SWARM_CUES.forEach((cue) => {
        const el = cueRefs.current[cue.id];
        if (el) el.style.opacity = "0";
        const path = tetherRefs.current[cue.id];
        if (path) path.style.opacity = "0";
      });
      return () => {
        ro.disconnect();
        window.removeEventListener("resize", measure);
      };
    }

    let rafId = 0;

    const tick = () => {
      const elapsed = performance.now() - startedAtRef.current;

      // Update leads (Claude & Codex)
      const leadPositions = {
        claude: getLeadState("claude", elapsed),
        codex: getLeadState("codex", elapsed),
      };

      (["claude", "codex"] as const).forEach((lead) => {
        const el = leadRefs.current[lead];
        const st = leadPositions[lead];
        if (el) {
          el.style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0)`;
          el.style.opacity = st.opacity.toFixed(3);
        }
        setStatus(leadStatusRefs.current[lead], st.opacity > 0.25 ? st.status : "");
      });

      // Update sub-agent swarm cues + spawn Bezier tethers
      SWARM_CUES.forEach((cue, cueIndex) => {
        const el = cueRefs.current[cue.id];
        const tether = tetherRefs.current[cue.id];
        const agent = AGENTS[cue.agent];
        const parentKey = agent.parent ?? "claude";
        const parentPos = leadPositions[parentKey];

        if (elapsed < cue.spawnAt || elapsed > cue.exitAt + 420) {
          if (el) el.style.opacity = "0";
          if (tether) tether.style.opacity = "0";
          return;
        }

        const rect =
          (cue.subTarget ? subRects.get(cue.subTarget) : undefined) ??
          sectionRects.get(cue.target);

        if (!rect) {
          if (el) el.style.opacity = "0";
          if (tether) tether.style.opacity = "0";
          return;
        }

        const launchDur = 460;
        const exitDur = 380;
        const totalActive = cue.exitAt - cue.spawnAt;

        let x = 0;
        let y = 0;
        let opacity = 1;
        let showStatus = false;

        if (elapsed < cue.spawnAt + launchDur) {
          // Fan out smoothly from parent lead (Claude or Codex) to first waypoint
          const raw = clamp01((elapsed - cue.spawnAt) / launchDur);
          const eased = easeOutQuint(raw);
          const targetX = rect.x + rect.w * cue.path[0][0];
          const targetY = rect.y + rect.h * cue.path[0][1];
          const bend = (cueIndex % 2 === 0 ? -1 : 1) * 42 * Math.sin(Math.PI * raw);

          x = lerp(parentPos.x, targetX, eased) + bend * 0.45;
          y = lerp(parentPos.y, targetY, eased) - Math.abs(bend) * 0.55;
          opacity = clamp01(raw * 2.2);
          showStatus = raw > 0.55;
        } else if (elapsed <= cue.exitAt) {
          // Glide through assigned waypoints inside target frame
          const workElapsed = elapsed - (cue.spawnAt + launchDur);
          const workDur = Math.max(1, totalActive - launchDur);
          const segCount = Math.max(1, cue.path.length - 1);
          const progress = clamp01(workElapsed / workDur);
          const scaled = progress * segCount;
          const idx = Math.min(segCount - 1, Math.floor(scaled));
          const localT = easeInOutCubic(scaled - idx);

          const p0 = cue.path[idx];
          const p1 = cue.path[Math.min(cue.path.length - 1, idx + 1)];
          const drift =
            Math.sin(elapsed * 0.0055 + cueIndex * 1.7) * 3;
          const driftY =
            Math.cos(elapsed * 0.0047 + cueIndex * 1.3) * 2.2;

          x = rect.x + rect.w * lerp(p0[0], p1[0], localT) + drift;
          y = rect.y + rect.h * lerp(p0[1], p1[1], localT) + driftY;
          opacity = 1;
          showStatus = true;
        } else {
          // Dart back softly toward parent & fade out
          const raw = clamp01((elapsed - cue.exitAt) / exitDur);
          const eased = easeInOutCubic(raw);
          const last = cue.path[cue.path.length - 1];
          const fromX = rect.x + rect.w * last[0];
          const fromY = rect.y + rect.h * last[1];

          x = lerp(fromX, parentPos.x, eased * 0.45);
          y = lerp(fromY, parentPos.y, eased * 0.45) - eased * 14;
          opacity = 1 - eased;
          showStatus = false;
        }

        if (el) {
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
          el.style.opacity = opacity.toFixed(3);
        }
        setStatus(cueStatusRefs.current[cue.id], showStatus ? cue.status : "");

        // Curved dashed spawn tether connecting parent lead -> sub-agent
        if (tether) {
          const tetherDur = cue.tetherMs ?? 600;
          const tElapsed = elapsed - cue.spawnAt;
          if (tElapsed >= 0 && tElapsed <= tetherDur) {
            const fade = Math.sin(clamp01(tElapsed / tetherDur) * Math.PI);
            const mx = (parentPos.x + x) * 0.5;
            const my =
              (parentPos.y + y) * 0.5 + (cueIndex % 2 === 0 ? -36 : 28);
            tether.setAttribute(
              "d",
              `M ${parentPos.x.toFixed(1)} ${parentPos.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`,
            );
            tether.style.opacity = (fade * 0.6).toFixed(3);
          } else {
            tether.style.opacity = "0";
          }
        }
      });

      if (elapsed < TOTAL_DURATION_MS + 100) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [containerRef, isPlaying, runId, startedAtRef]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-30"
    >
      {/* Curved dashed spawn tether lines thrown from Claude & Codex */}
      <svg
        ref={svgRef}
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      >
        {SWARM_CUES.map((cue) => {
          const agent = AGENTS[cue.agent];
          return (
            <path
              key={cue.id}
              ref={(node) => {
                tetherRefs.current[cue.id] = node;
              }}
              className="swarm-tether"
              fill="none"
              stroke={agent.color}
              strokeWidth="1.25"
              strokeLinecap="round"
              style={{ opacity: 0 }}
            />
          );
        })}
      </svg>

      {/* Sub-agent arrows */}
      {SWARM_CUES.map((cue) => (
        <FigmaCursor
          key={cue.id}
          agent={AGENTS[cue.agent]}
          ref={(node) => {
            cueRefs.current[cue.id] = node;
          }}
          statusRef={(node) => {
            cueStatusRefs.current[cue.id] = node;
          }}
        />
      ))}

      {/* Lead architects: Claude & Codex */}
      <FigmaCursor
        agent={AGENTS.claude}
        ref={(node) => {
          leadRefs.current.claude = node;
        }}
        statusRef={(node) => {
          leadStatusRefs.current.claude = node;
        }}
      />
      <FigmaCursor
        agent={AGENTS.codex}
        ref={(node) => {
          leadRefs.current.codex = node;
        }}
        statusRef={(node) => {
          leadStatusRefs.current.codex = node;
        }}
      />
    </div>
  );
}
