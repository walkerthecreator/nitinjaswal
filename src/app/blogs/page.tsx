import type { Metadata } from "next";
import { geistPixel } from "@/components/swarm/font";
import "@/components/swarm/swarm.css";

export const metadata: Metadata = {
  title: "Blogs · Nitin Jaswal",
  description: "Writing by Nitin Jaswal, product engineer.",
  alternates: { canonical: "https://nitinjaswal.space/blogs" },
};

export default function BlogsPage() {
  return (
    <main className={`swarm-root ${geistPixel.variable}`} data-state="done">
      <h1>Blogs</h1>
      <p className="swarm-intro">Nothing published yet.</p>
    </main>
  );
}
