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

// Newest release first. Posters are 2:3 and live in public/images/movies. The glow is a colour from the poster.
const movies: Film[] = [
  { title: "Avengers: Doomsday", by: "The Russo brothers", poster: "avengers-doomsday.jpg", glow: "#7fb04a" },
  { title: "I Play Rocky", by: "Peter Farrelly", poster: "play-rocky.jpg", glow: "#c9b39a" },
  { title: "You Can See Everything", by: "Nathan Fielder and Lance Oppenheim", poster: "you-can-see-everything.jpg", glow: "#b9a37c" },
  { title: "Primetime", by: "Lance Oppenheim", poster: "primetime.jpg", glow: "#4b9ed5" },
  { title: "Tony", by: "Matt Johnson", poster: "tony.jpg", glow: "#e8432a" },
  { title: "Spider-Man: Brand New Day", by: "Destin Daniel Cretton", poster: "spider-man-brand-new-day.jpg", glow: "#d9573f" },
  { title: "The Odyssey", by: "Christopher Nolan", poster: "the-odyssey.jpg", glow: "#b9572c" },
  { title: "Backrooms", by: "Kane Parsons", poster: "backrooms.jpg", glow: "#b3a13a" },
  { title: "Obsession", by: "Curry Barker", poster: "obsession.jpg", glow: "#5c86c4" },
  { title: "Project Hail Mary", by: "Phil Lord and Christopher Miller", poster: "project-hail-mary.jpg", glow: "#dd7a3a" },
  { title: "Dhurandhar: The Revenge", by: "Aditya Dhar", poster: "dhurandhar-the-revenge.jpg", glow: "#c65a1c" },
  { title: "Marty Supreme", by: "Josh Safdie", poster: "marty-supreme.jpg", glow: "#b2b6b9" },
  { title: "Dune: Part Two", by: "Denis Villeneuve", poster: "dune-part-two.jpg", glow: "#e5a654" },
  { title: "Toy Story 4", by: "Josh Cooley", poster: "toy-story-4.jpg", glow: "#dcac21" },
  { title: "War Dogs", by: "Todd Phillips", poster: "war-dogs.jpg", glow: "#df3a99" },
  { title: "The Wolf of Wall Street", by: "Martin Scorsese", poster: "the-wolf-of-wall-street.jpg", glow: "#d9a514" },
  { title: "Her", by: "Spike Jonze", poster: "her.jpg", glow: "#d0213f" },
  { title: "The Place Beyond the Pines", by: "Derek Cianfrance", poster: "the-place-beyond-the-pines.jpg", glow: "#7f9a80" },
  { title: "Drive", by: "Nicolas Winding Refn", poster: "drive.jpg", glow: "#e8459a" },
  { title: "Toy Story 3", by: "Lee Unkrich", poster: "toy-story-3.jpg", glow: "#d4b355" },
  { title: "Superbad", by: "Greg Mottola", poster: "superbad.jpg", glow: "#c8261c" },
  { title: "Catch Me If You Can", by: "Steven Spielberg", poster: "catch-me-if-you-can.jpg", glow: "#198fd1" },
  { title: "Toy Story 2", by: "John Lasseter", poster: "toy-story-2.jpg", glow: "#d9b54b" },
  { title: "Good Will Hunting", by: "Gus Van Sant", poster: "good-will-hunting.jpg", glow: "#c7860d" },
  { title: "Toy Story", by: "John Lasseter", poster: "toy-story.jpg", glow: "#2f8cc8" },
  { title: "The Silence of the Lambs", by: "Jonathan Demme", poster: "the-silence-of-the-lambs.jpg", glow: "#c4532a" },
  { title: "Taxi Driver", by: "Martin Scorsese", poster: "taxi-driver.jpg", glow: "#baaf0c" },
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
      {/* The bar already says where you are, so the title is only for screen readers. */}
      <h1 className="sr-only">Others</h1>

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
