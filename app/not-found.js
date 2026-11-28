import Link from "next/link";
import Navbar from "@/components/navbar";
import EmptyState from "@/components/EmptyState";

export const metadata = {
  title: "Not found — CineVerse",
};

export default function NotFound() {
  return (
    <>
      <Navbar />
      <EmptyState
        title="This page doesn't exist"
        message="The title you're looking for may have been removed, or the link is incorrect."
        action={<Link href="/">Back to home</Link>}
      />
    </>
  );
}
