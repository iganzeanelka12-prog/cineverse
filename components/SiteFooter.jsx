import Link from "next/link";
import styles from "./SiteFooter.module.css";

const EXPLORE_LINKS = [
  { label: "Home", href: "/" },
  { label: "Movies", href: "/browse/popular" },
  { label: "TV Shows", href: "/browse/tv" },
  { label: "Trending Now", href: "/browse/trending" },
  { label: "Top Rated", href: "/browse/top-rated" },
  { label: "Upcoming Movies", href: "/browse/upcoming" },
];

const LIBRARY_LINKS = [
  { label: "My Watchlist", href: "/watchlist" },
  { label: "Continue Watching", href: "/#continue-watching" },
  { label: "Recently Watched", href: "/#recently-watched" },
];

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.top}>
          <div className={styles.brandCol}>
            <Link href="/" className={styles.brand} aria-label="CineVerse home">
              <span className={styles.mark} aria-hidden="true">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
                  <path d="M2.5 1.6v8.8L10.5 6z" />
                </svg>
              </span>
              <span className={styles.word}>CINEVERSE</span>
            </Link>
            <p className={styles.tagline}>
              A quieter way to find your next film.
            </p>
            <p className={styles.localNote}>
              Your watchlist, viewing history and profile stay in this browser on
              this device. They do not sync to other devices.
            </p>
          </div>

          <nav className={styles.col} aria-label="Explore">
            <p className={styles.colTitle}>Explore</p>
            <ul className={styles.list}>
              {EXPLORE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={styles.link}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav className={styles.col} aria-label="Your Library">
            <p className={styles.colTitle}>Your Library</p>
            <ul className={styles.list}>
              {LIBRARY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className={styles.link}>
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className={styles.col}>
            <p className={styles.colTitle}>About CineVerse</p>
            <p className={styles.about}>
              CineVerse is a cinematic discovery space for movies and TV shows.
              Browse what is trending, keep a watchlist, and pick up where you
              left off.
            </p>
            <p className={styles.aboutSmall}>
              Title data and artwork come from TMDB.
            </p>
          </div>
        </div>

        <div className={styles.bottom}>
          <p className={styles.copy}>
            © {new Date().getFullYear()} CineVerse. All rights reserved.
          </p>
          <p className={styles.credit}>
            This product uses the TMDB API but is not endorsed or certified by
            TMDB.
          </p>
        </div>

        <div className={styles.developer}>
          <span className={styles.developerText}>Developed by Iganze Anelka Santiza</span>
          <span className={styles.socials} aria-label="Developer social links">
            <a
              href="https://www.instagram.com/anelka.is/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram profile of Iganze Anelka Santiza"
              className={styles.socialLink}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
              </svg>
            </a>
            <a
              href="https://www.linkedin.com/in/iganze-anelka-938789413/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn profile of Iganze Anelka Santiza"
              className={styles.socialLink}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                <rect x="2" y="9" width="4" height="12" />
                <circle cx="4" cy="4" r="2" />
              </svg>
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
