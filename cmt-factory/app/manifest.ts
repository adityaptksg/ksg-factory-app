import type { MetadataRoute } from "next";

/**
 * Web app manifest, served at /manifest.webmanifest. Lets Android, iOS, Windows and macOS
 * install the app with its own icon, opening in a standalone window without browser bars.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "KSG Factory",
    short_name: "KSG Factory",
    description: "PT KSG CMT factory management: orders, production, resources and finance.",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f2f4f7",
    theme_color: "#172f58",
    lang: "en",
    categories: ["business", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
