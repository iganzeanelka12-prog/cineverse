import Link from "next/link";
import styles from "./SiteFooter.module.css";

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.brand}>CINEVERSE</p>

        <nav className={styles.links} aria-label="Footer">
          <Link href="/free">Free to Watch</Link>
          <Link href="/watchlist">My Watchlist</Link>
          <Link href="/browse/trending">Trending</Link>
          <a href="https://archive.org/details/movies" target="_blank" rel="noreferrer noopener">
            Internet Archive
          </a>
        </nav>

        <p className={styles.credit}>
          This product uses the TMDB API but is not endorsed or certified by TMDB.
          Streaming availability data is provided by JustWatch. Free films are
          streamed from the Internet Archive under their public-domain or
          Creative Commons terms.
        </p>
      </div>
    </footer>
  );
}
