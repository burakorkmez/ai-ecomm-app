"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { isAuthError } from "@neon/auth/next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth/client";

// method="post" so that even a no-JS submit never puts credentials in the URL.

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Wrong email or password.",
  user_already_exists: "An account with this email already exists. Sign in instead.",
  weak_password: "Choose a stronger password (at least 8 characters).",
};

function errorMessage(error: unknown) {
  if (isAuthError(error)) return MESSAGES[error.code ?? ""] ?? error.message;
  return "Something went wrong. Please try again.";
}

// The OAuth callback must land on a path proxy.ts matches: the proxy finishes Google sign-in there.
const AFTER_AUTH = "/account";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const signUp = mode === "sign-up";
  const [pending, setPending] = useState<"google" | "email" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: "google" | "email", action: () => Promise<unknown>) {
    setPending(kind);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
      setPending(null);
    }
  }

  function google() {
    // Navigates to Google; on success we come back to AFTER_AUTH.
    run("google", () => authClient.signIn.social({ provider: "google", callbackURL: new URL(AFTER_AUTH, location.href).href }));
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    run("email", async () => {
      if (signUp) await authClient.signUp.email({ name: String(form.get("name")), email, password });
      else await authClient.signIn.email({ email, password });
      // Full load on purpose: the client router may hold a pre-sign-in /account (the proxy's redirect to sign-in).
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.assign(AFTER_AUTH);
    });
  }

  return (
    <div className="space-y-6">
      <Button
        type="button"
        variant="outline"
        className="h-12 w-full rounded-full"
        disabled={pending !== null}
        onClick={google}
      >
        <GoogleIcon />
        {pending === "google" ? "Redirecting to Google…" : "Continue with Google"}
      </Button>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or with email
        <span className="h-px flex-1 bg-border" />
      </div>

      <form method="post" className="space-y-4" onSubmit={submit}>
        {signUp && (
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" name="name" autoComplete="name" required className="h-11" />
          </div>
        )}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required className="h-11" />
        </div>
        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <Label htmlFor="password">Password</Label>
            {!signUp && (
              <button
                type="button"
                className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                // ponytail: password reset not wired yet (needs Neon Auth email OTP or custom SMTP for links).
                onClick={() => toast("Password reset is coming soon", { description: "You can still sign in with Google if it’s linked to this email." })}
              >
                Forgot password?
              </button>
            )}
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete={signUp ? "new-password" : "current-password"}
            minLength={signUp ? 8 : undefined}
            required
            className="h-11"
          />
          {signUp && <p className="text-xs text-muted-foreground">At least 8 characters.</p>}
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="h-12 w-full rounded-full" disabled={pending !== null}>
          {pending === "email" ? (signUp ? "Creating account…" : "Signing in…") : signUp ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="text-center text-sm text-muted-foreground">
        {signUp ? "Already have an account? " : "New to Maison? "}
        <Link
          href={signUp ? "/auth/sign-in" : "/auth/sign-up"}
          className="font-medium text-foreground underline underline-offset-4"
        >
          {signUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.18a11 11 0 0 0 0 9.9l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15A10.95 10.95 0 0 0 12 1 11 11 0 0 0 2.18 7.05l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
    </svg>
  );
}
