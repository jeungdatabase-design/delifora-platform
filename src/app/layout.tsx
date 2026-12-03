import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Delifora Platform",
  description: "Pusat kendali platform sekolah dan madrasah"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}