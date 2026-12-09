import type { Metadata, Viewport } from "next";
import { Caveat, DM_Serif_Display, Figtree } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const serif = DM_Serif_Display({ weight: "400", subsets: ["latin"], variable: "--f-serif" });
const hand = Caveat({ weight: ["500", "700"], subsets: ["latin"], variable: "--f-hand" });
const sans = Figtree({ subsets: ["latin"], variable: "--f-sans" });

export const metadata: Metadata = {
  title: "Dear Someone",
  description: "A one-time letter exchange. Write to someone you haven't met yet. Everything opens February 14.",
  appleWebApp: { capable: true, title: "Dear Someone", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbe3e7" },
    { media: "(prefers-color-scheme: dark)", color: "#22090f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${hand.variable} ${sans.variable}`}>
      <body>
        {children}
        <footer className="foot">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Rules</Link>
          <Link href="/account">Account</Link>
        </footer>
      </body>
    </html>
  );
}
