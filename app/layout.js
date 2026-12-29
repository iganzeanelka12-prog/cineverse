import { Geist, Geist_Mono, Bebas_Neue } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { WatchlistProvider } from "@/components/WatchlistProvider";
import { ProfileProvider } from "@/components/ProfileProvider";
import ProfileSetupGate from "@/components/ProfileSetupGate";
import SiteFooter from "@/components/SiteFooter";
import "./tokens.css";
import "./globals.css";
import "./ui.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const bebasNeue = Bebas_Neue({
  variable: "--font-bebas",
  subsets: ["latin"],
  weight: "400",
  display: "swap",
});

export const metadata = {
  title: "CineVerse — Discover movies & shows",
  description:
    "Browse trending, popular and top rated movies and shows, then save them to your watchlist.",
};

export const viewport = {
  themeColor: "#0A0A0B",
  colorScheme: "dark",
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${bebasNeue.variable}`}
    >
      <body>
        <WatchlistProvider>
          <ProfileProvider>
            {children}
            <ProfileSetupGate />
            <SiteFooter />
          </ProfileProvider>
        </WatchlistProvider>
        <Analytics />
      </body>
    </html>
  );
}
