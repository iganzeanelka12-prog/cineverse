import styles from "./loading.module.css";

export default function WatchLoading() {
  return (
    <div className={styles.page} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      <p className={styles.text}>Loading the player…</p>
    </div>
  );
}
