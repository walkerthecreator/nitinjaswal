import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import MacExperience from "@/components/mac/MacExperience";
import "./mac.css";

// In production this page is the homepage (see next.config.mjs), so it keeps the site's own
// title and stays indexable.
export const metadata: Metadata =
  process.env.NODE_ENV === "production"
    ? {}
    : {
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
