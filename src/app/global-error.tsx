"use client";

import { useEffect } from "react";
import { Figtree } from "next/font/google";
import { captureClientException } from "~/lib/posthog-client";

const figtree = Figtree({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-figtree",
});

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureClientException(error, {
      boundary: "app/global-error.tsx",
      digest: error.digest,
    });
  }, [error]);

  return (
    <html lang="en" className={figtree.variable}>
      <body className="flex min-h-screen items-center justify-center bg-[#FFB0CE] px-6 font-sans text-[#3B0A1E] antialiased">
        <div className="max-w-md rounded-3xl border-2 border-[#3B0A1E] bg-[#FFEDF3] p-8 text-center shadow-[4px_4px_0_#3B0A1E]">
          <h2 className="text-2xl font-bold">Something went wrong</h2>
          <p className="mt-2 text-sm opacity-80">
            An unexpected error occurred. Please reload to continue.
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 rounded-full border-2 border-[#3B0A1E] bg-[#FFD64A] px-6 py-2.5 text-sm font-semibold text-[#3B0A1E]"
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
