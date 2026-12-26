import type { Metadata } from "next";
import localFont from "next/font/local";
import DotImage from "@/components/swarm/DotImage";
import ReplayButton from "@/components/swarm/ReplayButton";
import SwarmHero from "@/components/swarm/SwarmHero";
import { profile, projects, skills, workExperiences } from "@/data/portfolio";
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

const firstSentence = (text: string) => text.split(/(?<=\.) /)[0];

export default function SwarmPage() {
  return (
    <main className={`${geistPixel.variable} swarm-root`}>
      <SwarmHero />

      <section aria-labelledby="work">
        <h2 id="work">Work</h2>
        <ul className="swarm-work">
          {projects.map((project) => {
            const body = (
              <>
                <DotImage src={project.photo} alt={`${project.title} preview`} />
                <h3>
                  {project.title}
                  {project.live && <span aria-hidden="true"> ↗</span>}
                </h3>
                <p>{firstSentence(project.description)}</p>
              </>
            );

            return (
              <li key={project.title}>
                {project.live ? (
                  <a href={project.live} target="_blank" rel="noopener noreferrer">
                    {body}
                  </a>
                ) : (
                  body
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="experience">
        <h2 id="experience">Experience</h2>
        <ol className="swarm-experience">
          {workExperiences.map((work) => (
            <li key={work.date}>
              <h3>{work.title}</h3>
              <p>{[work.company, work.date].filter(Boolean).join(", ")}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="stack">
        <h2 id="stack">Stack</h2>
        <ul className="swarm-stack">
          {skills.map((skill) => (
            <li key={skill.title}>{skill.title}</li>
          ))}
        </ul>
      </section>

      <footer className="swarm-footer">
        <p>{profile.availability.replaceAll("-", "\u2011")}</p>
        <a href={profile.links.email}>Email me</a>
        <ReplayButton />
      </footer>
    </main>
  );
}
