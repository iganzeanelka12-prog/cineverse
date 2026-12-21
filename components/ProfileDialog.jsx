"use client";

import { useEffect, useRef, useState } from "react";
import { useProfile } from "./ProfileProvider";
import { resizeAvatarFile } from "@/lib/profile";
import styles from "./ProfileDialog.module.css";

const CloseIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <path d="M5 5l14 14M19 5L5 19" />
  </svg>
);

export default function ProfileDialog({ onClose }) {
  const { name, avatar, setName, setAvatar } = useProfile();
  const [draftName, setDraftName] = useState(name);
  const [draftAvatar, setDraftAvatar] = useState(avatar);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    const timer = window.setTimeout(() => inputRef.current?.focus(), 40);
    const onKey = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const handleFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      const dataUrl = await resizeAvatarFile(file);
      setDraftAvatar(dataUrl);
    } catch (err) {
      setError(err.message || "The picture could not be used.");
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    const clean = draftName.trim();
    if (!clean) {
      setError("Enter a display name.");
      return;
    }
    setBusy(true);
    try {
      setName(clean);
      if (draftAvatar !== avatar) await setAvatar(draftAvatar);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const initial = (draftName.trim() || name || "G").slice(0, 1).toUpperCase();

  return (
    <div
      className={styles.overlay}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-dialog-title"
      >
        <header className={styles.head}>
          <div>
            <p className={styles.kicker}>Local profile</p>
            <h2 id="profile-dialog-title" className={styles.title}>
              Edit Profile
            </h2>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Close profile editor">
            <CloseIcon />
          </button>
        </header>

        <form className={styles.form} onSubmit={handleSave}>
          <div className={styles.avatarRow}>
            <div className={styles.avatar}>
              {draftAvatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={draftAvatar} alt="" />
              ) : (
                <span aria-hidden="true">{initial}</span>
              )}
            </div>
            <div className={styles.avatarActions}>
              <button
                type="button"
                className="cv-button cv-button--secondary cv-button--sm"
                onClick={() => fileRef.current?.click()}
                disabled={busy}
              >
                {draftAvatar ? "Replace picture" : "Upload picture"}
              </button>
              {draftAvatar && (
                <button
                  type="button"
                  className="cv-button cv-button--ghost cv-button--sm"
                  onClick={() => setDraftAvatar(null)}
                  disabled={busy}
                >
                  Remove
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className={styles.file}
                onChange={handleFile}
                tabIndex={-1}
                aria-hidden="true"
              />
              <p className={styles.hint}>JPG, PNG or WebP. Square works best.</p>
            </div>
          </div>

          <label className="cv-field">
            <span className="cv-label">Display name</span>
            <input
              ref={inputRef}
              className="cv-input"
              type="text"
              value={draftName}
              maxLength={40}
              onChange={(event) => setDraftName(event.target.value)}
              placeholder="Your name"
              autoComplete="off"
            />
          </label>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <p className={styles.note}>
            This profile is stored only in this browser on this device. It is not
            an account, it has no password, and it does not sync to other devices
            or browsers.
          </p>

          <div className={styles.actions}>
            <button type="button" className="cv-button cv-button--ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="cv-button cv-button--primary" disabled={busy}>
              Save profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
