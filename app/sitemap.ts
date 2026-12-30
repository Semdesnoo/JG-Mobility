import type { MetadataRoute } from "next";
import { getAutos } from "@/lib/autos-db";
import { blogPosts } from "@/lib/blog";
import { paden } from "@/lib/site/inhoud";
import { SITE, pad, teKoop } from "@/lib/site/render";

export const revalidate = 300;

/** Alleen een datum als we die echt weten: een sitemap die altijd "vandaag" zegt, negeert Google. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const blog = new Map(blogPosts.map((b) => [`/blog/${b.slug}`, b.date]));
  return [
    ...paden.map((p) => ({ url: SITE + (p === "/" ? "" : p), ...(blog.has(p) ? { lastModified: blog.get(p) } : {}) })),
    ...teKoop(await getAutos()).map((a) => ({ url: SITE + pad(a), ...(a.toegevoegd_op ? { lastModified: a.toegevoegd_op } : {}) })),
  ];
}
