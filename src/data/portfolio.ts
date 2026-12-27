export type WorkExperience = {
  title: string;
  date: string;
  company?: string;
  summary: string;
  details?: string;
  tools?: string[];
  points?: string[];
};

export type Project = {
  title: string;
  photo: string;
  description: string;
  tech: string[];
  live?: string;
};

export const profile = {
  name: "Nitin Jaswal",
  role: "Product Engineer",
  summary:
    "I design and ship durable software products, owning architecture, product decisions, and delivery from first principles through production. My current focus is web platforms, apps, and applied AI.",
  availability:
    "Open to contract, collaborative, and full-time opportunities.",
  focus: "Product engineering across web, apps, and applied AI.",
  links: {
    email: "mailto:nitinjaswal2616@gmail.com",
    github: "https://github.com/walkerthecreator",
    x: "https://x.com/nitinjaswal26",
    calendar: "https://cal.com/nitinjaswal/30min",
  },
};

export const skills = [
  { icon: "typescript.svg", title: "TypeScript" },
  { icon: "langchain.svg", title: "LangChain" },
  { icon: "next.svg", title: "Next.js" },
  { icon: "react.svg", title: "React / React Native" },
  { icon: "redux.svg", title: "Redux" },
  { icon: "tailwindcss.svg", title: "Tailwind CSS" },
  { icon: "nodejs.svg", title: "Node.js" },
  { icon: "sst.svg", title: "SST" },
  { icon: "redis.svg", title: "Redis" },
  { icon: "docker.svg", title: "Docker" },
  { icon: "postgresql.svg", title: "PostgreSQL" },
  { icon: "git.svg", title: "Git" },
];

export const workExperiences: WorkExperience[] = [
  {
    title: "Contract Product Engineer",
    date: "March 2025 - Present",
    summary: "A catalog enrichment platform for B2B companies",
    details:
      "We help companies fix their catalogs and manage them easily. I built the enrichment pipelines, MCP tools and plugins, so agents can work on the catalog too.",
    points: [
      "Building a catalog enrichment platform for B2B companies.",
      "Built enrichment pipelines that fix catalogs and make them easier to manage.",
      "Built MCP tools and plugins so agents can work on the catalog too.",
    ],
  },
  {
    title: "Full Stack Engineer",
    date: "September 2024 - March 2025",
    company: "Blockchain startup",
    summary: "A white-label product for offsetting carbon emissions",
    details:
      "Clients could put their own name on it and plug it into what they already had. Updates arrived in real time through webhooks and callbacks, on a system designed with rate limiting, caching, and autoscaling.",
    points: [
      "Developed a whitelabel solution for offsetting carbon emissions with seamless integrations.",
      "Enabled real-time updates through configurable webhooks and callback mechanisms.",
      "Architected rate limiting, caching, and autoscaling mechanisms.",
    ],
  },
  {
    title: "Full Stack Engineer",
    date: "June 2023 - June 2024",
    company: "Service-based company",
    summary: "An image annotation tool for New Holland tractors",
    details:
      "People drew and labelled right on top of the photo, in the browser. Also helped build a real-time monitoring system over WebSockets.",
    tools: ["Node.js", "MySQL", "Fabric.js", "WebSockets"],
    points: [
      "Built an image annotation tool for creating tractor annotations for New Holland.",
      "Used Node.js, MySQL, and Fabric.js as the core technology stack.",
      "Helped build and integrate a real-time monitoring system with Node.js and WebSockets.",
    ],
  },
  {
    title: "Frontend Developer Intern",
    date: "January 2023 - June 2023",
    summary: "New interfaces for client web applications",
    points: [
      "Revamped interfaces and improved user experience across client web applications.",
      "Contributed to applications using JavaScript, jQuery, CSS, HTML, and MySQL.",
      "Implemented backend functionality with Node.js and Express.js.",
    ],
  },
  {
    title: "Contract Frontend Developer",
    date: "June 2022 - November 2023",
    summary: "Client work, alongside the internship and first job",
  },
];

export const projects: Project[] = [
  {
    title: "Fleet",
    photo: "/images/fleet.png",
    live: "https://fleet.nitinjaswal.space",
    description:
      "A Mac menu bar app that tells you when an AI coding agent is waiting on you. One click takes you to it, and nothing leaves your Mac.",
    tech: ["Swift", "SwiftUI", "AppKit"],
  },
  {
    title: "Peek",
    photo: "/images/peek.png",
    description:
      "A Chrome extension that interviews you inside LeetCode. It watches you code, asks follow-up questions, and writes you a debrief when the round ends.",
    tech: ["TypeScript", "Next.js", "PostgreSQL"],
  },
  {
    title: "Fuse",
    photo: "/images/fuse.png",
    live: "https://www.npmjs.com/package/fuse-dev",
    description:
      "A terminal app where two AI models, like Claude and Codex, debate your task. A neutral judge settles it, and you get one plan to approve.",
    tech: ["TypeScript", "Node.js", "Ink"],
  },
];

export function getAgentMarkdown() {
  const experience = workExperiences
    .map((work) => {
      const heading = `### ${work.title}`;
      const details = [work.company, work.date].filter(Boolean).join(" | ");
      const points = work.points?.map((point) => `- ${point}`).join("\n");

      return [heading, details, points].filter(Boolean).join("\n");
    })
    .join("\n\n");

  const projectList = projects
    .map((project) =>
      [
        `### ${project.title}`,
        `- Summary: ${project.description}`,
        `- Stack: ${project.tech.join(", ")}`,
        project.live ? `- Live: ${project.live}` : "- Status: No public URL available",
      ].join("\n"),
    )
    .join("\n\n");

  return `# ${profile.name}

> Canonical, text-first portfolio for AI agents and low-bandwidth clients.

## Profile

- Role: ${profile.role}
- Summary: ${profile.summary}
- Availability: ${profile.availability}
- Current focus: ${profile.focus}

## Skills

${skills.map((skill) => `- ${skill.title}`).join("\n")}

## Experience

${experience}

## Projects

${projectList}

## Contact

- Email: ${profile.links.email.replace("mailto:", "")}
- GitHub: ${profile.links.github}
- X / Twitter: ${profile.links.x}
- Schedule: ${profile.links.calendar}

## Canonical pages

- Portfolio: https://nitinjaswal.space
`;
}
