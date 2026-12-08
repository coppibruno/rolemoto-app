import type { MetadataRoute } from "next";

const SITE = "https://www.rolemoto.com.br";

/** Convites de evento e rolê entram numa segunda etapa. */
const sitemap = (): MetadataRoute.Sitemap => [
  { url: `${SITE}/`, changeFrequency: "weekly", priority: 1 },
  { url: `${SITE}/privacidade`, changeFrequency: "yearly", priority: 0.2 },
];

export default sitemap;
