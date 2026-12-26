// The live site shows a single version of the portfolio: the Mac. Every version, and the nav
// that switches between them, stays available in `next dev`.
const isProduction = process.env.NODE_ENV === "production";
// Vercel's branch previews are production builds too, but they show every version by its own path.
const isPreview = process.env.VERCEL_ENV === "preview";
const LIVE_VERSION = "/lab/mac";
const HIDDEN = ["/agent", "/lab", "/swarm", LIVE_VERSION];

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    if (!isProduction) return [];
    // Before files, so it wins over the human portfolio at app/page.tsx.
    return { beforeFiles: [{ source: "/", destination: LIVE_VERSION }] };
  },

  async redirects() {
    if (!isProduction || isPreview) return [];
    // Temporary, so browsers don't remember them if a version comes back.
    return [
      ...HIDDEN.map((source) => ({ source, destination: "/", permanent: false })),
      {
        source: "/space",
        // Voyager, the Mac's browser, shows this page in an iframe, so it still loads there.
        missing: [{ type: "header", key: "sec-fetch-dest", value: "iframe" }],
        destination: "/",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
