import { AuthProvider } from "@/components/providers/auth-provider";
import { Toaster } from "@/components/ui/sonner";
import { BRAND } from "@/lib/brand";
import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
  preload: true,
});

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.appUrl),
  title: BRAND.meta.title,
  description: BRAND.meta.description,
  keywords: BRAND.meta.keywords,
  authors: BRAND.meta.authors,
  openGraph: {
    title: BRAND.meta.title,
    description: BRAND.meta.description,
    url: BRAND.appUrl,
    siteName: BRAND.name,
    images: [
      {
        url: BRAND.assets.ogImage,
        width: 1200,
        height: 630,
        alt: `${BRAND.name} - AI-Powered Chatbot Builder`,
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: BRAND.meta.title,
    description: BRAND.meta.description,
    images: [BRAND.assets.ogImage],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: "#1e40af", // Updated Tuel AI primary color
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className={`${inter.className} antialiased`}>
        <AuthProvider>
          <div className="relative min-h-screen flex flex-col bg-gradient-to-br from-slate-800/20 via-lime-500/15 to-slate-800/20">
            {/* Beautiful background pattern - optimized sizes */}
            <div className="fixed inset-0 -z-10">
              <div className="absolute inset-0 bg-[linear-gradient(to_right,#f0f0f0_1px,transparent_1px),linear-gradient(to_bottom,#f0f0f0_1px,transparent_1px)] bg-[size:3rem_3rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_110%)] opacity-20" />
              <div className="absolute top-0 -left-4 w-48 h-48 bg-slate-800/10 rounded-full mix-blend-multiply filter blur-xl animate-pulse" />
              <div className="absolute top-0 -right-4 w-48 h-48 bg-lime-500/10 rounded-full mix-blend-multiply filter blur-xl animation-delay-2000" />
              <div className="absolute -bottom-8 left-20 w-48 h-48 bg-lime-500/10 rounded-full mix-blend-multiply filter blur-xl animation-delay-4000" />
            </div>
            <main className="flex-1 relative">{children}</main>
          </div>
          <Toaster richColors position="top-right" />
        </AuthProvider>
      </body>
    </html>
  );
}
