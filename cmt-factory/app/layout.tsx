import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { I18nProvider } from "@/components/i18n-provider";
import { Toaster } from "@/components/ui/sonner";
import { ServiceWorkerRegister } from "@/components/pwa/service-worker-register";
import { getI18n, getLocale } from "@/lib/i18n/server";
import "./globals.css";

// next/font downloads these at BUILD time and self-hosts them — no runtime CDN calls.
// IBM Plex: an industrial sans with true tabular figures, made for dense operational screens.
const plexSans = IBM_Plex_Sans({
  variable: "--font-sans", // globals.css @theme maps --font-sans to this
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.common.brand,
    description: t.common.tagline,
    applicationName: "KSG Factory",
    // The manifest link is added automatically from app/manifest.ts, the icons from
    // app/favicon.ico and app/apple-icon.png.
    appleWebApp: { capable: true, title: "KSG Factory", statusBarStyle: "default" },
    formatDetection: { telephone: false },
  };
}

// Phones render at device width; pinch-zoom stays enabled for accessibility.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#172f58",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  return (
    // Font variables live on <html>: globals.css applies `font-sans` to the html element.
    <html lang={locale} className={`${plexSans.variable} ${plexMono.variable}`}>
      <body className="antialiased">
        <I18nProvider locale={locale}>
          {children}
          <Toaster />
        </I18nProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
