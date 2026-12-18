import { type MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Yappr — AI Speaking Coach",
    short_name: "Yappr",
    description:
      "Pick a real-life situation, have the conversation out loud, and get instant fluency, grammar, clarity, and filler-word feedback.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFB0CE",
    theme_color: "#FFB0CE",
    icons: [
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
