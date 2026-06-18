// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AuthProvider, useAuth } from "@/components/trueshort/auth-provider";

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((promiseResolve, promiseReject) => {
    resolve = promiseResolve;
    reject = promiseReject;
  });

  return { promise, reject, resolve };
}

function sessionResponse(user) {
  return {
    ok: true,
    json: async () => ({ ok: true, user }),
  };
}

describe("AuthProvider", () => {
  let container;
  let root;
  let snapshot;

  function Probe() {
    snapshot = useAuth();
    return null;
  }

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    window.localStorage.clear();
    container = document.createElement("div");
    document.body.append(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    root = null;
    snapshot = null;
    vi.unstubAllGlobals();
  });

  it("does not let a stale anonymous session response overwrite a completed sign in", async () => {
    const initialSession = deferred();
    const user = {
      email: "viewer@example.com",
      userId: "user_123",
    };

    vi.stubGlobal("fetch", vi.fn(() => initialSession.promise));

    await act(async () => {
      root = createRoot(container);
      root.render(
        <AuthProvider>
          <Probe />
        </AuthProvider>
      );
    });

    expect(snapshot.loading).toBe(true);

    act(() => {
      snapshot.completeSignIn(user);
    });

    expect(snapshot.loading).toBe(false);
    expect(snapshot.user).toEqual(user);

    await act(async () => {
      initialSession.resolve(sessionResponse(null));
      await initialSession.promise;
    });

    expect(snapshot.loading).toBe(false);
    expect(snapshot.user).toEqual(user);
  });
});
