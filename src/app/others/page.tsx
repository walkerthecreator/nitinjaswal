import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Cinema, { type Film } from "@/components/swarm/Cinema";
import { geistPixel } from "@/components/swarm/font";
import "@/components/swarm/swarm.css";

export const metadata: Metadata = {
  title: "Others · Nitin Jaswal",
  description: "The movies Nitin Jaswal watched in 2026, and earlier versions of this portfolio.",
  alternates: { canonical: "https://nitinjaswal.space/others" },
};

// Newest first. Posters are 2:3 and live in public/images/movies. The glow is a colour from the poster.
const movies: Film[] = [
  { title: "Avengers: Doomsday", by: "The Russo brothers", poster: "avengers-doomsday.jpg", glow: "#7fb04a" },
  { title: "I Play Rocky", by: "Peter Farrelly", poster: "play-rocky.jpg", glow: "#c9b39a" },
  { title: "Tony", by: "Matt Johnson", poster: "tony.jpg", glow: "#e8432a" },
  { title: "Obsession", by: "Curry Barker", poster: "obsession.jpg", glow: "#5c86c4" },
];

const versions = [
  {
    href: "/lab/mac",
    title: "The Mac",
    text: "An old computer on a desk, in 3D. Its desktop works.",
    photo: "/images/others/mac.jpg",
  },
  {
    href: "/space",
    title: "Space",
    text: "A rocket launch and a trip past four planets.",
    photo: "/images/others/space.jpg",
  },
  {
    href: "/classic",
    title: "Classic",
    text: "The earlier portfolio, with everything on one page.",
    photo: "/images/others/classic.jpg",
  },
];

export default function OthersPage() {
  return (
    <main className={`swarm-root ${geistPixel.variable}`} data-state="done">
      <h1>Others</h1>
      <p className="swarm-intro">What I get up to away from work, and earlier versions of this site.</p>

      <section aria-labelledby="movies">
        <div className="swarm-head">
          <h2 id="movies">Movies</h2>
          <p>Watched in 2026</p>
        </div>
        <Cinema films={movies} />
      </section>

      <section aria-labelledby="portfolios">
        <h2 id="portfolios">Portfolios</h2>
        <ul className="swarm-work">
          {versions.map(({ href, title, text, photo }) => (
            <li key={href}>
              <Link href={href}>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
                <Image src={photo} alt="" width={336} height={160} loading="eager" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
