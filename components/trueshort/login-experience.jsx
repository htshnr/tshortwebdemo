"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LoaderCircle, Play } from "lucide-react";

import { useAuth } from "@/components/trueshort/auth-provider";
import { safeNextPath } from "@/lib/auth/redirects";

const PROFILE_NAMES = [
  "Amelia",
  "Ava",
  "Brooklyn",
  "Carter",
  "Charlotte",
  "Chloe",
  "Dylan",
  "Elena",
  "Emma",
  "Ethan",
  "Grace",
  "Harper",
  "Hudson",
  "Jackson",
  "James",
  "Leah",
  "Logan",
  "Madison",
  "Maya",
  "Noah",
  "Olivia",
  "Parker",
  "Riley",
  "Savannah",
  "Sofia",
  "Wyatt",
];

const AVATAR_STYLES = [
  "from-[#f97316] via-[#facc15] to-[#fff7ed]",
  "from-[#0ea5e9] via-[#2563eb] to-[#dbeafe]",
  "from-[#22c55e] via-[#14b8a6] to-[#ecfeff]",
  "from-[#e11d48] via-[#fb7185] to-[#ffe4e6]",
  "from-[#8b5cf6] via-[#6366f1] to-[#eef2ff]",
  "from-[#f59e0b] via-[#ef4444] to-[#fff1f2]",
];

function randomToken(length = 12) {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);

  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function randomItem(items) {
  const bytes = new Uint8Array(1);
  crypto.getRandomValues(bytes);

  return items[bytes[0] % items.length];
}

function createProfile() {
  const name = randomItem(PROFILE_NAMES);
  const handle = `${name.toLowerCase()}-${randomToken(6)}`;

  // The profile picker removes credential friction while still creating a persisted viewer.
  return {
    avatarStyle: randomItem(AVATAR_STYLES),
    email: `${handle}@example.com`,
    name,
    password: `${randomToken(10)}A1!`,
  };
}

export function LoginExperience() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { completeSignIn } = useAuth();
  const next = safeNextPath(searchParams.get("next"));
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const profileReady = Boolean(profile?.email && profile?.password);

  useEffect(() => {
    setProfile(createProfile());
  }, []);

  async function handleProfileSelect() {
    if (!profileReady) {
      return;
    }

    setPending(true);
    setError("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          email: profile.email,
          password: profile.password,
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok || !payload.user) {
        throw new Error(payload.error ?? "Login failed.");
      }

      completeSignIn(payload.user);
      router.replace(next);
      router.refresh();
    } catch (loginError) {
      setError(loginError.message);
      setPending(false);
    }
  }

  return (
    <main className="relative min-h-screen min-h-dvh overflow-x-hidden overflow-y-auto bg-black text-white">
      <video
        className="absolute inset-0 h-full w-full scale-[1.01] object-cover"
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        src="/video.mp4"
      />
      {/* Layered overlays keep the background cinematic without compromising form contrast. */}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.92)_0%,rgba(0,0,0,0.68)_38%,rgba(0,0,0,0.38)_72%,rgba(0,0,0,0.72)_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(255,255,255,0.13),transparent_23rem),radial-gradient(circle_at_84%_14%,rgba(255,255,255,0.08),transparent_20rem)]" />
      <div className="absolute inset-0 opacity-[0.16] [background-image:linear-gradient(rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.06)_1px,transparent_1px)] [background-size:72px_72px]" />

      <div className="login-layout relative z-10 grid items-center gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_minmax(420px,490px)]">
        <section className="hidden lg:block">
          <div className="login-reveal max-w-[560px]">
            <p className="max-w-[620px] text-balance text-2xl font-medium leading-9 tracking-[-0.025em] text-white/82 drop-shadow-[0_18px_52px_rgba(0,0,0,0.72)] min-[1600px]:text-3xl min-[1600px]:leading-[2.75rem]">
              Short episodes. Big twists. Watch something unforgettable in the time you have.
            </p>
          </div>
        </section>

        <section
          className="login-card relative isolate mx-auto w-full max-w-[490px] overflow-hidden rounded-[28px] border border-white/14 bg-[linear-gradient(145deg,rgba(22,22,24,0.94),rgba(8,8,10,0.9)_54%,rgba(28,23,18,0.92))] p-3 shadow-[0_28px_90px_rgba(0,0,0,0.54),inset_0_1px_0_rgba(255,255,255,0.14)] backdrop-blur-2xl sm:p-4 lg:mx-0 lg:justify-self-end"
        >
          <div className="pointer-events-none absolute -right-20 -top-24 size-56 rounded-full bg-white/12 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-6 size-56 rounded-full bg-[#d8b37c]/14 blur-3xl" />
          <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-white/38 to-transparent" />

          <div className="relative rounded-[24px] border border-white/10 bg-black/28 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] sm:p-6">
            <div>
              <h1 className="text-pretty text-[2.15rem] font-semibold leading-[0.95] tracking-[-0.055em] text-white sm:text-[2.75rem]">
                Who&apos;s watching?
              </h1>
            </div>

            <div className="login-profile-panel mt-7 rounded-[24px] border border-white/10 bg-white/[0.045] p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.07)]">
              {profileReady ? (
                <div
                  className="login-profile-button group flex w-full flex-col items-center gap-4 rounded-[22px] border border-white/10 bg-[linear-gradient(180deg,rgba(255,255,255,0.075),rgba(255,255,255,0.03))] px-5 py-7 text-center transition duration-200"
                >
                  <span
                    className={`login-avatar relative grid size-28 place-items-center overflow-hidden rounded-[26px] bg-gradient-to-br ${profile.avatarStyle} shadow-[0_18px_44px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.34)] transition-transform duration-200 group-hover:scale-[1.03] sm:size-36`}
                  >
                    <span className="absolute inset-0 bg-[radial-gradient(circle_at_32%_24%,rgba(255,255,255,0.42),transparent_34%),linear-gradient(135deg,transparent,rgba(0,0,0,0.28))]" />
                    <span className="relative font-logo text-5xl font-bold tracking-[-0.08em] text-white drop-shadow-[0_5px_18px_rgba(0,0,0,0.42)] sm:text-6xl">
                      {profile.name.slice(0, 1)}
                    </span>
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="font-heading text-2xl font-semibold tracking-[-0.035em] text-white">
                      {profile.name}
                    </span>
                  </span>
                </div>
              ) : (
                <div
                  role="status"
                  aria-label="Preparing profile"
                  className="flex min-h-[13.75rem] w-full flex-col items-center justify-center gap-4 rounded-[22px] border border-white/8 bg-[linear-gradient(180deg,rgba(255,255,255,0.055),rgba(255,255,255,0.025))] px-5 py-7 text-center sm:min-h-[14.75rem]"
                >
                  <span className="grid size-14 place-items-center rounded-full border border-white/10 bg-white/[0.055] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <LoaderCircle className="size-5 animate-spin text-white/80" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-medium text-white/58">
                    Preparing your profile
                  </span>
                </div>
              )}
            </div>

            {error ? (
              <p className="mt-4 rounded-[14px] border border-red-400/20 bg-red-500/10 px-3 py-2.5 text-sm text-red-100">
                {error}
              </p>
            ) : null}

            <button
              type="button"
              disabled={pending || !profileReady}
              aria-busy={pending}
              onClick={handleProfileSelect}
              className="group mt-5 inline-flex h-13 w-full items-center justify-center gap-2 rounded-[16px] bg-[linear-gradient(135deg,#ffffff,#efe6d7)] px-4 text-sm font-bold text-[#111112] shadow-[0_16px_34px_rgba(0,0,0,0.28),inset_0_-1px_0_rgba(0,0,0,0.18)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_22px_44px_rgba(0,0,0,0.34),inset_0_-1px_0_rgba(0,0,0,0.16)] active:translate-y-0 disabled:pointer-events-none disabled:translate-y-0 disabled:opacity-70 focus-visible:ring-3 focus-visible:ring-white/24 focus-visible:outline-none"
            >
              {pending ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : !profileReady ? (
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="size-4 fill-current transition-transform duration-200 group-hover:scale-110" />
              )}
              {pending
                ? "Opening Profile"
                : profileReady
                  ? "Start Watching"
                  : "Preparing Profile"}
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
