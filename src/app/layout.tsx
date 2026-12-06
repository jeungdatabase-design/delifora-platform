import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaRegister from "./pwa-register";

export const metadata: Metadata = {
  title: "Delifora Platform",
  description: "Pusat kendali platform sekolah dan madrasah",
  applicationName: "Delifora",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Delifora",
    statusBarStyle: "default"
  },
  icons: {
    icon: [
      { url: "/icons/delifora.svg", type: "image/svg+xml" }
    ],
    shortcut: ["/icons/delifora.svg"],
    apple: [{ url: "/icons/delifora.svg", type: "image/svg+xml" }]
  }
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
