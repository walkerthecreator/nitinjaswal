/** @type {import('next').NextConfig} */
const nextConfig = {
  // 90 is for the movie posters, which are full of small type.
  images: { qualities: [75, 90] },

  async redirects() {
    // Temporary, so browsers don't remember them if a page comes back.
    return [
      // The human page used to live here.
      { source: "/swarm", destination: "/", permanent: false },
      // An early draft that stays in `next dev`.
      ...(process.env.NODE_ENV === "production" ? [{ source: "/lab", destination: "/", permanent: false }] : []),
    ];
  },
};

export default nextConfig;
