import type { Metadata } from "next";
import {SITE_THEME_BOOTSTRAP} from "../lib/site-theme";
import {SiteThemeSync} from "../components/use-site-theme";
import "./globals.css";
import "./workspace-visuals.css";
import "./kinetic-interface.css";
import "./glass-sidebar.css";
import "./login-orbit.css";
import "./liquid-glass.css";
import "./performance-dashboard.css";
import "./chart-motion.css";
import "./theme-surface-pairs.css";
import "./login-scenes.css";

export const metadata: Metadata = {
  title: "TALAŞ · CNC Maliyet Atölyesi",
  description: "3B CNC maliyet hesabı, toplu STP/PDF teklifleri, firma kartları, kısmi sipariş ve fatura vade takibi.",
  applicationName: "TALAŞ",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html:SITE_THEME_BOOTSTRAP}} /></head>
      <body className="antialiased talas-liquid"><SiteThemeSync/>{children}</body>
    </html>
  );
}
