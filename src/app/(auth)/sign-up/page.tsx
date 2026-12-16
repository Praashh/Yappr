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
  const [firstName, setFirstName] = useState("");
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
        ...(firstName.trim() ? { firstName: firstName.trim() } : {}),
      });

      if (error) {
        setError(error.message ?? "Sign-up failed");
        setLoading(false);
        return;
      }

      const verifyResult = await signUp.verifications.sendEmailCode();
      if (verifyResult.error) {
        setError(
          verifyResult.error.message ?? "Failed to send verification code",
        );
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

  const handleVerify = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const code = otp.join("");
      const { error } = await signUp.verifications.verifyEmailCode({ code });

      if (error) {
        setError(error.message ?? "Invalid verification code");
        setLoading(false);
        return;
      }

      if (signUp.status === "complete") {
        await signUp.finalize();
        await fetch("/api/auth/sync", { method: "POST" }).catch(() => undefined);
        router.push("/practice");
      }
    } catch {
      setError("Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    const { error } = await signUp.verifications.sendEmailCode();
    if (error) {
      setError(error.message ?? "Failed to resend code");
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const next = [...otp];
    next[index] = value.slice(-1);
    setOtp(next);
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (
    index: number,
    e: KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    const next = [...otp];
    for (let i = 0; i < 6; i++) {
      next[i] = pasted[i] ?? "";
    }
    setOtp(next);
    const focusIdx = Math.min(pasted.length, 5);
    otpRefs.current[focusIdx]?.focus();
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
            Check your email
          </h1>
          <p className="m-0 leading-[1.5]">
            We sent a 6-digit code to <strong>{email}</strong>.
          </p>
        </div>

        <form onSubmit={handleVerify} className="flex flex-col gap-5">
          <div className="flex gap-2" onPaste={handleOtpPaste}>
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
                aria-label={`Verification digit ${i + 1}`}
                className="h-14 w-12 rounded-[14px] border-2 border-[#3B0A1E] bg-white text-center text-[20px] font-bold text-[#3B0A1E]"
              />
            ))}
          </div>

          {displayError && (
            <p className="m-0 text-[16px] font-semibold text-[#D4220E]">
              {displayError}
            </p>
          )}

          <button
            type="submit"
            disabled={loading || otp.some((d) => !d)}
            className="cta mt-2 flex min-h-[60px] items-center justify-center rounded-full border-0 bg-[#3B0A1E] text-[20px] font-bold text-white disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Verify email"}
          </button>
        </form>

        <button
          type="button"
          onClick={handleResend}
          className="plain self-start border-0 bg-transparent p-0 text-[16px] font-bold text-[#3B0A1E]"
        >
          Didn&apos;t get a code? Resend
        </button>
      </>
    );
  }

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
          Make an account, then start talking
        </h1>
        <p className="m-0 leading-[1.5]">
          You’ll go straight to your first practice.
        </p>
      </div>

      <button
        type="button"
        onClick={handleGoogleSignUp}
        disabled={googleLoading || loading}
        className="cta flex min-h-[56px] w-full items-center justify-center gap-3 rounded-full border-2 border-[#3B0A1E] bg-white px-6 text-[18px] font-bold text-[#3B0A1E] disabled:opacity-50"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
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

      <div className="flex items-center gap-3">
        <div className="h-[2px] flex-1 bg-[#3B0A1E]/20" />
        <span className="text-[15px] font-semibold text-[#3B0A1E]/70">or</span>
        <div className="h-[2px] flex-1 bg-[#3B0A1E]/20" />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <label htmlFor="name" className="font-semibold">
            First name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            autoComplete="given-name"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            className="box-border min-h-[56px] w-full rounded-[14px] border-2 border-[#3B0A1E] bg-white px-[18px] text-[18px] text-[#3B0A1E]"
          />
        </div>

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
              autoComplete="new-password"
              required
              minLength={8}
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
          {loading ? "Creating account..." : "Create account"}
        </button>
      </form>

      <p className="m-0">
        Already have an account?{" "}
        <Link
          href="/sign-in"
          className="inline-block py-2.5 font-bold text-[#3B0A1E] hover:text-[#D4220E]"
        >
          Log in
        </Link>
      </p>
    </>
  );
}
