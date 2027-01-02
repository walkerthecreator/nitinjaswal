"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, FastForward, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { profile, projects, workExperiences } from "@/data/portfolio";
import {
  SECTION_TIMINGS,
  TOTAL_DURATION_MS,
  type SectionId,
  type SectionPhase,
} from "./agents";
import SectionFrame from "./SectionFrame";
import ProjectCard from "./ProjectCard";
import SwarmOverlay from "./SwarmOverlay";

type PhaseMap = Record<SectionId, SectionPhase>;

const WAITING_PHASES: PhaseMap = {
  hero: "waiting",
  about: "waiting",
  experience: "waiting",
  projects: "waiting",
  contact: "waiting",
};

const DONE_PHASES: PhaseMap = {
  hero: "done",
  about: "done",
  experience: "done",
  projects: "done",
  contact: "done",
};

const CONTACT_LINKS = [
  { label: "Email", href: profile.links.email, external: false },
  { label: "GitHub", href: profile.links.github, external: true },
  { label: "X / Twitter", href: profile.links.x, external: true },
  { label: "Book a call", href: profile.links.calendar, external: true },
];

const CARD_ACCENTS = ["#D97757", "#2F6FED", "#B84E32", "#10A37F"];

function isRevealed(phase: SectionPhase) {
  return phase === "building" || phase === "done";
}

function getRevealStyle(
  phase: SectionPhase,
  delayMs = 0,
  offsetY = 10,
): React.CSSProperties {
  const show = isRevealed(phase);
  return {
    opacity: show ? 1 : 0,
    transform: show ? "translate3d(0, 0, 0)" : `translate3d(0, ${offsetY}px, 0)`,
    transition: show
      ? `opacity 560ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, transform 620ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`
      : "none",
  };
}

export default function SwarmPortfolio() {
  const canvasRef = useRef<HTMLDivElement>(null);
  const startedAtRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);
  const progressRafRef = useRef<number>(0);
  const userScrolledRef = useRef<boolean>(false);

  const [phases, setPhases] = useState<PhaseMap>(WAITING_PHASES);
  const [isPlaying, setIsPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  const [runId, setRunId] = useState(1);

  const clearScheduled = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (progressRafRef.current) {
      cancelAnimationFrame(progressRafRef.current);
      progressRafRef.current = 0;
    }
  }, []);

  const skipToEnd = useCallback(() => {
    clearScheduled();
    setPhases(DONE_PHASES);
    setProgress(100);
    setIsPlaying(false);
  }, [clearScheduled]);

  const startSequence = useCallback(
    (scrollTop = false) => {
      clearScheduled();
      userScrolledRef.current = false;

      if (scrollTop) {
        window.scrollTo({ top: 0, behavior: "auto" });
      }

      setPhases(WAITING_PHASES);
      setProgress(0);
      setIsPlaying(true);
      startedAtRef.current = performance.now();
      setRunId((n) => n + 1);

      const schedule = (ms: number, fn: () => void) => {
        const id = window.setTimeout(fn, ms);
        timersRef.current.push(id);
      };

      SECTION_TIMINGS.forEach((section) => {
        schedule(section.frameAt, () => {
          setPhases((prev) => ({ ...prev, [section.id]: "framing" }));

          if (section.scrollAlign && !userScrolledRef.current) {
            const el = document.getElementById(`swarm-${section.id}`);
            el?.scrollIntoView({
              behavior: "smooth",
              block: section.scrollAlign,
            });
          }
        });

        schedule(section.buildAt, () => {
          setPhases((prev) => ({ ...prev, [section.id]: "building" }));
        });

        schedule(section.doneAt, () => {
          setPhases((prev) => ({ ...prev, [section.id]: "done" }));
        });
      });

      schedule(TOTAL_DURATION_MS, () => {
        setProgress(100);
        setIsPlaying(false);
      });

      let lastPct = -1;
      const updateProgress = () => {
        const elapsed = performance.now() - startedAtRef.current;
        const pct = Math.min(100, Math.round((elapsed / TOTAL_DURATION_MS) * 100));
        if (pct !== lastPct) {
          lastPct = pct;
          setProgress(pct);
        }
        if (elapsed < TOTAL_DURATION_MS) {
          progressRafRef.current = requestAnimationFrame(updateProgress);
        }
      };
      progressRafRef.current = requestAnimationFrame(updateProgress);
    },
    [clearScheduled],
  );

  // Start sequence on mount (respect prefers-reduced-motion)
  useEffect(() => {
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (prefersReduced) {
      skipToEnd();
      return;
    }

    startSequence(false);
    return clearScheduled;
  }, [clearScheduled, skipToEnd, startSequence]);

  // Immediately yield auto-scroll if the visitor interacts with scrolling
  useEffect(() => {
    if (!isPlaying) return;

    const markUserScrolled = () => {
      userScrolledRef.current = true;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp" ||
        e.key === "PageDown" ||
        e.key === "PageUp" ||
        e.key === "Home" ||
        e.key === "End" ||
        e.key === " "
      ) {
        userScrolledRef.current = true;
      }
    };

    window.addEventListener("wheel", markUserScrolled, { passive: true });
    window.addEventListener("touchmove", markUserScrolled, { passive: true });
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("wheel", markUserScrolled);
      window.removeEventListener("touchmove", markUserScrolled);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isPlaying]);

  const byId = Object.fromEntries(
    SECTION_TIMINGS.map((s) => [s.id, s]),
  ) as Record<SectionId, (typeof SECTION_TIMINGS)[number]>;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-background text-foreground dark:bg-stone-950 dark:text-stone-100">
      {/* Subtle Figma drafting dot-grid that softens cleanly once built */}
      <div
        aria-hidden="true"
        className="swarm-grid pointer-events-none fixed inset-0 z-0"
        style={{ opacity: isPlaying ? 0.95 : 0.24 }}
      />

      {/* Minimal sticky canvas chrome */}
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl dark:border-stone-800/70 dark:bg-stone-950/80">
        <div className="mx-auto flex h-11 max-w-[780px] items-center justify-between gap-4 px-5 sm:px-8">
          <div className="flex min-w-0 items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border border-border bg-muted/60 text-[9px] font-semibold text-foreground dark:border-stone-800 dark:bg-stone-900">
              N
            </span>
            <span className="truncate text-foreground/90">portfolio.fig</span>
            <span className="hidden text-muted-foreground/50 sm:inline">/</span>
            <span className="hidden truncate text-muted-foreground/80 sm:inline">
              {isPlaying ? "Live canvas" : "Ready"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {/* Lead agent avatar stack: Claude Code & Codex */}
            <div
              className="flex -space-x-1.5"
              title="Collaborating agents: Claude Code & Codex"
              aria-hidden="true"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-background bg-stone-100 shadow-sm dark:border-stone-950 dark:bg-stone-900">
                <Image
                  src="/icons/claude-code.svg"
                  alt=""
                  width={13}
                  height={13}
                  className="h-[13px] w-[13px] object-contain"
                />
              </span>
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-background shadow-sm dark:border-stone-950"
                style={{ backgroundColor: "#2F6FED" }}
              >
                <Image
                  src="/icons/codex_dark.svg"
                  alt=""
                  width={13}
                  height={13}
                  className="h-[13px] w-[13px] object-contain"
                />
              </span>
            </div>

            {isPlaying ? (
              <div className="flex items-center gap-2 rounded-full border border-border bg-background/95 px-2.5 py-1 font-mono text-[10.5px] text-muted-foreground shadow-sm dark:border-stone-800 dark:bg-stone-900/90">
                <span className="relative flex h-1.5 w-1.5 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/70" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </span>
                <span className="hidden sm:inline">Building</span>
                <span className="tabular-nums text-foreground">{progress}%</span>
                <span
                  aria-hidden="true"
                  className="hidden h-1 w-10 overflow-hidden rounded-full bg-muted sm:block"
                >
                  <span
                    className="block h-full rounded-full transition-all duration-150"
                    style={{
                      width: `${progress}%`,
                      background: "linear-gradient(90deg, #D97757, #2F6FED)",
                    }}
                  />
                </span>
                <button
                  type="button"
                  onClick={skipToEnd}
                  className="inline-flex items-center gap-1 rounded-full border border-border/80 bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-foreground transition-colors hover:bg-muted dark:border-stone-700 dark:bg-stone-800 dark:hover:bg-stone-700"
                >
                  <FastForward className="h-2.5 w-2.5" aria-hidden="true" />
                  Skip
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => startSequence(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/95 px-2.5 py-1 font-mono text-[10.5px] font-medium text-foreground shadow-sm transition-colors hover:bg-muted dark:border-stone-800 dark:bg-stone-900/90 dark:hover:bg-stone-800"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                Replay
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Canvas wrapper anchoring both the portfolio DOM and the absolute cursor swarm */}
      <main
        ref={canvasRef}
        className="relative z-10 mx-auto max-w-[720px] px-6 pb-32 pt-14 sm:px-10 sm:pt-20"
      >
        <SwarmOverlay
          containerRef={canvasRef}
          runId={runId}
          isPlaying={isPlaying}
          startedAtRef={startedAtRef}
        />

        <div className="space-y-16 sm:space-y-20">
          {/* 1. HERO */}
          <SectionFrame
            id="hero"
            label={byId.hero.frameLabel}
            accent={byId.hero.accent}
            phase={phases.hero}
          >
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1
                  className="font-display text-2xl font-medium tracking-[-0.03em] text-foreground sm:text-[28px]"
                  style={getRevealStyle(phases.hero, 40, 12)}
                >
                  {profile.name}
                  {phases.hero === "building" && (
                    <span
                      aria-hidden="true"
                      className="swarm-caret"
                      style={{ backgroundColor: "#D97757" }}
                    />
                  )}
                </h1>
                <p
                  className="mt-1.5 text-[14.5px] text-muted-foreground"
                  style={getRevealStyle(phases.hero, 170, 8)}
                >
                  {profile.role}
                </p>
              </div>

              <nav
                aria-label="Quick contact links"
                className="flex flex-wrap gap-x-4 gap-y-2 text-[12.5px] text-muted-foreground"
                style={getRevealStyle(phases.hero, 380, 6)}
              >
                {CONTACT_LINKS.map((link) => (
                  <Link
                    key={link.label}
                    href={link.href}
                    target={link.external ? "_blank" : undefined}
                    rel={link.external ? "noopener noreferrer" : undefined}
                    className="border-b border-border pb-0.5 transition-colors hover:border-foreground hover:text-foreground dark:border-stone-800 dark:hover:border-stone-200"
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>
          </SectionFrame>

          {/* 2. ABOUT */}
          <SectionFrame
            id="about"
            label={byId.about.frameLabel}
            accent={byId.about.accent}
            phase={phases.about}
          >
            <div className="space-y-4">
              <h2
                className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground"
                style={getRevealStyle(phases.about, 0, 6)}
              >
                About
              </h2>
              <p
                className="max-w-[60ch] text-[15px] leading-[1.72] text-foreground/90"
                style={getRevealStyle(phases.about, 120, 10)}
              >
                {profile.summary}
                {phases.about === "building" && (
                  <span
                    aria-hidden="true"
                    className="swarm-caret"
                    style={{ backgroundColor: "#2F6FED" }}
                  />
                )}
              </p>
              <p
                className="text-[12.5px] text-muted-foreground"
                style={getRevealStyle(phases.about, 280, 8)}
              >
                Focus: {profile.focus}
              </p>
            </div>
          </SectionFrame>

          {/* 3. EXPERIENCE */}
          <SectionFrame
            id="experience"
            label={byId.experience.frameLabel}
            accent={byId.experience.accent}
            phase={phases.experience}
          >
            <div>
              <div
                className="mb-5 flex items-baseline justify-between gap-4"
                style={getRevealStyle(phases.experience, 0, 6)}
              >
                <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Experience
                </h2>
                <span className="font-mono text-[10.5px] text-muted-foreground/75">
                  {workExperiences.length} roles
                </span>
              </div>

              <ol className="divide-y divide-border/80 border-t border-border/80 dark:divide-stone-800/80 dark:border-stone-800/80">
                {workExperiences.map((work, idx) => {
                  const isPresent = /present/i.test(work.date);
                  return (
                    <li
                      key={`${work.title}-${work.date}`}
                      className="py-5 first:pt-4 last:pb-1"
                      style={getRevealStyle(phases.experience, 90 + idx * 140, 10)}
                    >
                      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
                        <div className="flex min-w-0 items-center gap-2">
                          <h3 className="text-[14px] font-medium leading-snug text-foreground">
                            {work.title}
                          </h3>
                          {isPresent && (
                            <span
                              className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500"
                              aria-hidden="true"
                            />
                          )}
                          {work.company && (
                            <span className="hidden truncate text-[12.5px] text-muted-foreground sm:inline">
                              · {work.company}
                            </span>
                          )}
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {work.date}
                        </span>
                      </div>

                      {work.company && (
                        <p className="mt-0.5 text-[12px] text-muted-foreground sm:hidden">
                          {work.company}
                        </p>
                      )}

                      {work.points && work.points.length > 0 && (
                        <ul className="mt-2.5 space-y-1.5 text-[13px] leading-[1.6] text-muted-foreground">
                          {work.points.map((point) => (
                            <li key={point} className="flex gap-2.5">
                              <span
                                aria-hidden="true"
                                className="mt-[9px] h-1 w-1 shrink-0 rounded-full bg-muted-foreground/45"
                              />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  );
                })}
              </ol>
            </div>
          </SectionFrame>

          {/* 4. PROJECTS (Minimal 2×2 thumbnail grid) */}
          <SectionFrame
            id="projects"
            label={byId.projects.frameLabel}
            accent={byId.projects.accent}
            phase={phases.projects}
          >
            <div>
              <div
                className="mb-6 flex items-baseline justify-between gap-4"
                style={getRevealStyle(phases.projects, 0, 6)}
              >
                <h2 className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                  Selected Work
                </h2>
                <span className="font-mono text-[10.5px] text-muted-foreground/75">
                  {projects.length} projects
                </span>
              </div>

              <div className="grid grid-cols-1 gap-x-6 gap-y-9 sm:grid-cols-2">
                {projects.map((project, idx) => (
                  <ProjectCard
                    key={project.title}
                    project={project}
                    index={idx}
                    accent={CARD_ACCENTS[idx % CARD_ACCENTS.length]}
                    isRevealed={isRevealed(phases.projects)}
                    isBuilding={phases.projects === "building"}
                    delayMs={120 + idx * 170}
                  />
                ))}
              </div>
            </div>
          </SectionFrame>

          {/* 5. CONTACT / FOOTER */}
          <SectionFrame
            id="contact"
            label={byId.contact.frameLabel}
            accent={byId.contact.accent}
            phase={phases.contact}
          >
            <footer className="border-t border-border pt-10 dark:border-stone-800">
              <div
                className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"
                style={getRevealStyle(phases.contact, 60, 10)}
              >
                <div>
                  <h2 className="font-display text-lg font-medium tracking-[-0.02em] text-foreground">
                    Have something interesting in mind?
                  </h2>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    {profile.availability}
                  </p>
                </div>

                <Link
                  href={profile.links.email}
                  className="inline-flex w-fit items-center gap-1.5 rounded-full bg-foreground px-4 py-2 text-[12px] font-medium text-background transition-opacity hover:opacity-90 dark:bg-stone-100 dark:text-stone-950"
                >
                  Start a conversation
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div
                className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border/60 pt-5 text-[11.5px] text-muted-foreground dark:border-stone-800/70"
                style={getRevealStyle(phases.contact, 220, 6)}
              >
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {CONTACT_LINKS.map((link) => (
                    <Link
                      key={link.label}
                      href={link.href}
                      target={link.external ? "_blank" : undefined}
                      rel={link.external ? "noopener noreferrer" : undefined}
                      className="transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </Link>
                  ))}
                </div>

                <p className="flex items-center gap-1.5 font-mono text-[10.5px] text-muted-foreground/80">
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: "#D97757" }}
                    aria-hidden="true"
                  />
                  <span>Claude</span>
                  <span>+</span>
                  <span
                    className="inline-block h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: "#2F6FED" }}
                    aria-hidden="true"
                  />
                  <span>Codex</span>
                </p>
              </div>
            </footer>
          </SectionFrame>
        </div>
      </main>
    </div>
  );
}
