import type { Metadata } from "next";
import Link from "next/link";
import ShaderBanner from "@/components/lab/ShaderBanner";
import { profile, projects } from "@/data/portfolio";

export const metadata: Metadata = {
  title: "Lab · Nitin Jaswal",
  robots: { index: false, follow: false },
};

const elsewhere = [
  { label: "GitHub", href: profile.links.github },
  { label: "X", href: profile.links.x },
  { label: "Email", href: profile.links.email },
  { label: "Book a call", href: profile.links.calendar },
];

export default function Lab() {
  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[560px] px-6 pb-32 pt-[12vh]">
        <ShaderBanner />

        <header className="mt-12">
          <h1 className="text-[15px] font-medium">{profile.name}</h1>
          <p className="text-[15px] text-muted-foreground">{profile.role}</p>
        </header>

        <p className="mt-8 text-[15px] leading-7 text-foreground/80">{profile.summary}</p>

        <section className="mt-14">
          <h2 className="mb-3 text-[13px] text-muted-foreground">Work</h2>
          <ul>
            {projects.map((project) => {
              const rowClass = "group flex items-baseline justify-between gap-6 border-b border-border py-3 text-[15px]";
              const row = (
                <>
                  <span>
                    {project.title}
                    {project.live && (
                      <span className="ml-1.5 text-muted-foreground transition-colors group-hover:text-foreground">↗</span>
                    )}
                  </span>
                  <span className="truncate text-[13px] text-muted-foreground">{project.tech.slice(0, 2).join(", ")}</span>
                </>
              );

              return (
                <li key={project.title}>
                  {project.live ? (
                    <Link href={project.live} target="_blank" rel="noopener noreferrer" className={rowClass}>
                      {row}
                    </Link>
                  ) : (
                    <div className={rowClass}>{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-14">
          <h2 className="mb-3 text-[13px] text-muted-foreground">Elsewhere</h2>
          <p className="flex flex-wrap gap-x-5 gap-y-2 text-[15px]">
            {elsewhere.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                target={link.href.startsWith("http") ? "_blank" : undefined}
                rel={link.href.startsWith("http") ? "noopener noreferrer" : undefined}
                className="underline decoration-border underline-offset-4 transition-colors hover:decoration-foreground"
              >
                {link.label}
              </Link>
            ))}
          </p>
        </section>
      </div>
    </main>
  );
}
