"use client";

import { useEffect, useState } from "react";
import { getName } from "@/lib/profile";
import ProfileDialog from "./ProfileDialog";

export default function ProfileSetupGate() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (getName() === "") setOpen(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  if (!open) return null;

  return <ProfileDialog onClose={() => setOpen(false)} />;
}