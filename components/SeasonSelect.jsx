"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import styles from "./SeasonSelect.module.css";

export default function SeasonSelect({ showId, seasons, value }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState(String(value));

  const onChange = (event) => {
    const next = event.target.value;

    setSelected(next);
    startTransition(() => {
      router.push(`/watch/tv/${showId}?season=${next}&episode=1`);
    });
  };

  return (
    <label className={styles.wrap}>
      <span className={styles.label}>Season</span>

      <select
        className={styles.select}
        value={selected}
        onChange={onChange}
        disabled={pending}
        aria-label="Choose a season"
      >
        {seasons.map((season) => (
          <option key={season.season_number} value={season.season_number}>
            Season {season.season_number}
          </option>
        ))}
      </select>

      {pending && <span className={styles.spinner} aria-hidden="true" />}
    </label>
  );
}
