// The live site shows a single version of the portfolio: the Mac. Every version, and the nav
// that switches between them, stays available in `next dev`.
const isProduction = process.env.NODE_ENV === "production";
const LIVE_VERSION = "/lab/mac";
const HIDDEN = ["/agent", "/others", "/classic", "/lab", LIVE_VERSION];
// The human page used to live here.
const MOVED = { source: "/swarm", destination: "/", permanent: false };

/** @type {import('next').NextConfig} */
const nextConfig = {
  // 90 is for the movie posters, which are full of small type.
  images: { qualities: [75, 90] },

  async rewrites() {
    if (!isProduction) return [];
    // Before files, so it wins over the human portfolio at app/page.tsx.
    return { beforeFiles: [{ source: "/", destination: LIVE_VERSION }] };
  },

  async redirects() {
    if (!isProduction) return [MOVED];
    // Temporary, so browsers don't remember them if a version comes back.
    return [
      MOVED,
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
