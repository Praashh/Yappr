"use client";

import { useClerk, useSignIn } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";

import { GoogleOAuthButton } from "~/components/ui/GoogleOAuthButton";

export default function SignInPage() {
  const clerk = useClerk();
  const { signIn, errors: clerkErrors } = useSignIn();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError("");
    if (clerk.status === "error") {
      setError("Clerk failed to load. Please check your Clerk keys and refresh.");
      return;
    }
    if (!clerk.loaded) {
      setError("Authentication is still loading. Please try again in a moment.");
      return;
    }

    setGoogleLoading(true);
    try {
      const result = await signIn.sso({
        strategy: "oauth_google",
        redirectUrl: "/dashboard",
        redirectCallbackUrl: "/sign-in/sso-callback",
      });
      if (result.error) {
        console.error("SSO error:", JSON.stringify(result.error, null, 2));
        setError(
          result.error.message ?? "Google sign-in failed. Please try again.",
        );
      }
    } catch (err) {
      console.error("SSO exception:", err);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error } = await signIn.password({
        identifier: email,
        password,
      });

      if (error) {
        setError(error.message ?? "Invalid email or password");
        return;
      }

      if (signIn.status === "complete") {
        await signIn.finalize();
        await fetch("/api/auth/sync", { method: "POST" }).catch(() => undefined);
        router.push("/dashboard");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const displayError =
    error ||
    clerkErrors?.global?.[0]?.message ||
    clerkErrors?.fields?.identifier?.message ||
    clerkErrors?.fields?.password?.message ||
    "";

  return (
    <>
      <div className="flex flex-col gap-3.5">
        <h1
          className="font-display m-0 leading-none font-black"
          style={{
            fontStretch: "100%",
            fontSize: "clamp(36px, 4vw, 54px)",
            letterSpacing: "-0.015em",
          }}
        >
          Welcome back
        </h1>
        <p className="m-0 leading-[1.5]">
          Log in to pick up where you left off.
        </p>
      </div>

      <GoogleOAuthButton
        onClick={handleGoogleSignIn}
        disabled={googleLoading || loading}
        loading={googleLoading}
      />

      <div className="flex items-center gap-3">
        <div className="h-[2px] flex-1 bg-[#3B0A1E]/20" />
        <span className="text-[15px] font-semibold text-[#3B0A1E]/70">or</span>
        <div className="h-[2px] flex-1 bg-[#3B0A1E]/20" />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="email" className="font-semibold">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="box-border min-h-[56px] w-full rounded-[14px] border-2 border-[#3B0A1E] bg-white px-[18px] text-[18px] text-[#3B0A1E]"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="password" className="font-semibold">
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="box-border min-h-[56px] w-full rounded-[14px] border-2 border-[#3B0A1E] bg-white pr-14 pl-[18px] text-[18px] text-[#3B0A1E]"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute top-1/2 right-3 -translate-y-1/2 border-0 bg-transparent p-1.5 text-[#3B0A1E]/70 hover:text-[#3B0A1E]"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {displayError && (
          <p className="m-0 text-[16px] font-semibold text-[#D4220E]">
            {displayError}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="cta mt-2 flex min-h-[60px] items-center justify-center rounded-full border-0 bg-[#3B0A1E] text-[20px] font-bold text-white disabled:opacity-50"
        >
          {loading ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="m-0">
        New to Yappr?{" "}
        <Link
          href="/sign-up"
          className="inline-block py-2.5 font-bold text-[#3B0A1E] hover:text-[#D4220E]"
        >
          Create account
        </Link>
      </p>
    </>
  );
}
