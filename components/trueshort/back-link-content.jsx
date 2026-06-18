"use client";

import { useLinkStatus } from "next/link";
import { ArrowLeft, LoaderCircle } from "lucide-react";

export function BackLinkContent({ label = "Back" }) {
  const { pending } = useLinkStatus();

  return (
    <>
      {pending ? (
        <LoaderCircle data-icon="inline-start" className="animate-spin" aria-hidden="true" />
      ) : (
        <ArrowLeft data-icon="inline-start" />
      )}
      <span className="hidden sm:inline">{label}</span>
    </>
  );
}
