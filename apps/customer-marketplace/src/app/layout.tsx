import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/features/checkout/context/cart-context";
import { CustomerAuthProvider } from "@/context/customer-auth-context";
import { PwaRegister } from "@/components/pwa-register";
 
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});
 
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});
 
export const metadata: Metadata = {
  title: "Buy Babu | Multi-Vendor Marketplace",
  description: "Buy Babu is the next generation multi-vendor e-commerce platform built to prioritize trust, fast catalog parsing, and clean design interfaces.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "BuyBabu",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#f97316",
};
 
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <PwaRegister />
        <CustomerAuthProvider>
          <CartProvider>
            {children}
          </CartProvider>
        </CustomerAuthProvider>
      </body>
    </html>
  );
}
