import type { Metadata, Viewport } from "next";
import { Amiri_Quran, Readex_Pro, Tajawal } from "next/font/google";
import { ContentProvider } from "@/lib/content/provider";
import { AppConfigProvider } from "@/lib/app-config";
import { AuthProvider } from "@/lib/auth/session";
import { MaintenanceBanner } from "@/components/maintenance-banner";
import { VolumeGate } from "@/components/volume-gate";
import { AndroidBackButton } from "@/components/android-back-button";
import "./globals.css";

const readex = Readex_Pro({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-readex",
  display: "swap",
});

const tajawal = Tajawal({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "700", "800"],
  variable: "--font-tajawal",
  display: "swap",
});

const quran = Amiri_Quran({
  subsets: ["arabic"],
  weight: "400",
  variable: "--font-quran",
  display: "swap",
});

export const metadata: Metadata = {
  title: "رفيق — منظومة تعليمية متكاملة",
  description:
    "رفيق: تطبيق تعليمي عربي يربط الأسرة والمدرسة والتلميذ في تجربة واحدة دافئة وواضحة.",
};

export const viewport: Viewport = {
  themeColor: "#004352",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="ar"
      dir="rtl"
      data-scroll-behavior="smooth"
      className={`${readex.variable} ${tajawal.variable} ${quran.variable}`}
    >
      <body>
        <AuthProvider>
          <ContentProvider>
            <AppConfigProvider>
              <AndroidBackButton />
              <VolumeGate />
              <MaintenanceBanner />
              {children}
            </AppConfigProvider>
          </ContentProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
