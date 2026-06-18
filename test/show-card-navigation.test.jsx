// @vitest-environment happy-dom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({
  prefetch: vi.fn(),
  push: vi.fn(),
}));
const linkStatus = vi.hoisted(() => ({
  pending: false,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));

vi.mock("next/link", () => ({
  default: ({ children, href, onClick, prefetch, ...props }) => (
    <a href={href} onClick={onClick} {...props}>
      {children}
    </a>
  ),
  useLinkStatus: () => linkStatus,
}));

vi.mock("next/image", () => ({
  default: ({ alt = "", fill, src, ...props }) => <img alt={alt} src={src} {...props} />,
}));

import { ShowCard } from "@/components/trueshort/show-card";

const show = {
  coverImageUrl: "/cover.jpg",
  description: "A tense thriller told in miniature.",
  genres: ["Thriller"],
  rating: 4.5,
  slug: "iron-veil",
  title: "Iron Veil",
  trailerVideoUrl: "/trailer.mp4",
};

const secondShow = {
  ...show,
  coverImageUrl: "/second-cover.jpg",
  slug: "glass-lake",
  title: "Glass Lake",
  trailerVideoUrl: "/second-trailer.mp4",
};

describe("ShowCard navigation", () => {
  let container;
  let root;

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true;
    linkStatus.pending = false;
    router.prefetch.mockReset();
    router.push.mockReset();
    window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    window.HTMLMediaElement.prototype.pause = vi.fn();
    container = document.createElement("div");
    document.body.append(container);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    container?.remove();
    vi.useRealTimers();
  });

  it("uses document navigation for ordinary watch clicks without sticky local loading state", () => {
    act(() => {
      root = createRoot(container);
      root.render(<ShowCard show={show} canPreview={false} />);
    });

    const link = container.querySelector('a[href="/watch/iron-veil"]');
    let wasNotCancelled;

    act(() => {
      wasNotCancelled = link.dispatchEvent(
        new MouseEvent("click", { bubbles: true, button: 0, cancelable: true })
      );
    });

    expect(wasNotCancelled).toBe(false);
    expect(router.push).not.toHaveBeenCalled();
    expect(container.textContent).not.toContain("Opening");
  });

  it("shows real Next link pending feedback when the card navigation is pending", () => {
    linkStatus.pending = true;

    act(() => {
      root = createRoot(container);
      root.render(<ShowCard show={show} canPreview={false} />);
    });

    expect(container.textContent).toContain("Loading");
    expect(container.textContent).not.toContain("Opening");
  });

  it("toggles mobile trailer playback without navigating and resets when the trailer ends", async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(<ShowCard show={show} canPreview={false} />);
    });

    const playButton = container.querySelector('button[aria-label="Play Iron Veil trailer"]');
    const link = container.querySelector('a[href="/watch/iron-veil"]');

    await act(async () => {
      playButton.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(router.push).not.toHaveBeenCalled();
    expect(link.querySelector("video")).not.toBeNull();
    expect(window.HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(container.querySelector('button[aria-label="Pause Iron Veil trailer"]')).not.toBeNull();

    await act(async () => {
      link.querySelector("video").dispatchEvent(new Event("ended", { bubbles: true }));
    });

    expect(container.querySelector('button[aria-label="Play Iron Veil trailer"]')).not.toBeNull();
  });

  it("pauses other show-card trailers when a new show-card trailer starts", async () => {
    await act(async () => {
      root = createRoot(container);
      root.render(
        <>
          <ShowCard show={show} canPreview={false} />
          <ShowCard show={secondShow} canPreview={false} />
        </>
      );
    });

    await act(async () => {
      container
        .querySelector('button[aria-label="Play Iron Veil trailer"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(container.querySelector('button[aria-label="Pause Iron Veil trailer"]')).not.toBeNull();

    await act(async () => {
      container
        .querySelector('button[aria-label="Play Glass Lake trailer"]')
        .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });

    expect(container.querySelector('button[aria-label="Play Iron Veil trailer"]')).not.toBeNull();
    expect(container.querySelector('button[aria-label="Pause Glass Lake trailer"]')).not.toBeNull();
    expect(router.push).not.toHaveBeenCalled();
  });
});
