import type { MetadataRoute } from "next";

// Installable PWA manifest. Colours are the light-mode paper and jacaranda
// tokens (docs/05). iPhones use app/apple-icon.png instead.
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
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icons/maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
