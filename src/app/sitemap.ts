import { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = "https://nitinjaswal.space";

  return [
    { path: "", priority: 1 },
    { path: "/agent", priority: 0.5 },
    { path: "/others", priority: 0.5 },
  ].map(({ path, priority }) => ({
    url: baseUrl + path,
    lastModified: new Date(),
    changeFrequency: "monthly",
    priority,
  }));
}
