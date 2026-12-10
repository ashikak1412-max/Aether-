import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AETHER",
  description: "Tasks, habits, training, nutrition, movement and notes — one calm, offline-ready place.",
  applicationName: "AETHER",
  appleWebApp: { capable: true, title: "AETHER", statusBarStyle: "black-translucent" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#121110",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "dark",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" data-surface="charcoal" data-text="md" suppressHydrationWarning>
      <body className="bg-bg text-ink antialiased">
        {children}
        <SpeedInsights />
      </body>
    </html>
  );
}
