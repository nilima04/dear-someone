import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Dear Someone",
    short_name: "Dear Someone",
    description: "A one-time letter exchange. Everything opens February 14.",
    start_url: "/",
    display: "standalone",
    background_color: "#fbe3e7",
    theme_color: "#b0193f",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
