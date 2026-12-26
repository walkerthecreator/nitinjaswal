"use client";

import { useEffect, useRef } from "react";
import { AGENTS, createBuild } from "./build";

const LABELS = { claude: "Claude", codex: "Codex", figma: "Figma" };

export const REPLAY = "swarm:replay";

// The page itself, plus the agents that put it together. Whatever they place is marked data-part.
export default function SwarmStage({ className, children }: { className: string; children: React.ReactNode }) {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const find = (name: string) => root.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
    const all = (name: string) => [...root.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)];

    const name = find("name");
    let build: ReturnType<typeof createBuild> | undefined;
    let gone = false;
    const replay = () => build?.play();

    // The name is built from the letters themselves, so its typeface has to be there first.
    const { fontWeight, fontFamily } = getComputedStyle(name);
    const font = document.fonts.load(`${fontWeight} 32px ${fontFamily}`, name.textContent ?? "").catch(() => {});
    const patience = new Promise((resolve) => setTimeout(resolve, 1500));
    Promise.race([font, patience]).then(() => {
      if (gone) return;
      build = createBuild({
        root,
        canvas: root.querySelector<HTMLCanvasElement>(":scope > canvas")!,
        lockup: find("lockup"),
        avatar: find("avatar"),
        name,
        role: find("role"),
        words: all("word"),
        links: all("link"),
        blocks: all("block"),
        frame: find("frame"),
        guide: find("guide"),
        cursors: all("cursor"),
      });
    });
    window.addEventListener(REPLAY, replay);
    return () => {
      gone = true;
      window.removeEventListener(REPLAY, replay);
      build?.destroy();
    };
  }, []);

  return (
    <main ref={rootRef} className={`swarm-root ${className}`}>
      {children}

      <div data-part="frame" aria-hidden="true" className="swarm-frame" />
      <canvas aria-hidden="true" />
      <div data-part="guide" aria-hidden="true" className="swarm-guide" />
      {AGENTS.map((agent) => (
        <div key={agent} data-part="cursor" className="swarm-cursor" data-agent={agent} aria-hidden="true">
          <svg width="18" height="20" viewBox="0 0 18 20">
            <path d="M1.5 1.5 16.5 8.2 9.8 10.6 6.6 17.5Z" fill="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          <span>{LABELS[agent]}</span>
        </div>
      ))}
    </main>
  );
}
