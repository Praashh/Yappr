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

import { GoogleOAuthButton } from "~/components/ui/GoogleOAuthButton";

function VerifyEmailStep({ email }: { email: string }) {
  const { signUp, errors: clerkErrors } = useSignUp();
  const router = useRouter();
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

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
        router.push("/dashboard");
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
    clerkErrors?.fields?.code?.message ||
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
          Check your email
        </h1>
        <p className="m-0 leading-[1.5]">
          We sent a 6-digit code to <strong>{email}</strong>.
        </p>
      </div>

      <form onSubmit={handleVerify} className="flex flex-col gap-5">
        <div className="flex gap-2" onPaste={handleOtpPaste}>
          {([0, 1, 2, 3, 4, 5] as const).map((pos) => (
            <input
              key={pos}
              ref={(el) => {
                otpRefs.current[pos] = el;
              }}
              type="text"
              inputMode="numeric"
              maxLength={1}
              value={otp[pos]}
              onChange={(e) => handleOtpChange(pos, e.target.value)}
              onKeyDown={(e) => handleOtpKeyDown(pos, e)}
              aria-label={`Verification digit ${pos + 1}`}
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

export default function SignUpPage() {
  const clerk = useClerk();
  const { signUp, errors: clerkErrors } = useSignUp();
  const [step, setStep] = useState<"form" | "verify">("form");
  const [firstName, setFirstName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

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
        redirectUrl: "/dashboard",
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

  const displayError =
    error ||
    clerkErrors?.global?.[0]?.message ||
    clerkErrors?.fields?.emailAddress?.message ||
    clerkErrors?.fields?.password?.message ||
    "";

  if (step === "verify") {
    return <VerifyEmailStep email={email} />;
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
          You'll go straight to your first practice.
        </p>
      </div>

      <GoogleOAuthButton
        onClick={handleGoogleSignUp}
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
