"use client";

import { useState, useSyncExternalStore } from "react";
import { DEFAULT_REGION, REGIONS, regionName } from "@/lib/regions";
import styles from "./WatchProviders.module.css";

const GROUPS = [
  { key: "free", label: "Free" },
  { key: "ads", label: "Free with ads" },
  { key: "flatrate", label: "Included with a subscription" },
  { key: "rent", label: "Rent" },
  { key: "buy", label: "Buy" },
];

const noSubscription = () => () => {};

function regionFromLocale() {
  try {
    const locale = navigator.language || "";
    const code = locale.split("-")[1]?.toUpperCase();

    if (code && REGIONS.some((region) => region.code === code)) return code;
  } catch {
    /* browser blocked the locale */
  }

  return DEFAULT_REGION;
}

const serverRegion = () => DEFAULT_REGION;

function logoUrl(path) {
  return path ? `https://image.tmdb.org/t/p/w92${path}` : null;
}

export default function WatchProviders({ providers = {} }) {
  const guessed = useSyncExternalStore(noSubscription, regionFromLocale, serverRegion);
  const [chosen, setChosen] = useState(null);
  const region = chosen || guessed;
  const data = providers?.[region];
  const groups = GROUPS.map((group) => ({
    ...group,
    items: data?.[group.key] || [],
  })).filter((group) => group.items.length > 0);

  return (
    <section className={styles.section} aria-labelledby="where-to-watch">
      <div className={styles.head}>
        <h2 className={styles.title} id="where-to-watch">
          Where to Watch
        </h2>

        <label className={styles.region}>
          <span className={styles.regionLabel}>Country</span>
          <select
            className={styles.select}
            value={region}
            onChange={(event) => setChosen(event.target.value)}
          >
            {REGIONS.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      {groups.length > 0 ? (
        <>
          <div className={styles.groups}>
            {groups.map((group) => (
              <div className={styles.group} key={group.key}>
                <p className={styles.groupLabel}>{group.label}</p>
                <ul className={styles.providers}>
                  {group.items.map((provider) => (
                    <li className={styles.provider} key={`${group.key}-${provider.provider_id}`}>
                      {logoUrl(provider.logo_path) ? (
                        <img
                          className={styles.logo}
                          src={logoUrl(provider.logo_path)}
                          alt=""
                          width={34}
                          height={34}
                          loading="lazy"
                        />
                      ) : (
                        <span className={styles.logoFallback} aria-hidden="true" />
                      )}
                      <span className={styles.name}>{provider.provider_name}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <p className={styles.note}>
            CineVerse does not host these films. The links open the official
            provider page.
            {data?.link && (
              <>
                {" "}
                <a
                  className={styles.more}
                  href={data.link}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  See all options for {regionName(region)} on TMDB
                </a>
                .
              </>
            )}
          </p>
        </>
      ) : (
        <p className={styles.empty}>
          No legal streaming, rental or purchase options are listed for{" "}
          {regionName(region)} right now. Try another country, or watch a free
          public-domain film in{" "}
          <a className={styles.more} href="/free">
            Free to Watch
          </a>
          .
        </p>
      )}

      <p className={styles.credit}>Availability data by JustWatch, via TMDB.</p>
    </section>
  );
}
