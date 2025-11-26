import { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin/", "/api/", "/_next/", "/checkout/success"],
    },
    sitemap: "https://s4s-merch.com/sitemap.xml",
  };
}