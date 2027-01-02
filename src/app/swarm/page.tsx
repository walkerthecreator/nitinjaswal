import type { Metadata } from "next";
import { Averia_Serif_Libre } from "next/font/google";
import SwarmPortfolio from "@/components/swarm/SwarmPortfolio";
import "./swarm.css";

const averiaSerifLibre = Averia_Serif_Libre({
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  style: ["normal", "italic"],
  variable: "--font-averia",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Swarm · Nitin Jaswal",
  description:
    "A minimal portfolio assembled live on a Figma-style canvas by Claude, Codex, and a collaborative swarm of agents.",
  robots: { index: false, follow: false },
};

export default function SwarmPage() {
  return (
    <div className={`${averiaSerifLibre.variable} swarm-font`}>
      <SwarmPortfolio />
    </div>
  );
}
