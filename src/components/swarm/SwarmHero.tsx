"use client";

import { Fragment, useEffect, useRef } from "react";
import { profile } from "@/data/portfolio";
import { AGENTS, createBuild } from "./build";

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

    const name = find("name");
    let build: ReturnType<typeof createBuild> | undefined;
    let gone = false;
    const replay = () => build?.play();

    // The name is built from the letters themselves, so its typeface has to be there first.
    const { fontWeight, fontFamily } = getComputedStyle(name);
    const font = document.fonts.load(`${fontWeight} 32px ${fontFamily}`, profile.name).catch(() => {});
    const patience = new Promise((resolve) => setTimeout(resolve, 1500));
    Promise.race([font, patience]).then(() => {
      if (gone) return;
      build = createBuild({
        hero,
        canvas: hero.querySelector("canvas")!,
        lockup: find("lockup"),
        avatar: find("avatar"),
        name,
        role: find("role"),
        words: all("word"),
        links: all("link"),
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
    <header ref={heroRef} className="swarm-hero">
      <div data-part="lockup" className="swarm-lockup">
        <div data-part="avatar" className="swarm-avatar" role="img" aria-label={`${profile.name} against the sun, drawn in dots`} />
        <div>
          <h1 data-part="name">{profile.name}</h1>
          <p data-part="role">{profile.role}</p>
        </div>
      </div>
      <p className="swarm-summary">
        {profile.summary.split(" ").map((word, i) => (
          <Fragment key={i}>
            <span data-part="word">{word}</span>{" "}
          </Fragment>
        ))}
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

      <div data-part="frame" className="swarm-frame" />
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
