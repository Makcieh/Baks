import type { Metadata, Viewport } from "next";
import {
  Instrument_Sans,
  Plus_Jakarta_Sans,
  Spline_Sans_Mono,
} from "next/font/google";
import { DEFAULT_APP_CONFIG } from "@/config/app";
import { AppShell } from "@/components/app-shell";
import { Providers } from "@/components/providers";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument",
  display: "swap",
});

const splineSansMono = Spline_Sans_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-spline-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: `${DEFAULT_APP_CONFIG.appName} — Home Inventory & QR Storage`,
  description:
    "Personal QR storage and spatial home inventory tracker with interactive isometric room maps, offline caching, and printable sticker labels.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: DEFAULT_APP_CONFIG.appName,
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#F5F2EB",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${instrumentSans.variable} ${splineSansMono.variable}`}
    >
      <body className="min-h-dvh bg-linen text-ink antialiased">
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
