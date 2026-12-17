"use client";

import { HandleSSOCallback } from "@clerk/nextjs";
import { useRouter } from "next/navigation";

export default function SignUpSSOCallbackPage() {
  const router = useRouter();

  return (
    <div className="flex flex-col items-center gap-3 text-sm text-stone-400">
      <p>Completing sign-up...</p>
      <HandleSSOCallback
        navigateToApp={async ({ decorateUrl }) => {
          await fetch("/api/auth/sync", { method: "POST" }).catch(() => undefined);
          const destination = decorateUrl("/dashboard");
          if (destination.startsWith("http")) {
            window.location.href = destination;
            return;
          }
          router.push(destination);
        }}
        navigateToSignIn={() => {
          router.push("/sign-in");
        }}
        navigateToSignUp={() => {
          router.push("/sign-up");
        }}
      />
    </div>
  );
}
