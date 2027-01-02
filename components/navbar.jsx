"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { posterUrl, titleHref, titleOf, yearOf, mediaTypeOf, GENRE_OPTIONS } from "@/lib/media";
import { yearOptions } from "@/lib/discover";
import { useProfile } from "./ProfileProvider";
import ProfileDialog from "./ProfileDialog";
import SeasonalDecor from "./SeasonalDecor";
import styles from "./navbar.module.css";

const PRIMARY_LINKS = [
  { label: "Home", href: "/" },
  { label: "Movies", href: "/browse/popular" },
  { label: "TV Shows", href: "/browse/tv" },
];

const MOBILE_LINKS = [
  ...PRIMARY_LINKS,
  { label: "Search", action: "search" },
  { label: "My List", href: "/watchlist" },
  { label: "Continue Watching", href: "/#continue-watching" },
  { label: "Recently Watched", href: "/#recently-watched" },
];

const ACCOUNT_LINKS = [
  { label: "My List", href: "/watchlist" },
  { label: "Continue Watching", href: "/#continue-watching" },
  { label: "Recently Watched", href: "/#recently-watched" },
];

const SEARCH_DELAY = 300;
const MIN_QUERY = 2;
const MAX_SUGGESTIONS = 6;
const searchCache = new Map();

const SearchIcon = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    <circle cx="10.5" cy="10.5" r="6.75" />
    <path d="M15.6 15.6L21 21" />
  </svg>
);

const CloseIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
    <path d="M5 5l14 14M19 5L5 19" />
  </svg>
);

const BookmarkIcon = () => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
    <path d="M6.5 4.5h11a1 1 0 011 1v14.2l-6.5-3.9-6.5 3.9V5.5a1 1 0 011-1z" />
  </svg>
);

const Caret = () => (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
    <path d="M1 3.5h10L6 9z" />
  </svg>
);

const MenuIcon = ({ open }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
    {open ? (
      <path d="M5 5l14 14M19 5L5 19" />
    ) : (
      <path d="M4 8h16M4 16h16" />
    )}
  </svg>
);

function isActive(pathname, href) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname === `${href}/`;
}

const IDLE_SEARCH = { key: "", status: "idle", items: [], totalResults: 0 };

export default function Navbar({ logo = "CINEVERSE", onSearch }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const { name, avatar } = useProfile();
  const [menu, setMenu] = useState(null); // "profile" | "menu" | null
  const [editOpen, setEditOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState(IDLE_SEARCH);
  const [active, setActive] = useState(-1);
  const [scrolled, setScrolled] = useState(false);
  const [typeFilter, setTypeFilter] = useState("all");
  const [genreFilter, setGenreFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const years = useMemo(() => yearOptions(), []);
  const searchRef = useRef(null);
  const barRef = useRef(null);

  const trimmed = query.trim();
  const key =
    trimmed.length >= MIN_QUERY
      ? `${trimmed.toLowerCase()}|${typeFilter}|${genreFilter}|${yearFilter}`
      : "";

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  useEffect(() => {
    if (!searchOpen && !menu) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setMenu(null);
        if (!query) setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [searchOpen, menu, query]);

  // Debounced live suggestions. Cached answers are reused for the same text.
  useEffect(() => {
    if (!searchOpen || !key || searchCache.has(key)) return undefined;

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearch({ key, status: "loading", items: [], totalResults: 0 });

      const params = new URLSearchParams({ q: trimmed, page: "1" });
      if (typeFilter && typeFilter !== "all") params.set("type", typeFilter);
      if (genreFilter) params.set("genre", genreFilter);
      if (yearFilter) params.set("year", yearFilter);

      fetch(`/api/search?${params.toString()}`, {
        signal: controller.signal,
      })
        .then((res) => {
          if (!res.ok) throw new Error(`Search failed: ${res.status}`);
          return res.json();
        })
        .then((data) => {
          const payload = {
            items: (data.results || []).slice(0, MAX_SUGGESTIONS),
            totalResults: Number(data.totalResults) || (data.results || []).length,
          };
          searchCache.set(key, payload);
          setActive(-1);
          setSearch({ key, status: "done", ...payload });
        })
        .catch((error) => {
          if (error.name === "AbortError") return;
          setActive(-1);
          setSearch({ key, status: "error", items: [], totalResults: 0 });
        });
    }, SEARCH_DELAY);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
      }, [searchOpen, key, trimmed, typeFilter, genreFilter, yearFilter]);

  const cached = key ? searchCache.get(key) : null;
  const current = !key
    ? IDLE_SEARCH
    : cached
      ? { key, status: "done", ...cached }
      : search.key === key
        ? search
        : { key, status: "loading", items: [], totalResults: 0 };

  const suggestions = current.status === "done" ? current.items : [];
  const total = current.totalResults;

  const viewAllParams = new URLSearchParams({ q: trimmed });
  if (typeFilter !== "all") viewAllParams.set("type", typeFilter);
  if (genreFilter) viewAllParams.set("genre", genreFilter);
  if (yearFilter) viewAllParams.set("year", yearFilter);
  const viewAllHref = `/search?${viewAllParams.toString()}`;

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery("");
    setSearch(IDLE_SEARCH);
    setActive(-1);
  };

  const changeQuery = (value) => {
    setQuery(value);
    setActive(-1);
  };

  const goToTitle = (item) => {
    const type = mediaTypeOf(item);
    router.push(titleHref(item, type));
    closeSearch();
    setMenu(null);
  };

  const submitSearch = (e) => {
    e.preventDefault();
    const value = query.trim();
    if (!value) return;

    setMenu(null);

    if (onSearch) {
      onSearch(value);
      return;
    }

    const params = new URLSearchParams({ q: value });
    if (typeFilter && typeFilter !== "all") params.set("type", typeFilter);
    if (genreFilter) params.set("genre", genreFilter);
    if (yearFilter) params.set("year", yearFilter);
    router.push(`/search?${params.toString()}`);
    closeSearch();
  };

  const onSearchKeyDown = (e) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (suggestions.length > 0) {
        setActive((value) => (value + 1) % suggestions.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (suggestions.length > 0) {
        setActive((value) => (value <= 0 ? suggestions.length - 1 : value - 1));
      }
    } else if (e.key === "Enter") {
      if (active >= 0 && suggestions[active]) {
        e.preventDefault();
        goToTitle(suggestions[active]);
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      closeSearch();
      searchRef.current?.blur();
    }
  };

  const toggle = (name) => setMenu((m) => (m === name ? null : name));
  const watchActive = isActive(pathname, "/watchlist");
  const initial = (name || "G").slice(0, 1).toUpperCase();
  const showPanel = searchOpen && trimmed.length > 0;

  const headerClass = [
    styles.bar,
    scrolled ? styles.scrolled : "",
    searchOpen ? styles.searchMode : "",
    menu === "menu" ? styles.sheetOpen : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <header className={headerClass} ref={barRef}>
      <div className={styles.inner}>
        <Link href="/" className={styles.brand} aria-label={`${logo} home`}>
          <span className={styles.mark} aria-hidden="true">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <path d="M2.5 1.6v8.8L10.5 6z" />
            </svg>
            <SeasonalDecor />
          </span>
          <span className={styles.word}>{logo}</span>
        </Link>

        <nav className={styles.links} aria-label="Main">
          {PRIMARY_LINKS.map((link) => {
            const activeLink = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`${styles.link}${activeLink ? ` ${styles.linkActive}` : ""}`}
                aria-current={activeLink ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className={styles.actions}>
          <form
            className={`${styles.search}${searchOpen ? ` ${styles.searchOpen}` : ""}`}
            onSubmit={submitSearch}
            role="search"
          >
            <button
              type="button"
              className={styles.iconBtn}
              aria-label={searchOpen ? "Close search" : "Search"}
              aria-expanded={searchOpen}
              onClick={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
            >
              {searchOpen ? <CloseIcon /> : <SearchIcon />}
              {!searchOpen && <span className={styles.actionLabel}>Search</span>}
            </button>
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => changeQuery(e.target.value)}
              onKeyDown={onSearchKeyDown}
              placeholder="Search movies and shows"
              aria-label="Search movies and shows"
              role="combobox"
              aria-expanded={showPanel}
              aria-controls="search-suggestions"
              aria-autocomplete="list"
              tabIndex={searchOpen ? 0 : -1}
              autoComplete="off"
            />

            {showPanel && (
              <div className={styles.searchPanel} id="search-suggestions">
                <div className={styles.searchFilters}>
                  <select
                    className={styles.searchSelect}
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    aria-label="Filter by media type"
                  >
                    <option value="all">All</option>
                    <option value="movie">Movies</option>
                    <option value="tv">TV Shows</option>
                  </select>

                  <select
                    className={styles.searchSelect}
                    value={genreFilter}
                    onChange={(e) => setGenreFilter(e.target.value)}
                    aria-label="Filter by genre"
                  >
                    <option value="">All genres</option>
                    {GENRE_OPTIONS.map((genre) => (
                      <option key={genre.id} value={String(genre.id)}>
                        {genre.name}
                      </option>
                    ))}
                  </select>

                  <select
                    className={styles.searchSelect}
                    value={yearFilter}
                    onChange={(e) => setYearFilter(e.target.value)}
                    aria-label="Filter by release year"
                  >
                    <option value="">Any year</option>
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </div>

                {current.status === "done" && suggestions.length > 0 && (
                  <div className={styles.panelHead}>
                    <span>
                      {total} {total === 1 ? "result" : "results"}
                    </span>
                    <span className={styles.panelHint}>↑ ↓ to move · Enter to open</span>
                  </div>
                )}

                {current.status === "loading" && (
                  <p className={styles.panelNote} role="status">Searching…</p>
                )}

                {current.status === "error" && (
                  <p className={styles.panelNote} role="alert">
                    Search is unavailable right now. Try again.
                  </p>
                )}

                {current.status === "done" && suggestions.length === 0 && (
                  <p className={styles.panelNote}>
                    No matches for “{trimmed}”.
                  </p>
                )}

                {suggestions.length > 0 && (
                  <ul className={styles.suggestions} role="listbox" aria-label="Search suggestions">
                    {suggestions.map((item, index) => {
                      const type = mediaTypeOf(item);
                      const year = yearOf(item);
                      return (
                        <li key={`${type}-${item.id}`} role="option" aria-selected={index === active}>
                          <button
                            type="button"
                            className={`${styles.suggestion}${index === active ? ` ${styles.suggestionActive}` : ""}`}
                            onMouseEnter={() => setActive(index)}
                            onClick={() => goToTitle(item)}
                          >
                            <span className={styles.sPoster}>
                              {item.poster_path ? (
                                <Image
                                  src={posterUrl(item.poster_path)}
                                  alt=""
                                  fill
                                  sizes="40px"
                                />
                              ) : (
                                <span className={styles.sPosterFallback} aria-hidden="true">▸</span>
                              )}
                            </span>
                            <span className={styles.sText}>
                              <span className={styles.sTitle}>{titleOf(item)}</span>
                              <span className={styles.sMeta}>
                                {type === "tv" ? "TV Series" : "Movie"}
                                {year ? ` · ${year}` : ""}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {current.status === "done" && total > 0 && (
                  <Link
                    href={viewAllHref}
                    className={styles.viewAll}
                    onClick={closeSearch}
                  >
                    View all results
                    <span aria-hidden="true">→</span>
                  </Link>
                )}
              </div>
            )}
          </form>

          <Link
            href="/watchlist"
            className={`${styles.iconBtn} ${styles.watch}${watchActive ? ` ${styles.watchActive}` : ""}`}
            aria-label="My List"
            aria-current={watchActive ? "page" : undefined}
          >
            <BookmarkIcon />
            <span className={styles.watchLabel}>My List</span>
          </Link>

          <div className={styles.item}>
            <button
              type="button"
              className={styles.profile}
              aria-label={`${name} profile menu`}
              aria-expanded={menu === "profile"}
              onClick={() => toggle("profile")}
            >
              {avatar ? (
                <img src={avatar} alt="" className={styles.profileImg} />
              ) : (
                <span className={styles.profileInitial} aria-hidden="true">{initial}</span>
              )}
              <span className={styles.profileLabel}>Profile</span>
              <span className={`${styles.caret}${menu === "profile" ? ` ${styles.caretUp}` : ""}`}>
                <Caret />
              </span>
            </button>
            {menu === "profile" && (
              <div className={`${styles.drop} ${styles.dropRight} ${styles.profileDrop}`} role="menu">
                <div className={styles.profileHead}>
                  <span className={styles.profileHeadAvatar}>
                    {avatar ? (
                      <img src={avatar} alt="" />
                    ) : (
                      initial
                    )}
                  </span>
                  <span className={styles.profileHeadText}>
                    <span className={styles.profileName}>{name}</span>
                    <span className={styles.profileNote}>Local profile</span>
                  </span>
                </div>
                <button
                  type="button"
                  className={styles.dropAction}
                  role="menuitem"
                  onClick={() => {
                    setMenu(null);
                    setEditOpen(true);
                  }}
                >
                  Edit Profile
                </button>
                <div className={styles.dropDivider} />
                <ul className={styles.dropList} role="menu">
                  {ACCOUNT_LINKS.map((link) => (
                    <li key={link.href} role="none">
                      <Link href={link.href} role="menuitem" onClick={() => setMenu(null)}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <button
            type="button"
            className={`${styles.iconBtn} ${styles.menuBtn}`}
            aria-label={menu === "menu" ? "Close menu" : "Open menu"}
            aria-expanded={menu === "menu"}
            aria-controls="mobile-nav"
            onClick={() => toggle("menu")}
          >
            <MenuIcon open={menu === "menu"} />
          </button>
        </div>
      </div>

      {menu === "menu" && (
        <div className={styles.sheetWrap}>
          <nav id="mobile-nav" className={styles.sheet} aria-label="Mobile">
            <ul className={styles.sheetList}>
              {MOBILE_LINKS.map((link) => {
                if (link.action === "search") {
                  return (
                    <li key={link.label}>
                      <button
                        type="button"
                        className={styles.sheetLink}
                        onClick={() => {
                          setMenu(null);
                          setSearchOpen(true);
                        }}
                      >
                        {link.label}
                      </button>
                    </li>
                  );
                }

                const activeLink = isActive(pathname, link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={`${styles.sheetLink}${activeLink ? ` ${styles.sheetLinkActive}` : ""}`}
                      aria-current={activeLink ? "page" : undefined}
                      onClick={() => setMenu(null)}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            <p className={styles.sheetLabel}>Profile</p>
            <ul className={styles.sheetList}>
              <li>
                <button
                  type="button"
                  className={styles.sheetLink}
                  onClick={() => {
                    setMenu(null);
                    setEditOpen(true);
                  }}
                >
                  Edit Profile
                </button>
              </li>
            </ul>
          </nav>
        </div>
      )}

      {editOpen && <ProfileDialog onClose={() => setEditOpen(false)} />}
    </header>
  );
}
