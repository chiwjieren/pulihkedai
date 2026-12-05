import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: "PulihKedai — flood loss reports for small traders",
  description:
    "Photos, video and a voice note become an itemised, evidenced flood loss report, matched to aid schemes.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#1f5f3f" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ms" className={cn("h-full antialiased font-sans", inter.variable, geistMono.variable)}>
      <body className="min-h-full flex flex-col">
        {children}
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
