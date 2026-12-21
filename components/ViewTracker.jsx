"use client";

import { useEffect } from "react";
import { recordView } from "@/lib/history";

/* Records a title in Recently Watched when the user opens it. */
export default function ViewTracker({ item }) {
  const key = item ? `${item.mediaType}:${item.id}` : "";

  useEffect(() => {
    if (!item) return;
    recordView(item);
    // Only record once per title, even if the page re-renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return null;
}
