"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, LoaderCircle, LogOut, UserRound, Wrench } from "lucide-react";

import { useAuth } from "@/components/trueshort/auth-provider";

export function HeaderActions({ onProfileOpen }) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const { loading, signOut, signingOut, user } = useAuth();
  const menuRef = useRef(null);
  const accountLabel = loading ? "Loading account..." : user?.email ?? "Not signed in";

  useEffect(() => {
    if (!notificationsOpen && !profileOpen) {
      return;
    }

    function handlePointerDown(event) {
      if (!menuRef.current?.contains(event.target)) {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setNotificationsOpen(false);
        setProfileOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [notificationsOpen, profileOpen]);

  function toggleNotifications() {
    setProfileOpen(false);
    setNotificationsOpen((open) => !open);
  }

  function toggleProfile() {
    setNotificationsOpen(false);
    if (!profileOpen) {
      onProfileOpen?.();
    }
    setProfileOpen((open) => !open);
  }

  return (
    <div ref={menuRef} className="relative z-50 flex items-center gap-1.5 sm:gap-2">
      <button
        type="button"
        aria-expanded={notificationsOpen}
        aria-label="Notifications"
        onClick={toggleNotifications}
        className="inline-flex size-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[#eee7dc] transition-colors duration-150 hover:border-white/18 hover:bg-white/9 focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none"
      >
        <Bell className="size-4.5" />
      </button>

      {notificationsOpen ? (
        <div className="absolute right-0 top-[3.25rem] z-50 w-[min(16rem,calc(100vw-2rem))] rounded-[14px] border border-white/10 bg-[#151517] p-4 shadow-[0_18px_48px_rgba(0,0,0,0.38)] sm:right-12">
          <div className="flex min-h-28 items-center justify-center text-center text-sm font-medium text-[#d6d0c5]">
            No new notifications!
          </div>
        </div>
      ) : null}

      <button
        type="button"
        aria-expanded={profileOpen}
        aria-label="Profile"
        onClick={toggleProfile}
        className="inline-flex size-11 items-center justify-center rounded-full border border-white/12 bg-white text-[#111112] transition-colors duration-150 hover:bg-white/90 focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:outline-none"
      >
        <UserRound className="size-4.5" />
      </button>

      {profileOpen ? (
        <div className="absolute right-0 top-[3.25rem] z-50 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-[14px] border border-white/10 bg-[#151517] shadow-[0_18px_48px_rgba(0,0,0,0.38)]">
          <div className="border-b border-white/8 p-4">
            <p className="text-xs text-[#8f8980]">Signed in as</p>
            <p className="mt-1 truncate text-sm font-medium text-[#f6f1e8]">
              {accountLabel}
            </p>
          </div>
          <Link
            href="/cms"
            prefetch={false}
            onClick={() => setProfileOpen(false)}
            className="flex w-full items-center gap-2 border-b border-white/8 px-4 py-3 text-left text-sm font-semibold text-[#eee7dc] transition-colors duration-150 hover:bg-white/6 focus-visible:bg-white/6 focus-visible:outline-none"
          >
            <Wrench className="size-4" />
            Content ops
          </Link>
          <button
            type="button"
            disabled={signingOut}
            onClick={signOut}
            className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold text-red-300 transition-colors duration-150 hover:bg-red-500/10 disabled:pointer-events-none disabled:opacity-70 focus-visible:bg-red-500/10 focus-visible:outline-none"
          >
            {signingOut ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <LogOut className="size-4" />
            )}
            {signingOut ? "Signing out" : "Sign out"}
          </button>
        </div>
      ) : null}
    </div>
  );
}
