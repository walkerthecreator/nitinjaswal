import type { Metadata } from "next";
import DotHeading from "@/components/swarm/DotHeading";
import DotImage from "@/components/swarm/DotImage";
import ReplayButton from "@/components/swarm/ReplayButton";
import SwarmHero from "@/components/swarm/SwarmHero";
import { profile, projects, skills, workExperiences } from "@/data/portfolio";
import "./swarm.css";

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
    <main className="swarm-root">
      <SwarmHero />

      <p className="swarm-summary">{profile.summary}</p>

      <section aria-labelledby="work">
        <DotHeading id="work">Work</DotHeading>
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
        <DotHeading id="experience">Experience</DotHeading>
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
        <DotHeading id="stack">Stack</DotHeading>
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
