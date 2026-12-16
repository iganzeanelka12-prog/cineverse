import { Geist, Geist_Mono } from "next/font/google";
import { WatchlistProvider } from "@/components/WatchlistProvider";
import SiteFooter from "@/components/SiteFooter";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "CineVerse — Discover movies & shows",
  description:
    "Browse trending, popular and top rated movies and shows, then save them to your watchlist.",
};

export const viewport = {
  themeColor: "#141414",
  colorScheme: "dark",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <WatchlistProvider>
          {children}
          <SiteFooter />
        </WatchlistProvider>
      </body>
    </html>
  );
}
