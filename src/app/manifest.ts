import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Prayer Warrior",
    short_name: "Prayer Warrior",
    description:
      "A reverent Catholic prayer companion. Daily Mass readings, Liturgy of the Hours, the Holy Rosary, and more.",
    id: "/",
    start_url: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF6EA",
    theme_color: "#FAF6EA",
    // Android/Chrome requires both a 192px and a 512px icon to offer "Install
    // app". The maskable ones drop the ruled border, so Android can cut the icon to
    // its own shape without clipping it; the one-colour one is for themed icons.
    // The first two are made in icon.tsx, the Android shapes in icon-shapes/. (iOS
    // uses /apple-icon.)
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-shapes/maskable-192", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-shapes/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/icon-shapes/mono-512", sizes: "512x512", type: "image/png", purpose: "monochrome" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
