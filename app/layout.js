import { Outfit, Space_Grotesk } from "next/font/google";
import Script from "next/script";
import { AuthProvider } from "@/components/trueshort/auth-provider";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
});

export const metadata = {
  title: "Trueshort",
  description: "Short-form streaming platform built with Next.js App Router and React 19.",
  icons: {
    icon: [
      {
        url: "/pagelogo.png",
        type: "image/png",
        sizes: "64x64",
      },
    ],
    shortcut: "/pagelogo.png",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

const introRestoreGuard = `
(() => {
  function isBackForwardNavigation() {
    return performance
      .getEntriesByType?.("navigation")
      ?.some((entry) => entry.type === "back_forward");
  }

  function clearRestoredIntro(event) {
    if (!event?.persisted && !isBackForwardNavigation()) {
      return;
    }

    window.__trueshortIntroComplete = true;
    document.querySelectorAll(".trueshort-intro").forEach((element) => {
      element.remove();
    });
    window.dispatchEvent(new Event("trueshort:intro-complete"));
  }

  window.addEventListener("pageshow", clearRestoredIntro);
})();
`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${outfit.variable} ${spaceGrotesk.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="min-h-full flex flex-col">
        <Script
          id="intro-restore-guard"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: introRestoreGuard }}
        />
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
