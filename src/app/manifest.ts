import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Moottorihuolto",
    short_name: "Huolto",
    start_url: "/",
    display: "standalone",
    background_color: "#f4f4f2",
    theme_color: "#c8102e",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
