import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/app-shell";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: {
    default: "Dokter Repo — Your AI Repository Engineer",
    template: "%s | Dokter Repo",
  },
  description: "A GitHub-native AI repository engineer with bring-your-own-key provider support.",
  applicationName: "Dokter Repo",
  openGraph: {
    title: "Dokter Repo — Your AI Repository Engineer",
    description: "Understand your repository. Work with your AI. Stay in control.",
    siteName: "Dokter Repo",
    type: "website",
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "Dokter Repo" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Dokter Repo — Your AI Repository Engineer",
    description: "An AI engineer for GitHub repositories with bring-your-own-key provider support.",
    images: ["/opengraph-image.png"],
  },
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#090b12",
  colorScheme: "dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppShell>{children}</AppShell>
        <Analytics />
      </body>
    </html>
  );
}

