"use client";

import EmptyState from "@/components/EmptyState";

export default function Error({ reset }) {
  return (
    <EmptyState
      title="Something went wrong"
      message="We couldn't load this page right now. Please check your connection and try again."
      action={
        <button type="button" onClick={reset}>
          Try again
        </button>
      }
    />
  );
}
