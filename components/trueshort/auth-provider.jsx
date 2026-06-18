"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

import {
  clearAuthenticatedIdentity,
  setAuthenticatedIdentity,
} from "@/lib/feedback/client";

const AuthContext = createContext({
  completeSignIn: () => {},
  loading: true,
  signOut: async () => {},
  signingOut: false,
  user: null,
});

function readCachedUser() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const cached = window.localStorage.getItem("trueshort.auth.user");

    return cached ? JSON.parse(cached) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const authVersion = useRef(0);
  const [user, setUser] = useState(readCachedUser);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const requestVersion = authVersion.current;

    async function loadSession() {
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error("Unable to load auth session.");
        }

        const payload = await response.json();

        if (cancelled || requestVersion !== authVersion.current) {
          return;
        }

        setUser(payload.user);

        if (payload.user) {
          setAuthenticatedIdentity(payload.user);
        } else {
          clearAuthenticatedIdentity();
        }
      } catch {
        if (!cancelled && requestVersion === authVersion.current) {
          const cachedUser = readCachedUser();

          if (cachedUser) {
            setUser(cachedUser);
            setAuthenticatedIdentity(cachedUser);
          }
        }
      } finally {
        if (!cancelled && requestVersion === authVersion.current) {
          setLoading(false);
        }
      }
    }

    loadSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(
    () => ({
      completeSignIn(nextUser) {
        authVersion.current += 1;
        setLoading(false);
        setSigningOut(false);
        setUser(nextUser);
        setAuthenticatedIdentity(nextUser);
      },
      loading,
      async signOut() {
        if (signingOut) {
          return;
        }

        authVersion.current += 1;
        // Keep the current account visible while logout is in flight; the login page owns the anonymous UI.
        setSigningOut(true);

        try {
          await fetch("/api/auth/logout", {
            method: "POST",
          });
        } finally {
          clearAuthenticatedIdentity();
          window.location.assign("/login");
        }
      },
      signingOut,
      user,
    }),
    [loading, signingOut, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
