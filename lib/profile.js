/* ------------------------------------------------------------------ */
/* Local profile, stored on this device only.                         */
/* Name lives in localStorage. The picture lives in IndexedDB.        */
/* ------------------------------------------------------------------ */

const NAME_KEY = "cineverse:profile:name";
const ID_KEY = "cineverse:profile:id";
const SYNC_EVENT = "cineverse:profile-change";
const DB_NAME = "cineverse-profile";
const STORE = "assets";
const AVATAR_KEY = "avatar";
export const DEFAULT_PROFILE_NAME = "Guest";

function notify() {
  window.dispatchEvent(new Event(SYNC_EVENT));
}

/* Stable id for this local profile. A new name keeps the same id, so
   saved progress follows the profile. */
export function getProfileId() {
  if (typeof window === "undefined") return "";

  try {
    let id = window.localStorage.getItem(ID_KEY);
    if (!id) {
      id = `p_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 10)}`;
      window.localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return "guest";
  }
}

export function getName() {
  try {
    return window.localStorage.getItem(NAME_KEY) || "";
  } catch {
    return "";
  }
}

export function setName(value) {
  const name = String(value || "").trim().slice(0, 40) || DEFAULT_PROFILE_NAME;
  try {
    window.localStorage.setItem(NAME_KEY, name);
  } catch {
    /* storage may be full or blocked */
  }
  notify();
  return name;
}

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available"));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB error"));
  });
}

export async function loadAvatar() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const request = tx.objectStore(STORE).get(AVATAR_KEY);
      request.onsuccess = () => resolve(typeof request.result === "string" ? request.result : null);
      request.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveAvatar(dataUrl) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      if (dataUrl) tx.objectStore(STORE).put(dataUrl, AVATAR_KEY);
      else tx.objectStore(STORE).delete(AVATAR_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    /* IndexedDB may be blocked; the name still saves. */
  }
  notify();
}

export function subscribeProfile(onChange) {
  window.addEventListener("storage", onChange);
  window.addEventListener(SYNC_EVENT, onChange);

  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(SYNC_EVENT, onChange);
  };
}

/* Square, 256px JPEG data URL. Keeps the stored picture small. */
export function resizeAvatarFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith("image/")) {
      reject(new Error("Choose an image file."));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error("The image is larger than 8 MB."));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("The image could not be read."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("The image could not be opened."));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("The image could not be processed."));
          return;
        }
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - side) / 2;
        const sy = (img.naturalHeight - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
