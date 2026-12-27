import type { Metadata } from "next";
import localFont from "next/font/local";
import Image from "next/image";
import { Fragment } from "react";
import CareerLine from "@/components/swarm/CareerLine";
import Contributions from "@/components/swarm/Contributions";
import FlipClock from "@/components/swarm/FlipClock";
import ReplayButton from "@/components/swarm/ReplayButton";
import SwarmStage from "@/components/swarm/SwarmStage";
import { profile, projects, skills, workExperiences } from "@/data/portfolio";
import { getContributions } from "@/lib/github";
import "./swarm.css";

const geistPixel = localFont({
  src: "../../components/swarm/fonts/GeistPixel-Square.woff2",
  variable: "--font-geist-pixel",
  weight: "500",
});

export const metadata: Metadata = {
  title: "Nitin Jaswal · Swarm",
  description: "The portfolio of Nitin Jaswal, product engineer, put together in dots by Claude, Codex and Figma.",
  alternates: {
    canonical: "https://nitinjaswal.space/swarm",
  },
};

const links = [
  { label: "Email", href: profile.links.email },
  { label: "GitHub", href: profile.links.github },
  { label: "X", href: profile.links.x },
  { label: "Book a call", href: profile.links.calendar },
];

const blackLogos = new Set(["next-mark.svg", "langchain.svg", "expressjs.svg", "vercel-mark.svg", "codex.svg"]);

function Tool({ icon, title }: { icon: string; title: string }) {
  return (
    <span className="swarm-tool">
      <Image src={`/${icon}`} alt="" width={16} height={16} data-black={blackLogos.has(icon) || undefined} />
      {title}
    </span>
  );
}

// The sentence names these, so the list under it leaves them out.
const named = new Set(["TypeScript", "Next.js", "PostgreSQL"]);
const otherTools = [
  ...skills.filter(({ title }) => !named.has(title)),
  { icon: "expressjs.svg", title: "Express" },
  { icon: "mongodb.svg", title: "MongoDB" },
  { icon: "vercel-mark.svg", title: "Vercel" },
  { icon: "figma.svg", title: "Figma" },
  { icon: "claude-code.svg", title: "Claude Code" },
  { icon: "codex.svg", title: "Codex" },
];

const outside = { target: "_blank", rel: "noopener noreferrer" };
const firstSentence = (text: string) => text.split(/(?<=\.) /)[0];
// The kind of work goes beside the role, so the title is only the role.
const jobs = workExperiences.map(({ title, company, date, summary, details, tools }) => {
  const role = title.replace(/^Freelance | Intern$/g, "");
  const place = company ?? (title.startsWith("Freelance") ? "Freelance" : "Internship");
  const years = [...new Set(date.match(/\d{4}|Present/g))].join(" – ").replace("Present", "Now");
  return { date, years, role, place, summary, details, tools };
});

export default async function SwarmPage() {
  const now = Date.now();
  const days = await getContributions();

  return (
    <SwarmStage className={geistPixel.variable}>
      <header>
        <div className="swarm-top">
          <div data-part="lockup" className="swarm-lockup">
            <div
              data-part="avatar"
              className="swarm-avatar"
              role="img"
              aria-label={`${profile.name} against the sun, drawn in dots`}
            />
            <div>
              <h1 data-part="name">{profile.name}</h1>
              <p data-part="role">{profile.role}</p>
            </div>
          </div>
          <FlipClock data-part="extra" className="swarm-clock" renderedAt={now} />
        </div>
        <CareerLine renderedAt={now} />
        <p className="swarm-summary">
          {profile.summary.split(" ").map((word, i) => (
            <Fragment key={i}>
              <span data-part="word">{word}</span>{" "}
            </Fragment>
          ))}
        </p>
        <nav aria-label="Contact" className="swarm-links">
          {links.map(({ label, href }) => (
            <a key={label} data-part="link" href={href} {...(href.startsWith("http") && outside)}>
              {label}
            </a>
          ))}
        </nav>
      </header>

      <section aria-labelledby="work">
        <h2 id="work" data-part="block">
          Work
        </h2>
        <ul className="swarm-work">
          {projects.map((project) => {
            const body = (
              <>
                <div>
                  <h3>
                    {project.title}
                    {project.live && <span aria-hidden="true"> ↗</span>}
                  </h3>
                  <p>{firstSentence(project.description)}</p>
                </div>
                <Image src={project.photo} alt="" width={336} height={160} loading="eager" />
              </>
            );

            return (
              <li key={project.title} data-part="block">
                {project.live ? (
                  <a href={project.live} {...outside}>
                    {body}
                  </a>
                ) : (
                  <div>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {days.length > 0 && (
        <section aria-labelledby="contributions">
          <Contributions days={days} />
        </section>
      )}

      <section aria-labelledby="experience">
        <h2 id="experience" data-part="block">
          Experience
        </h2>
        <ol className="swarm-experience">
          {jobs.map(({ date, years, role, place, summary, details, tools }) => (
            <li key={date} data-part="block">
              <p className="swarm-years">{years}</p>
              <h3>
                {role} <span>{place}</span>
              </h3>
              <p className="swarm-built">{summary}</p>
              {details && <p>{details}</p>}
              {tools && <p className="swarm-tools">{tools.join(", ")}</p>}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="stack">
        <h2 id="stack" data-part="block">
          Stack
        </h2>
        <div data-part="block" className="swarm-stack">
          <p>
            I pick tools to fit the problem. Lately that&rsquo;s <Tool icon="typescript.svg" title="TypeScript" />,{" "}
            <Tool icon="python.svg" title="Python" />, <Tool icon="next-mark.svg" title="Next.js" /> and{" "}
            <Tool icon="postgresql.svg" title="Postgres" />.
          </p>
          <ul>
            {otherTools.map((tool) => (
              <li key={tool.title}>
                <Tool {...tool} />
              </li>
            ))}
          </ul>
        </div>
      </section>

      <footer data-part="block">
        <p>{profile.availability}</p>
        <ReplayButton />
      </footer>
    </SwarmStage>
  );
}
