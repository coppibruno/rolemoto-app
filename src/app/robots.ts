import type { MetadataRoute } from "next";

const SITE = "https://www.rolemoto.com.br";

/**
 * O rastreio fica liberado (o Google precisa dos arquivos de `/_next` para
 * renderizar a landing). As telas do app pedem login e levam `noindex` no
 * layout de `(app)`; aqui só fecho a API e a área de admin.
 */
const robots = (): MetadataRoute.Robots => ({
  rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin"] }],
  sitemap: `${SITE}/sitemap.xml`,
  host: SITE,
});

export default robots;
