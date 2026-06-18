import { Suspense } from "react";

import { LoginExperience } from "@/components/trueshort/login-experience";

export const metadata = {
  title: "Login | Trueshort",
  description: "Sign in to Trueshort.",
};

export default function LoginPage() {
  // Signed-session redirects happen in proxy.js, keeping this page fully cacheable.
  return (
    <Suspense fallback={null}>
      <LoginExperience />
    </Suspense>
  );
}
