import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import MacExperience from "@/components/mac/MacExperience";
import "./mac.css";

export const metadata: Metadata = {
  title: "The machine · Nitin Jaswal",
  robots: { index: false, follow: false },
};

// Edge to edge on phones: the scene runs under the notch, and the desktop keeps clear of it.
export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: "#e9ece8",
};

export default function MacPage() {
  return (
    <main className={`${GeistMono.variable} mac-root`}>
      <MacExperience />
    </main>
  );
}
