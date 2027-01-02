import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Project } from "@/data/portfolio";

type ProjectCardProps = {
  project: Project;
  index: number;
  accent: string;
  isRevealed: boolean;
  isBuilding: boolean;
  delayMs: number;
};

export default function ProjectCard({
  project,
  index,
  accent,
  isRevealed,
  isBuilding,
  delayMs,
}: ProjectCardProps) {
  const isWip = /in development/i.test(project.description);

  const thumbnail = (
    <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg bg-muted ring-1 ring-border/70 transition-shadow duration-300 group-hover:ring-foreground/20 dark:bg-stone-900 dark:ring-stone-800 dark:group-hover:ring-stone-700">
      {!isRevealed && <div className="swarm-skeleton-shimmer absolute inset-0" />}
      <Image
        src={project.photo}
        alt={`${project.title} preview`}
        fill
        sizes="(min-width: 640px) 320px, 100vw"
        className="object-cover object-left-top transition-all duration-500 ease-out group-hover:scale-[1.025]"
        style={{
          opacity: isRevealed ? 1 : 0,
          transform: isRevealed ? "scale(1.015)" : "scale(1.04)",
          transitionDelay: `${delayMs + 140}ms`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-lg ring-1 ring-inset ring-black/[0.04] dark:ring-white/[0.05]"
      />
    </div>
  );

  return (
    <article
      data-swarm-subtarget={`card-${index}`}
      className="group relative flex flex-col"
      style={{
        opacity: isRevealed ? 1 : 0,
        transform: isRevealed ? "translate3d(0, 0, 0)" : "translate3d(0, 12px, 0)",
        transition: isRevealed
          ? `opacity 520ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms, transform 560ms cubic-bezier(0.22, 1, 0.36, 1) ${delayMs}ms`
          : "none",
      }}
    >
      {/* Subtle Figma dashed outline while the swarm builds this item */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-2 rounded-xl border border-dashed transition-opacity duration-500"
        style={{
          borderColor: accent,
          opacity: isBuilding ? 0.65 : 0,
        }}
      />

      {project.live ? (
        <Link
          href={project.live}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${project.title}`}
          className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          {thumbnail}
        </Link>
      ) : (
        thumbnail
      )}

      <div className="mt-3 flex flex-1 flex-col">
        <div className="flex items-baseline justify-between gap-2">
          {project.live ? (
            <h3 className="text-[14px] font-medium leading-snug tracking-[-0.01em] text-foreground">
              <Link
                href={project.live}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 transition-colors hover:text-foreground/80"
              >
                <span>{project.title}</span>
                <ArrowUpRight
                  className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-foreground"
                  aria-hidden="true"
                />
              </Link>
            </h3>
          ) : (
            <h3 className="text-[14px] font-medium leading-snug tracking-[-0.01em] text-foreground">
              {project.title}
            </h3>
          )}

          {isWip && (
            <span className="shrink-0 font-mono text-[9.5px] text-muted-foreground/70">
              WIP
            </span>
          )}
        </div>

        <p className="mt-1 line-clamp-2 text-[12px] leading-[1.55] text-muted-foreground">
          {project.description}
        </p>

        <p className="mt-2 font-mono text-[10px] leading-snug text-muted-foreground/70">
          {project.tech.join(" · ")}
        </p>
      </div>
    </article>
  );
}
