import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import RocketHero from "@/components/space/RocketHero";
import SpaceJourney from "@/components/space/SpaceJourney";
import BlackHoleFooter from "@/components/space/BlackHoleFooter";
import "./space.css";

export const metadata: Metadata = {
  title: "Nitin Jaswal · Space",
  description: "The portfolio of Nitin Jaswal, product engineer, told as a rocket launch and a trip past four planets.",
  alternates: {
    canonical: "https://nitinjaswal.space/space",
  },
};

export default function SpacePage() {
  return (
    <main className={`${GeistMono.variable} space-root bg-[#111111] text-white`}>
      <RocketHero />
      <SpaceJourney />
      <BlackHoleFooter />
    </main>
  );
}
