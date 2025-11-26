import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CartProvider } from "./context/CartContext";
import Navigation from "./components/Navigation";
import GoogleAnalyticsWrapper from "./components/GoogleAnalyticsWrapper";
import EnhancedErrorBoundary from "./components/EnhancedErrorBoundary";
import AdminLink from "./components/AdminLink";
import ScrollToTop from "./components/ScrollToTop";
import { Analytics } from "@vercel/analytics/react";
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});
export const metadata: Metadata = {
  metadataBase: new URL("https://s4s-merch.com"),
  title: {
    default: "S4S Merch Shop | Студентський Мерч КШЕ | Students for Students",
    template: "%s | S4S Merch Shop",
  },
  description:
    "Неофіційний мерч магазин S4S для студентів КШЕ. Стильні футболки Students for Students з символікою факультетів EBD, BE, SEBA, PS, AI, LAW, AM, CS. Якісний український мерч для студентської спільноти.",
  keywords: [
    "s4s",
    "merch",
    "KSE",
    "КШЕ",
    "s4s merch",
    "мерч s4s",
    "футболка s4s",
    "студентський мерч",
    "мерч kse",
    "футболки для студентів",
    "KSE студенти",
    "s4s shop",
    "студентська футболка",
    "EBD merch",
    "BE merch",
    "SEBA merch",
    "PS merch",
    "AI merch",
    "LAW merch",
    "AM merch",
    "CS merch",
    "київська школа економіки мерч",
    "students for students",
    "ukrainian students merch",
  ],
  authors: [{ name: "S4S Team", url: "https://s4s-merch.com" }],
  creator: "S4S Students for Students",
  publisher: "S4S Merch Shop",
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "uk_UA",
    alternateLocale: ["en_US", "ru_RU"],
    url: "https://s4s-merch.com",
    siteName: "S4S Merch Shop",
    title: "S4S Merch Shop | Students for Students",
    description:
      "Стильний мерч S4S для студентів Київської Школи Економіки. Футболки, худі та аксесуари з символікою факультетів. Якісна продукція від студентів для студентів.",
    images: [
      {
        url: "https://s4s-merch.com/logo.jpg",
        width: 1200,
        height: 630,
        alt: "S4S Merch Shop - Students for Students",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "S4S Merch Shop | Students for Students",
    description:
      "Неофіційний мерч S4S для студентів КШЕ. Стильні футболки з символікою факультетів.",
    images: ["https://s4s-merch.com/logo.jpg"],
    site: "@s4s_merch",
  },
  alternates: {
    canonical: "https://s4s-merch.com",
    languages: {
      "uk-UA": "https://s4s-merch.com",
      "en-US": "https://s4s-merch.com/en",
    },
  },
  category: "E-commerce",
  classification: "Student Merchandise Store",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "32x32" },
      { url: "/logo.jpg", sizes: "32x32", type: "image/jpeg" },
      { url: "/logo.jpg", sizes: "16x16", type: "image/jpeg" },
    ],
    apple: [{ url: "/logo.jpg", sizes: "180x180", type: "image/jpeg" }],
    shortcut: "/favicon.ico",
  },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION,
  },
  other: {
    "msapplication-TileColor": "#0a174e",
    "theme-color": "#0a174e",
  },
};
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uk">
      <head>
        <GoogleAnalyticsWrapper />
        <link rel="icon" href="/favicon.ico" sizes="32x32" />
        <link rel="icon" href="/logo.jpg" type="image/jpeg" sizes="32x32" />
        <link rel="apple-touch-icon" href="/logo.jpg" />
        <link rel="shortcut icon" href="/favicon.ico" />
        <meta name="theme-color" content="#0a174e" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="S4S Merch" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="msapplication-TileColor" content="#0a174e" />
        <meta name="msapplication-config" content="/browserconfig.xml" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              name: "S4S Merch Shop",
              alternateName: "Students for Students Merch",
              url: "https://s4s-merch.com",
              logo: "https://s4s-merch.com/logo.jpg",
              contactPoint: {
                "@type": "ContactPoint",
                telephone: "+380-XX-XXX-XXXX",
                contactType: "Customer Service",
                availableLanguage: ["Ukrainian", "English"],
              },
              sameAs: [
                "https://t.me/S4Smerch",
                "https://instagram.com/s4s_merch",
              ],
              description: "Student merchandise store for KSE students",
              foundingDate: "2024",
              address: {
                "@type": "PostalAddress",
                addressLocality: "Kyiv",
                addressCountry: "Ukraine",
              },
              hasOfferCatalog: {
                "@type": "OfferCatalog",
                name: "Student Merchandise",
                itemListElement: [
                  {
                    "@type": "Offer",
                    itemOffered: {
                      "@type": "Product",
                      name: "S4S T-shirts",
                    },
                  },
                ],
              },
              makesOffer: {
                "@type": "Offer",
                itemOffered: {
                  "@type": "Product",
                  name: "Student T-shirts and Merchandise",
                  description: "Quality student merchandise for KSE",
                },
                priceCurrency: "UAH",
                availability: "https://schema.org/InStock",
              },
              target: {
                "@type": "Audience",
                audienceType: "Students",
                geographicArea: {
                  "@type": "Country",
                  name: "Ukraine",
                },
              },
            }),
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              name: "S4S Merch Shop",
              url: "https://s4s-merch.com",
              potentialAction: {
                "@type": "SearchAction",
                target: {
                  "@type": "EntryPoint",
                  urlTemplate:
                    "https://s4s-merch.com/catalog?search={search_term_string}",
                },
                "query-input": "required name=search_term_string",
              },
            }),
          }}
        />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased bg-white text-primary`}
      >
        <EnhancedErrorBoundary>
          <CartProvider>
            <ScrollToTop />
            <Navigation />
            <main className="min-h-screen bg-white">{children}</main>
          </CartProvider>
        </EnhancedErrorBoundary>
        <AdminLink />
        <Analytics />
      </body>
    </html>
  );
}