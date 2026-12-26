"use client";

import { useEffect, useRef } from "react";
import { profile } from "@/data/portfolio";
import { AGENTS, SCREEN_COLS, SCREEN_ROWS, createBuild } from "./build";

const LABELS = { claude: "Claude", codex: "Codex", figma: "Figma" };

const links = [
  { label: "Email", href: profile.links.email },
  { label: "GitHub", href: profile.links.github },
  { label: "X", href: profile.links.x },
  { label: "Book a call", href: profile.links.calendar },
];

export const REPLAY = "swarm:replay";

export default function SwarmHero() {
  const heroRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    const find = (name: string) => hero.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
    const all = (name: string) => [...hero.querySelectorAll<HTMLElement>(`[data-part="${name}"]`)];

    const build = createBuild({
      hero,
      canvas: hero.querySelector("canvas")!,
      screen: find("screen"),
      frame: find("frame"),
      guide: find("guide"),
      role: find("role"),
      links: all("link"),
      cursors: all("cursor"),
    });
    window.addEventListener(REPLAY, build.play);
    return () => {
      window.removeEventListener(REPLAY, build.play);
      build.destroy();
    };
  }, []);

  return (
    <header
      ref={heroRef}
      className="swarm-hero"
      style={{ "--cols": SCREEN_COLS, "--rows": SCREEN_ROWS } as React.CSSProperties}
    >
      <h1>{profile.name}</h1>
      <div data-part="screen" className="swarm-screen" role="img" aria-label={`Portrait of ${profile.name}, drawn in dots`}>
        <div data-part="frame" className="swarm-frame" />
      </div>
      <p data-part="role" className="swarm-role">
        {profile.role}
      </p>
      <nav aria-label="Contact" className="swarm-links">
        {links.map(({ label, href }) => (
          <a
            key={label}
            data-part="link"
            href={href}
            {...(href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}
          >
            {label}
          </a>
        ))}
      </nav>

      <canvas aria-hidden="true" />
      <div data-part="guide" className="swarm-guide" />
      {AGENTS.map((agent) => (
        <div key={agent} data-part="cursor" className="swarm-cursor" data-agent={agent} aria-hidden="true">
          <svg width="18" height="20" viewBox="0 0 18 20">
            <path d="M1.5 1.5 16.5 8.2 9.8 10.6 6.6 17.5Z" fill="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
          </svg>
          <span>{LABELS[agent]}</span>
        </div>
      ))}
    </header>
  );
}
