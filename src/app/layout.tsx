import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import Nav from "@/components/Nav";
import { Analytics } from "@vercel/analytics/react";

const themeScript = `
  try {
    const storedTheme = localStorage.getItem("portfolio-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.classList.toggle("dark", storedTheme ? storedTheme === "dark" : prefersDark);
  } catch (_) {}
`;

export const metadata: Metadata = {
  metadataBase: new URL("https://nitinjaswal.space"),
  title: "Nitin Jaswal",
  description: "Portfolio of Nitin Jaswal, a product engineer building durable software products.",
  keywords: ["Nitin Jaswal", "Product Engineer", "Software Engineer", "Portfolio"],
  authors: [{ name: "Nitin Jaswal" }],
  creator: "Nitin Jaswal",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://nitinjaswal.space",
    siteName: "Nitin Jaswal",
    title: "Nitin Jaswal - Product Engineer",
    description: "Portfolio of Nitin Jaswal, a product engineer building durable software products.",
    images: [
      {
        url: "/images/nitin.jpg",
        width: 1200,
        height: 630,
        alt: "Nitin Jaswal - Product Engineer",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Nitin Jaswal - Product Engineer",
    description: "Portfolio of Nitin Jaswal, a product engineer building durable software products.",
    images: ["/images/nitin.jpg"],
    creator: "@nitinjaswal",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  alternates: {
    canonical: "https://nitinjaswal.space",
    types: {
      "text/plain": "https://nitinjaswal.space/llms.txt",
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className={`${GeistSans.className} ${GeistSans.variable} bg-background text-foreground text-sm`}>
        {/* The live site has one version, so there is nothing to switch between. */}
        {process.env.NODE_ENV !== "production" && <Nav />}
        {children}
        <Analytics/>
        </body>
    </html>
  );
}
