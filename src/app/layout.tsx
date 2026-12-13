import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "still. — curated wallpaper archive",
  description:
    "A quiet, high-resolution curated wallpaper archive with balanced masonry browsing and instant full-res downloads.",
};

export const viewport: Viewport = {
  themeColor: "#080809",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#080809] text-[#ededef] antialiased">
        {children}
      </body>
    </html>
  );
}
