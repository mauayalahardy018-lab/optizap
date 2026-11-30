import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Optizap · Visión OptiGold",
    short_name: "Optizap",
    lang: "es-MX",
    start_url: "/",
    display: "standalone",
    theme_color: "#075985",
    background_color: "#ffffff",
    icons: [
      { src: "/optizap-192.png", sizes: "192x192", type: "image/png" },
      { src: "/optizap-512.png", sizes: "512x512", type: "image/png" },
      { src: "/optizap.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
