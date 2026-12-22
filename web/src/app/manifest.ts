import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Plant Care",
    short_name: "Plant Care",
    description: "Moisture, light and watering advice for your houseplants",
    start_url: "/",
    display: "standalone",
    // look-ok: Manifest kennt keine CSS-Variablen; Wert = --m-paper
    background_color: "#fbfbf9",
    theme_color: "#fbfbf9",
    lang: "de",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
