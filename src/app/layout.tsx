import type { Metadata, Viewport } from "next";
import { PwaProvider } from "@/components/pwa-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

export const viewport: Viewport = {
  themeColor: "#0284c7",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "SPC Business — Income & Profit Tracker",
  description:
    "Multi-business income, expense, and partner profit-sharing dashboard powered by Next.js, Google Apps Script, and Google Sheets.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "SPC Business",
  },
  icons: {
    icon: [
      { url: `${basePath}/icons/icon-192.png`, sizes: "192x192", type: "image/png" },
      { url: `${basePath}/icons/icon-512.png`, sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: `${basePath}/icons/apple-touch-icon.png`, sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-background font-sans text-foreground">
        <PwaProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </PwaProvider>
      </body>
    </html>
  );
}
