"use client";

import { useClerk, useSignUp } from "@clerk/nextjs";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
  useRef,
  useState,
} from "react";

export default function SignUpPage() {
  const clerk = useClerk();
  const { signUp, errors: clerkErrors } = useSignUp();
  const router = useRouter();
  const [step, setStep] = useState<"form" | "verify">("form");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleGoogleSignUp = async () => {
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
      const { error } = await signUp.sso({
        strategy: "oauth_google",
        redirectUrl: "/practice",
        redirectCallbackUrl: "/sign-up/sso-callback",
      });
      if (error) {
        console.error("SSO error:", JSON.stringify(error, null, 2));
        setError(error.message ?? "Google sign-up failed. Please try again.");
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
      const { error } = await signUp.password({
        emailAddress: email,
        password,
      });

      if (error) {
        setError(error.message ?? "Sign-up failed");
        setLoading(false);
        return;
      }

      // Send email verification code
      const verifyResult = await signUp.verifications.sendEmailCode();
      if (verifyResult.error) {
        setError(verifyResult.error.message ?? "Failed to send verification code");
        setLoading(false);
        return;
      }

      setStep("verify");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value.slice(-1);
    setOtp(newOtp);
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    const newOtp = [...otp];
    for (let i = 0; i < pasted.length; i++) {
      newOtp[i] = pasted[i] ?? "";
    }
    setOtp(newOtp);
    const focusIdx = Math.min(pasted.length, 5);
    otpRefs.current[focusIdx]?.focus();
  };

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { error } = await signUp.verifications.verifyEmailCode({
        code: otp.join(""),
      });

      if (error) {
        setError(error.message ?? "Verification failed");
        setLoading(false);
        return;
      }

      if (signUp.status === "complete") {
        await signUp.finalize();
        router.push("/practice");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    try {
      const { error } = await signUp.verifications.sendEmailCode();
      if (error) {
        setError(error.message ?? "Failed to resend code");
        return;
      }
      setOtp(["", "", "", "", "", ""]);
      setError("");
    } catch {
      setError("Failed to resend code");
    }
  };

  const displayError =
    error ||
    clerkErrors?.global?.[0]?.message ||
    clerkErrors?.fields?.emailAddress?.message ||
    clerkErrors?.fields?.password?.message ||
    clerkErrors?.fields?.code?.message ||
    "";

  if (step === "verify") {
    return (
      <div className="w-full max-w-md">
        <div className="rounded-2xl border border-stone-800 bg-stone-900 p-8">
          <h1 className="mb-2 text-2xl font-bold text-stone-100">
            Check your email
          </h1>
          <p className="mb-6 text-sm text-stone-400">
            We sent a 6-digit code to{" "}
            <span className="text-stone-200">{email}</span>
          </p>

          <form onSubmit={handleVerify} className="space-y-4">
            <div className="flex justify-center gap-2" onPaste={handleOtpPaste}>
              {otp.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    otpRefs.current[i] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(i, e)}
                  className="h-12 w-12 rounded-lg border border-stone-700 bg-stone-800 text-center text-lg font-semibold text-stone-100 outline-none transition focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                />
              ))}
            </div>

            {displayError && (
              <p className="text-center text-sm text-red-400">{displayError}</p>
            )}

            <button
              type="submit"
              disabled={loading || otp.some((d) => !d)}
              className="w-full rounded-lg bg-orange-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
            >
              {loading ? "Verifying..." : "Verify email"}
            </button>
          </form>

          <button
            onClick={handleResend}
            className="mt-4 w-full text-center text-sm text-stone-400 transition hover:text-stone-200"
          >
            Didn&apos;t get a code? Resend
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md">
      <div className="rounded-2xl border border-stone-800 bg-stone-900 p-8">
        <h1 className="mb-2 text-2xl font-bold text-stone-100">
          Create your account
        </h1>
        <p className="mb-6 text-sm text-stone-400">
          Start speaking more confidently today
        </p>

        <button
          type="button"
          onClick={handleGoogleSignUp}
          disabled={googleLoading || loading}
          className="flex w-full items-center justify-center gap-3 rounded-lg border border-stone-700 bg-stone-800 px-4 py-3 text-sm font-medium text-stone-200 transition hover:bg-stone-700 disabled:opacity-50"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
        </button>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-stone-700" />
          <span className="text-xs text-stone-500">or</span>
          <div className="h-px flex-1 bg-stone-700" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1 block text-sm font-medium text-stone-300"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-3 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1 block text-sm font-medium text-stone-300"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-stone-700 bg-stone-800 px-4 py-3 pr-12 text-sm text-stone-100 placeholder-stone-500 outline-none transition focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                placeholder="Min. 8 characters"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-300"
              >
                {showPassword ? (
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                  </svg>
                ) : (
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          {displayError && <p className="text-sm text-red-400">{displayError}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-orange-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:opacity-50"
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-400">
          Already have an account?{" "}
          <Link href="/sign-in" className="text-orange-500 hover:text-orange-400">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
