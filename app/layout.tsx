import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./brand-theme.css";
import "./motion.css";
import "./mio-banner.css";
import "./premium.css";
import "./calendar-motion.css";
import "./workspace-ux.css";
import "./task-ux.css";
import "./mail-family.css";
import "./mio-character.css";
import "./mio-companion.css";
import "./calendar-light.css";
import "./enterprise.css";
import "./interface-polish.css";
import "./overlay-polish.css";
import "./dropdown-polish.css";
import "./disclosure-polish.css";
import "./onboarding.css";
import "./business-entry.css";
import "./workspace-premium.css";
import "../components/calendar-premium.css";
import "./glass-material.css";
import "./workspace-glass.css";
import "./sidebar-dock.css";
import "./language.css";
import "./abyss-dark.css";
import "./system.css";
import "./today.css";
import "./ui-transitions.css";
import "./animated-rim.css";
import "./mio-prompt.css";
import "./workspace-search.css";
import {LanguageProvider} from "@/components/language-provider";
import {getServerI18n} from "@/lib/i18n-server";
import {SiteMotion} from "@/components/site-motion";
import {AppearanceProvider} from "@/components/appearance";

export const viewport: Viewport = {width:'device-width',initialScale:1,themeColor:'#0755d8'};

export async function generateMetadata():Promise<Metadata>{
 const {t}=await getServerI18n();
 return {
  title: t("Tymio — Votre quotidien, enfin organisé.","Tymio — Your day, brought together."),
  description: t("Un calendrier intelligent pour vos rendez-vous, vos tâches et vos projets partagés.","A smart calendar for your appointments, tasks and shared projects."),
  openGraph: {title: t("Tymio — Votre quotidien, enfin organisé.","Tymio — Your day, brought together."), description: t("Calendrier, tâches et documents dans un espace personnel.","Your calendar, tasks and documents in one personal workspace.")},
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Tymio", statusBarStyle: "default" },
  icons: {
    icon: "/tymio-logo.png",
    shortcut: "/tymio-logo.png",
    apple: "/tymio-logo.png",
  },
};
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const {locale}=await getServerI18n();
  return (
    <html lang={locale} suppressHydrationWarning>
      <body className="antialiased"><LanguageProvider initialLocale={locale}><AppearanceProvider><SiteMotion/>{children}</AppearanceProvider></LanguageProvider></body>
    </html>
  );
}
