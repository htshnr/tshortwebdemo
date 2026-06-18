// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const authState = vi.hoisted(() => ({
  loading: false,
  signOut: vi.fn(),
  signingOut: false,
  user: {
    email: "viewer@trueshort.local",
  },
}));

vi.mock("@/components/trueshort/auth-provider", () => ({
  useAuth: () => authState,
}));

import { HeaderActions } from "@/components/trueshort/header-actions";

describe("HeaderActions menus", () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    authState.signOut.mockReset();
    container = document.createElement("div");
    document.body.append(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
  });

  it("keeps only one header popover open at a time", () => {
    act(() => {
      root = createRoot(container);
      root.render(<HeaderActions />);
    });

    const notificationsButton = container.querySelector('button[aria-label="Notifications"]');
    const profileButton = container.querySelector('button[aria-label="Profile"]');

    act(() => {
      profileButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(container.textContent).toContain("Signed in as");
    expect(container.textContent).not.toContain("No new notifications!");

    act(() => {
      notificationsButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(container.textContent).toContain("No new notifications!");
    expect(container.textContent).not.toContain("Signed in as");

    act(() => {
      profileButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(container.textContent).toContain("Signed in as");
    expect(container.textContent).not.toContain("No new notifications!");
  });

  it("notifies its parent when the profile menu opens", () => {
    const onProfileOpen = vi.fn();

    act(() => {
      root = createRoot(container);
      root.render(<HeaderActions onProfileOpen={onProfileOpen} />);
    });

    const profileButton = container.querySelector('button[aria-label="Profile"]');

    act(() => {
      profileButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onProfileOpen).toHaveBeenCalledOnce();

    act(() => {
      profileButton.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });

    expect(onProfileOpen).toHaveBeenCalledOnce();
  });
});
