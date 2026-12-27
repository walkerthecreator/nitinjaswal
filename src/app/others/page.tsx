import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { geistPixel } from "@/components/swarm/font";
import "@/components/swarm/swarm.css";

export const metadata: Metadata = {
  title: "Others · Nitin Jaswal",
  description: "Other versions of Nitin Jaswal's portfolio: a Mac you can use, a trip through space, and the classic page.",
  alternates: { canonical: "https://nitinjaswal.space/others" },
};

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
      <p className="swarm-intro">The same portfolio, built in other ways.</p>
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
    </main>
  );
}
