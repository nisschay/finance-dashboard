"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";

import CashFlowChart from "@/components/CashFlowChart";
import Logo from "@/components/Logo";
import { toMonthTotals } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { demoTrends } from "@/lib/demo";
import { MonthTotals } from "@/lib/types";

type Mode = "sign-in" | "create" | "reset";

const MIN_PASSWORD_LENGTH = 8;

const COPY: Record<Mode, { title: string; submit: string; busy: string }> = {
  "sign-in": { title: "Sign in", submit: "Sign in", busy: "Signing in..." },
  create: { title: "Create account", submit: "Create account", busy: "Creating account..." },
  reset: { title: "Reset password", submit: "Send reset link", busy: "Sending..." },
};

const AUTH_ERRORS: Record<string, string> = {
  "auth/user-not-found": "Email or password is incorrect.",
  "auth/wrong-password": "Email or password is incorrect.",
  "auth/invalid-credential": "Email or password is incorrect.",
  "auth/email-already-in-use": "An account with this email already exists. Sign in instead.",
  "auth/weak-password": "Choose a stronger password.",
  "auth/invalid-email": "Enter a valid email address.",
  "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups and try again.",
  "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
  "auth/network-request-failed": "Could not reach the sign-in service. Check your connection and try again.",
};

const CLOSED_BY_USER = ["auth/popup-closed-by-user", "auth/cancelled-popup-request"];

function GoogleLogo() {
  return (
    <svg viewBox="0 0 18 18" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62z"
      />
      <path
        fill="#34A853"
        d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18z"
      />
      <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33z" />
      <path
        fill="#EA4335"
        d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const { session, signIn, signUp, signInWithGoogle, resetPassword, startDemo } = useAuth();

  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState<"form" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Depends on today's date, so it is drawn in the browser rather than at build time.
  const [preview, setPreview] = useState<MonthTotals[]>([]);

  useEffect(() => setPreview(demoTrends(6).map(toMonthTotals)), []);

  useEffect(() => {
    // An account that fails to load shows its error, and a way to retry, on the dashboard.
    if (session.status === "ready" || session.status === "error") {
      router.replace("/dashboard");
    }
  }, [session.status, router]);

  const changeMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setMessage(null);
  };

  const run = async (kind: "form" | "google", action: () => Promise<void>) => {
    setBusy(kind);
    setError(null);
    setMessage(null);
    try {
      await action();
    } catch (err) {
      const { code, message: detail } = err as { code?: string; message: string };
      if (!code) {
        setError(detail);
      } else if (!CLOSED_BY_USER.includes(code)) {
        setError(AUTH_ERRORS[code] ?? "Something went wrong. Try again.");
      }
    } finally {
      setBusy(null);
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password"));

    void run("form", async () => {
      if (mode === "sign-in") {
        await signIn(email, password);
      } else if (mode === "create") {
        await signUp(String(form.get("name")).trim(), email, password);
      } else {
        await resetPassword(email);
        setMessage("If that address has an account, a reset link is on its way.");
      }
    });
  };

  const copy = COPY[mode];

  return (
    <div className="mx-auto grid max-w-md gap-10 py-6 lg:min-h-[calc(100vh-3rem)] lg:max-w-none lg:grid-cols-[1fr_380px] lg:items-center lg:gap-16">
      <section>
        <div className="flex items-center gap-2 font-semibold">
          <Logo />
          Finance Dashboard
        </div>
        <h1 className="mt-6 text-balance text-3xl font-semibold tracking-tight sm:text-4xl">
          One set of books, the right access for everyone.
        </h1>
        <p className="mt-3 max-w-xl text-balance text-base text-muted">
          Viewers read the numbers, analysts keep the records, and admins manage the team.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={startDemo} className="btn btn-primary h-11 px-5 text-base">
            Explore the demo
          </button>
          <span className="text-muted">Sample data, no account needed</span>
        </div>
        <div className="card mt-10 hidden min-h-[330px] p-5 lg:block">
          <h2 className="mb-6 font-medium">Income and expenses, sample data</h2>
          {preview.length > 0 ? <CashFlowChart months={preview} /> : null}
        </div>
      </section>

      <section className="card p-6 sm:p-7" aria-labelledby="form-title">
        <h2 id="form-title" className="text-lg font-semibold">
          {copy.title}
        </h2>

        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          {mode === "create" ? (
            <div>
              <label htmlFor="name" className="mb-1.5 block font-medium">
                Full name
              </label>
              <input id="name" name="name" autoComplete="name" required maxLength={150} className="field" />
            </div>
          ) : null}

          <div>
            <label htmlFor="email" className="mb-1.5 block font-medium">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field"
            />
          </div>

          {mode !== "reset" ? (
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label htmlFor="password" className="font-medium">
                  Password
                </label>
                {mode === "sign-in" ? (
                  <button type="button" onClick={() => changeMode("reset")} className="link text-xs">
                    Forgot password?
                  </button>
                ) : (
                  <span className="text-xs text-muted">At least {MIN_PASSWORD_LENGTH} characters</span>
                )}
              </div>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete={mode === "create" ? "new-password" : "current-password"}
                required
                minLength={mode === "create" ? MIN_PASSWORD_LENGTH : undefined}
                className="field"
              />
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="notice-error">
              {error}
            </p>
          ) : null}
          {message ? (
            <p role="status" className="rounded-lg bg-raised px-3 py-2">
              {message}
            </p>
          ) : null}

          <button type="submit" disabled={busy !== null} className="btn btn-primary w-full">
            {busy === "form" ? copy.busy : copy.submit}
          </button>
        </form>

        {mode !== "reset" ? (
          <>
            <div className="my-4 flex items-center gap-3 text-xs text-muted">
              <span className="h-px flex-1 bg-line" />
              or
              <span className="h-px flex-1 bg-line" />
            </div>
            <button
              type="button"
              onClick={() => void run("google", signInWithGoogle)}
              disabled={busy !== null}
              className="btn w-full"
            >
              <GoogleLogo />
              {busy === "google" ? "Connecting..." : "Continue with Google"}
            </button>
          </>
        ) : null}

        <p className="mt-5 text-center text-muted">
          {mode === "sign-in" ? "New here? " : mode === "create" ? "Already have an account? " : "Remembered it? "}
          <button
            type="button"
            onClick={() => changeMode(mode === "sign-in" ? "create" : "sign-in")}
            className="link"
          >
            {mode === "sign-in" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </section>
    </div>
  );
}
