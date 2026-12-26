import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Next, Familjen_Grotesk } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getTranslations } from "next-intl/server";

import { ServiceWorker } from "@/components/nginyo/service-worker";

import "./globals.css";

const familjen = Familjen_Grotesk({
  variable: "--font-familjen",
  weight: ["600", "700"],
  subsets: ["latin"],
  display: "swap",
});

const atkinson = Atkinson_Hyperlegible_Next({
  variable: "--font-atkinson",
  weight: ["400", "600"],
  // next/font has no fallback metrics for this family yet
  adjustFontFallback: false,
  subsets: ["latin"],
  display: "swap",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Metadata");
  return {
    title: t("title"),
    description: t("description"),
    applicationName: "Nginyo",
    appleWebApp: { title: "Nginyo" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "light dark",
  // paper, light and dark (docs/05)
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F5FB" },
    { media: "(prefers-color-scheme: dark)", color: "#17111F" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-KE" className={`${familjen.variable} ${atkinson.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-paper font-sans text-body text-ink">
        <NextIntlClientProvider>
          <ServiceWorker>{children}</ServiceWorker>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
