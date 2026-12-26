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

const outside = { target: "_blank", rel: "noopener noreferrer" };
const firstSentence = (text: string) => text.split(/(?<=\.) /)[0];
// "September 2024 - March 2025" to "Sep 2024 – Mar 2025"
const shortDate = (date: string) => date.replace(/([A-Z][a-z]{2})[a-z]*(?= \d)/g, "$1").replace(" - ", " – ");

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
          {workExperiences.map((work) => (
            <li key={work.date} data-part="block">
              <div>
                <h3>{work.title}</h3>
                {work.company && <p>{work.company}</p>}
              </div>
              <p>{shortDate(work.date)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="stack">
        <h2 id="stack" data-part="block">
          Stack
        </h2>
        <p data-part="block" className="swarm-stack">
          {skills.map((skill) => skill.title).join(", ")}
        </p>
      </section>

      <footer data-part="block">
        <p>{profile.availability}</p>
        <ReplayButton />
      </footer>
    </SwarmStage>
  );
}
