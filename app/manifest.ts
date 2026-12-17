import type { MetadataRoute } from "next";

// Installable PWA manifest. Colours are the light-mode paper and jacaranda
// tokens (docs/05). PNG icons for older iPhones come in Phase 7.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Nginyo Kenya",
    short_name: "Nginyo",
    description: "Meet real, verified people in Nairobi, Mombasa and Kisumu.",
    lang: "en-KE",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F5FB",
    theme_color: "#5B3E96",
    icons: [
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
