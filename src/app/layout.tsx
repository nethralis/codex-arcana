import type { Metadata, Viewport } from "next";
import { Cinzel, Inter, JetBrains_Mono } from "next/font/google";
import { TooltipPreferencesProvider } from "@/components/ui/tooltip-preferences-provider";
import { Toaster } from "@/components/ui/sonner";
import { PwaRegister } from "@/components/pwa/pwa-register";
import { RecoveryHashRedirect } from "@/components/auth/recovery-hash-redirect";
import { SystemUpdateBanner } from "@/components/system/system-update-banner";
import "./globals.css";

const displaySerif = Cinzel({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-serif-display",
  display: "swap",
});

const sansUi = Inter({
  subsets: ["latin"],
  variable: "--font-sans-ui",
  display: "swap",
});

const monoTech = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono-tech",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Codex Arcana — D&D Companion",
    template: "%s · Codex Arcana",
  },
  applicationName: "Codex Arcana",
  description:
    "Pendamping Tabletop RPG D&D 5e untuk Pemain & Dungeon Master — karakter, campaign, panduan cerita interaktif, dadu, pertarungan live, peta atlas, dan jurnal.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Codex Arcana",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#0D0F12",
  colorScheme: "dark",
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
      lang="id"
      className={`dark ${displaySerif.variable} ${sansUi.variable} ${monoTech.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh bg-abyss text-parchment antialiased selection:bg-gold/25 selection:text-parchment">
        <TooltipPreferencesProvider>
          <RecoveryHashRedirect />
          <SystemUpdateBanner />
          <PwaRegister />
          {children}
          <Toaster position="top-right" closeButton />
        </TooltipPreferencesProvider>
      </body>
    </html>
  );
}
