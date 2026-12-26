import type { MetadataRoute } from "next";
import { DEFAULT_APP_CONFIG } from "@/config/app";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: DEFAULT_APP_CONFIG.appName,
    short_name: DEFAULT_APP_CONFIG.appName,
    start_url: "/",
    display: "standalone",
    background_color: "#edf1e6",
    theme_color: "#edf1e6",
    icons: [192, 512].map(size => ({
      src: `/icons/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png",
    })),
  };
}
