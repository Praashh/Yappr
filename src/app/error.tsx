"use client";

import { useEffect } from "react";
import { captureClientException } from "~/lib/posthog-client";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    captureClientException(error, {
      boundary: "app/error.tsx",
      digest: error.digest,
    });
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center text-[#3B0A1E]">
      <div className="max-w-md rounded-3xl border-2 border-[#3B0A1E] bg-[#FFEDF3] p-8 shadow-[4px_4px_0_#3B0A1E]">
        <h2 className="font-display text-2xl font-bold">
          Something went wrong
        </h2>
        <p className="mt-2 text-sm text-[#3B0A1E]/80">
          We hit an unexpected snag and logged it. Try again to continue your
          session.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-full border-2 border-[#3B0A1E] bg-[#FFD64A] px-6 py-2.5 text-sm font-semibold text-[#3B0A1E] transition-transform hover:-translate-y-0.5"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
