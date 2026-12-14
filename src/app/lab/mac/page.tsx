import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import MacExperience from "@/components/mac/MacExperience";
import "./mac.css";

export const metadata: Metadata = {
  title: "The machine · Nitin Jaswal",
  robots: { index: false, follow: false },
};

export default function MacPage() {
  return (
    <main className={`${GeistMono.variable} mac-root`}>
      <MacExperience />
    </main>
  );
}
