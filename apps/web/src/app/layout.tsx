import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale } from "@/i18n/server";
import { DEFAULT_THEME, themeCss } from "@/spaces/themes";
import { SiteNav } from "./site-nav";

export const metadata: Metadata = {
  title: "Areopagus",
  description: "A European network of real people.",
  robots: { index: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <head>
        <link rel="preconnect" href="https://fonts.bunny.net" />
        <link
          href="https://fonts.bunny.net/css?family=unbounded:800|golos-text:400,600"
          rel="stylesheet"
        />
        {/* The colours of the site as named values, so that a capsule can wear another look. */}
        <style>{`${themeCss(DEFAULT_THEME)}a{color:inherit}`}</style>
      </head>
      <body
        style={{
          margin: 0,
          background: "var(--bg)",
          color: "var(--ink)",
          fontFamily: "'Golos Text', system-ui, sans-serif",
        }}
      >
        <SiteNav />
        {children}
      </body>
    </html>
  );
}
