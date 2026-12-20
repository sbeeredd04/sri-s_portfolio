"use client";

import Link, { useLinkStatus } from "next/link";
import UiIcon from "./UiIcon";

function Label({ children }) {
  const { pending } = useLinkStatus();
  if (!pending) return children;
  return (
    <>
      <UiIcon name="globe" size={18} />
      <span role="status">Opening 3D…</span>
    </>
  );
}

// Keep the radio light. Fetch the Explore route only on an explicit visit.
export default function ExploreLink({
  className,
  href = "/explore",
  children,
}) {
  return (
    <Link className={className} href={href} prefetch={false}>
      <Label>{children}</Label>
    </Link>
  );
}
