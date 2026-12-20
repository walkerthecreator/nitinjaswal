"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { profile, projects, skills, workExperiences } from "@/data/portfolio";
import { cn } from "@/lib/utils";
import { mountPlanetJourney } from "./planet-journey";

const mono = "font-[family-name:var(--re-mono)]";

const contactLinks = [
  { label: "Email", value: profile.links.email.replace("mailto:", ""), href: profile.links.email },
  { label: "GitHub", value: "walkerthecreator", href: profile.links.github },
  { label: "X", value: "@nitinjaswal26", href: profile.links.x },
  { label: "Book a call", value: "30 min on cal.com", href: profile.links.calendar },
];

const stops = ["Experience", "Projects", "Stack", "Contact"];
const planetLabels = ["Experience", "Projects", "Tech stack", "Contact"];

function PlanetHeader({ id, no, name, note }: { id: string; no: string; name: string; note: string }) {
  return (
    <header className="mb-6 md:mb-8">
      <p className={cn(mono, "text-[10px] uppercase tracking-[0.22em] text-white/45")}>
        Planet {no} · {note}
      </p>
      <h2 id={id} className="mt-2 text-[1.9rem] font-normal leading-[0.95] tracking-[-0.03em] md:mt-3 md:text-[clamp(2rem,4vw,3.2rem)]">
        {name}
      </h2>
    </header>
  );
}

export default function SpaceJourney() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const sectionRefs = useRef<HTMLElement[]>([]);
  const transferRefs = useRef<HTMLDivElement[]>([]);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    if (!sceneRef.current || !introRef.current) return;
    return mountPlanetJourney(sceneRef.current, introRef.current, sectionRefs.current, transferRefs.current, setActive, planetLabels);
  }, []);

  const sectionRef = (i: number) => (node: HTMLElement | null) => {
    if (node) sectionRefs.current[i] = node;
  };

  const transfer = (i: number) => (
    <div
      ref={(node) => {
        if (node) transferRefs.current[i] = node;
      }}
      aria-hidden="true"
      className="h-[70svh] md:h-[85vh]"
    />
  );

  const stop = (i: number, id: string, header: ReactNode, children: ReactNode, className?: string) => (
    // Each section's height is the scroll distance for one orbit, so short sections need a floor
    // or the rocket whips around the planet in a flick.
    <section
      ref={sectionRef(i)}
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn("relative min-h-[90svh] px-5 sm:px-10 md:min-h-[150vh]", className)}
    >
      <div className="mx-auto max-w-[1400px] pb-10 pt-6 md:pb-0 md:pt-[22vh]">
        <div
          className={cn(
            "w-full max-w-[34rem] transition-[opacity,transform] duration-700 ease-out",
            active === i ? "translate-y-0 opacity-100" : "translate-y-3 opacity-40 md:translate-y-6 md:opacity-0",
          )}
        >
          {header}
          {children}
        </div>
      </div>
    </section>
  );

  return (
    <div className="relative bg-[#111111] text-white">
      <div
        ref={sceneRef}
        className="pointer-events-none sticky top-0 z-10 h-[46svh] overflow-hidden bg-[#111111] md:z-0 md:-mb-[100svh] md:h-[100svh] md:bg-transparent"
      >
        <div className="absolute inset-x-0 bottom-0 z-10 h-10 bg-gradient-to-b from-transparent to-[#111111] md:hidden" />
        <div
          className={cn(
            mono,
            "absolute inset-x-0 bottom-3 z-10 flex justify-center gap-3 text-[10px] uppercase tracking-[0.18em] transition-opacity duration-500 md:hidden",
            active < 0 && "opacity-0",
          )}
        >
          {stops.map((name, i) => (
            <span key={name} className={cn("transition-colors duration-500", active === i ? "text-white" : "text-white/25")}>
              {String(i + 1).padStart(2, "0")}
              {active === i && <span className="ml-1.5">{name}</span>}
            </span>
          ))}
        </div>
      </div>

      <div ref={introRef} aria-hidden="true" className="flex h-[60svh] items-start justify-center pt-10 md:h-[90vh] md:pt-0">
        <p className={cn(mono, "text-[10px] uppercase tracking-[0.22em] text-white/30 md:hidden")}>Entering orbit · 4 planets ↓</p>
      </div>

      {stop(
        0,
        "experience",
        <PlanetHeader id="experience-title" no="01" name="Experience" note="Ringed world" />,
        <ol className="divide-y divide-white/10">
          {workExperiences.map((work) => (
            <li key={`${work.title}-${work.date}`} className="py-5 first:pt-0">
              <p className="text-[15px] font-medium leading-snug">{work.title}</p>
              <p className={cn(mono, "mt-1.5 text-[11px] text-white/45")}>
                {work.date}
                {work.company && <span className="text-white/35"> · {work.company}</span>}
              </p>
              {work.points && (
                <ul className="mt-3 space-y-2 text-[13.5px] leading-relaxed text-white/60">
                  {work.points.map((point) => (
                    <li key={point} className="relative pl-4 before:absolute before:left-0 before:top-[0.65em] before:h-px before:w-2 before:bg-white/40">
                      {point}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>,
      )}
      {transfer(0)}

      {stop(
        1,
        "projects",
        <PlanetHeader id="projects-title" no="02" name="Projects" note="Cratered moonworld" />,
        <ul className="divide-y divide-white/10">
          {projects.map((project) => (
            <li key={project.title} className="py-6 first:pt-0">
              <Image
                src={project.photo}
                alt={`${project.title} screenshot`}
                width={1280}
                height={720}
                sizes="100vw"
                className="mb-4 aspect-[16/9] w-full rounded-lg border border-white/10 object-cover object-top opacity-80 grayscale md:hidden"
              />
              <div className="md:grid md:grid-cols-[120px_minmax(0,1fr)] md:gap-5">
                <Image
                  src={project.photo}
                  alt=""
                  width={240}
                  height={180}
                  sizes="120px"
                  className="hidden aspect-[4/3] w-full rounded-md border border-white/10 object-cover object-top opacity-80 grayscale md:block"
                />
                <div className="min-w-0">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-[16px] font-medium">{project.title}</p>
                    {!project.live && (
                      <span className={cn(mono, "shrink-0 text-[10px] uppercase tracking-[0.14em] text-white/35")}>In progress</span>
                    )}
                  </div>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-white/60">{project.description}</p>
                  <p className={cn(mono, "mt-3 text-[10px] uppercase leading-relaxed tracking-[0.14em] text-white/40")}>
                    {project.tech.join(" · ")}
                  </p>
                  {project.live && (
                    <a
                      href={project.live}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        mono,
                        "mt-4 inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/20 px-4 text-[11px] uppercase tracking-[0.14em] text-white/80 transition-colors hover:border-white/60 hover:text-white",
                      )}
                    >
                      Visit project <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>,
      )}
      {transfer(1)}

      {stop(
        2,
        "stack",
        <PlanetHeader id="stack-title" no="03" name="Working stack" note="Banded giant" />,
        <>
          <p className="max-w-md text-[14px] leading-relaxed text-white/65">
            The stack isn&apos;t a limitation anymore. I pick up whatever a product needs. These are the tools I&apos;ve matured
            with and work in every day.
          </p>
          <ul className="mt-7 grid grid-cols-3 border-l border-t border-white/10 sm:grid-cols-4">
            {skills.map((skill) => (
              <li key={skill.title} className="flex flex-col items-center gap-3 border-b border-r border-white/10 px-2 py-5">
                <Image
                  src={`/${skill.icon}`}
                  alt=""
                  width={22}
                  height={22}
                  className="h-[22px] w-[22px] object-contain opacity-80 brightness-0 invert"
                />
                <span className={cn(mono, "text-center text-[10px] uppercase leading-snug tracking-[0.12em] text-white/55")}>
                  {skill.title}
                </span>
              </li>
            ))}
          </ul>
        </>,
      )}
      {transfer(2)}

      {stop(
        3,
        "contact",
        <PlanetHeader id="contact-title" no="04" name="Open a channel" note="Relay beacon" />,
        <>
          <p className="max-w-md text-[14px] leading-relaxed text-white/65">{profile.availability}</p>
          <ul className="mt-6 divide-y divide-white/10 border-y border-white/10">
            {contactLinks.map((contact) => {
              const external = contact.href.startsWith("http");
              return (
                <li key={contact.label}>
                  <a
                    href={contact.href}
                    target={external ? "_blank" : undefined}
                    rel={external ? "noopener noreferrer" : undefined}
                    className="flex min-h-[52px] items-center justify-between gap-4 text-white/75 transition-colors hover:text-white"
                  >
                    <span className={cn(mono, "text-[10px] uppercase tracking-[0.18em] text-white/40")}>{contact.label}</span>
                    <span className="flex min-w-0 items-center gap-1.5 truncate text-[14px]">
                      {contact.value} <ArrowUpRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        </>,
        "pb-28 md:min-h-[130vh]",
      )}
    </div>
  );
}
