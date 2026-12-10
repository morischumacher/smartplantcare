import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Plant Care",
    short_name: "Plant Care",
    description: "Feuchte, Licht und Gießempfehlungen für deine Zimmerpflanzen",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f6f1",
    theme_color: "#276b41",
    lang: "de",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
