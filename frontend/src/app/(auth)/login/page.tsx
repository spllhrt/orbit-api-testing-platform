"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthField } from "@/features/auth/components/auth-field";
import { loginAccount } from "@/features/auth/auth.api";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { ApiRequestError } from "@/services/api-client";

export default function LoginPage() {
  const { status, setAuthenticatedUser } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (status === "authenticated") router.replace("/dashboard");
  }, [status, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const normalizedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await loginAccount({ email: normalizedEmail, password });
      setAuthenticatedUser(response.data.user);
      router.replace("/dashboard");
    } catch (requestError) {
      setError(
        requestError instanceof ApiRequestError || requestError instanceof Error
          ? requestError.message
          : "Unable to sign in. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (status === "loading" || status === "authenticated") {
    return <p className="py-16 text-center text-sm text-slate-600" aria-live="polite">Checking sign-in status…</p>;
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 items-center px-5 py-12 sm:px-8">
      <section className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-7 space-y-2">
          <p className="text-sm font-semibold text-indigo-700">Welcome back</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Sign in</h1>
          <p className="text-sm leading-6 text-slate-600">Use your account email and password to continue.</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <AuthField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={isSubmitting}
          />
          <AuthField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={isSubmitting}
          />

          {error ? <p role="alert" className="rounded-lg bg-rose-50 px-3.5 py-3 text-sm text-rose-800">{error}</p> : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-200 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Signing in…" : "Sign in"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Don’t have an account?{" "}
          <Link href="/register" className="font-semibold text-indigo-700 hover:text-indigo-900">
            Register
          </Link>
        </p>
      </section>
    </main>
  );
}
