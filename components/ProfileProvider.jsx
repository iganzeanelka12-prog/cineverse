"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import {
  DEFAULT_PROFILE_NAME,
  getName,
  loadAvatar,
  saveAvatar,
  setName as persistName,
  subscribeProfile,
} from "@/lib/profile";

const ProfileContext = createContext(null);

const serverName = () => "";
const clientName = () => getName();

export function ProfileProvider({ children }) {
  const storedName = useSyncExternalStore(subscribeProfile, clientName, serverName);
  const name = storedName || DEFAULT_PROFILE_NAME;
  const [avatar, setAvatarState] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;

    loadAvatar().then((picture) => {
      if (!alive) return;
      if (picture) setAvatarState(picture);
      setReady(true);
    });

    return () => {
      alive = false;
    };
  }, []);

  const setName = useCallback((value) => persistName(value), []);

  const setAvatar = useCallback(async (dataUrl) => {
    setAvatarState(dataUrl || null);
    await saveAvatar(dataUrl || null);
  }, []);

  const value = useMemo(
    () => ({ name, avatar, ready, hasProfile: Boolean(storedName), setName, setAvatar }),
    [name, avatar, ready, storedName, setName, setAvatar]
  );

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error("useProfile must be used inside <ProfileProvider>");
  return context;
}
