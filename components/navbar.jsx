"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const LINKS = [
  { label: "Home", href: "/" },
  { label: "Movies", href: "/browse/popular" },
  { label: "TV Shows", href: "/browse/tv" },
  { label: "Free to Watch", href: "/free" },
  { label: "Trending", href: "/browse/trending" },
  { label: "Top Rated", href: "/browse/top-rated" },
  { label: "Upcoming", href: "/browse/upcoming" },
  { label: "My Watchlist", href: "/watchlist" },
];

const ACCOUNT_LINKS = [
  { label: "My Watchlist", href: "/watchlist" },
  { label: "Free to Watch", href: "/free" },
  { label: "Trending Now", href: "/browse/trending" },
  { label: "Top Rated", href: "/browse/top-rated" },
];

const SearchIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="7" />
    <path d="M16 16l5.5 5.5" />
  </svg>
);

const BellIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    <path d="M18 9a6 6 0 10-12 0c0 6-2.5 8-2.5 8h17S18 15 18 9z" />
    <path d="M10 20.5a2 2 0 004 0" />
  </svg>
);

const Caret = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
    <path d="M1 3.5h10L6 9z" />
  </svg>
);

function isActive(pathname, href) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname === `${href}/`;
}

export default function Navbar({
  logo = "CINEVERSE",
  avatar = "https://i.pravatar.cc/80?img=12",
  notificationCount = 3,
  onSearch,
}) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [menu, setMenu] = useState(null); // "browse" | "bell" | "profile" | null
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [scrolled, setScrolled] = useState(false);
  const searchRef = useRef(null);
  const barRef = useRef(null);

  // Shadow once the page scrolls
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close menus when clicking outside
  useEffect(() => {
    const onDown = (e) => {
      if (barRef.current && !barRef.current.contains(e.target)) {
        setMenu(null);
        if (!query) setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [query]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const submitSearch = (e) => {
    e.preventDefault();
    const value = query.trim();
    if (!value) return;

    setMenu(null);

    if (onSearch) {
      onSearch(value);
      return;
    }

    router.push(`/search?q=${encodeURIComponent(value)}`);
  };

  const toggle = (name) => setMenu((m) => (m === name ? null : name));

  return (
    <header
      className={`nav${scrolled ? " nav--scrolled" : ""}${searchOpen ? " nav--search-open" : ""}`}
      ref={barRef}
    >
      <div className="nav__left">
        <Link href="/" className="nav__logo" aria-label={`${logo} home`}>
          {logo}
        </Link>

        {/* Desktop links */}
        <nav className="nav__links" aria-label="Main">
          {LINKS.map((link) => {
            const active = isActive(pathname, link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`nav__link${active ? " is-active" : ""}`}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Mobile: one "Browse" dropdown */}
        <div className="nav__browse">
          <button className="nav__link" onClick={() => toggle("browse")} aria-expanded={menu === "browse"}>
            Browse <Caret />
          </button>
          {menu === "browse" && (
            <ul className="nav__drop nav__drop--left" role="menu">
              {LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className={isActive(pathname, link.href) ? "is-active" : undefined}
                    onClick={() => setMenu(null)}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="nav__right">
        {/* Search */}
        <form className={`nav__search${searchOpen ? " is-open" : ""}`} onSubmit={submitSearch} role="search">
          <button type="button" className="nav__icon-btn" aria-label="Search" onClick={() => setSearchOpen(true)}>
            <SearchIcon />
          </button>
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Titles, people, genres"
            aria-label="Search titles"
            tabIndex={searchOpen ? 0 : -1}
          />
        </form>

        {/* Notifications */}
        <div className="nav__item">
          <button className="nav__icon-btn" aria-label={`Notifications, ${notificationCount} new`} onClick={() => toggle("bell")}>
            <BellIcon />
            {notificationCount > 0 && <span className="nav__badge">{notificationCount}</span>}
          </button>
          {menu === "bell" && (
            <div className="nav__drop nav__drop--right nav__drop--wide">
              <p className="nav__drop-empty">No new notifications yet.</p>
            </div>
          )}
        </div>

        {/* Profile */}
        <div className="nav__item">
          <button className="nav__profile" aria-label="Account menu" onClick={() => toggle("profile")}>
            <img src={avatar} alt="" />
            <span className={`nav__caret${menu === "profile" ? " is-up" : ""}`}><Caret /></span>
          </button>
          {menu === "profile" && (
            <ul className="nav__drop nav__drop--right" role="menu">
              {ACCOUNT_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} onClick={() => setMenu(null)}>
                    {link.label}
                  </Link>
                </li>
              ))}
              <li className="nav__drop-sep">
                <Link href="/" onClick={() => setMenu(null)}>
                  Home
                </Link>
              </li>
            </ul>
          )}
        </div>
      </div>
    </header>
  );
}
