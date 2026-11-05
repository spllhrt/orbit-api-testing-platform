"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AuthField } from "@/features/auth/components/auth-field";
import { registerAccount } from "@/features/auth/auth.api";
import { useAuth } from "@/features/auth/hooks/use-auth";
import { ApiRequestError } from "@/services/api-client";

type FieldErrors = Partial<Record<"username" | "email" | "password" | "confirmPassword", string>>;

export default function RegisterPage() {
  const { status } = useAuth();
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (status === "authenticated") router.replace("/dashboard");
  }, [status, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFieldErrors({});
    setFormError(null);
    setSuccess(false);

    const nextErrors: FieldErrors = {};
    const normalizedEmail = email.trim();
    if (!username.trim()) nextErrors.username = "Enter a username.";
    else if (username.trim().length > 50) nextErrors.username = "Username must be 50 characters or fewer.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) nextErrors.email = "Enter a valid email address.";
    if (password.length < 8) nextErrors.password = "Password must be at least 8 characters.";
    else if (new TextEncoder().encode(password).length > 72) nextErrors.password = "Password must not exceed 72 UTF-8 bytes.";
    if (confirmPassword !== password) nextErrors.confirmPassword = "Passwords do not match.";

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setIsSubmitting(true);
    try {
      await registerAccount({ username: username.trim(), email: normalizedEmail, password });
      setPassword("");
      setConfirmPassword("");
      setSuccess(true);
    } catch (requestError) {
      if (requestError instanceof ApiRequestError && requestError.details?.length) {
        const apiFieldErrors: FieldErrors = {};
        for (const detail of requestError.details) {
          if (detail.field === "username" || detail.field === "email" || detail.field === "password") {
            apiFieldErrors[detail.field] = detail.message;
          }
        }
        if (Object.keys(apiFieldErrors).length > 0) setFieldErrors(apiFieldErrors);
        else setFormError(requestError.message);
      } else {
        setFormError(
          requestError instanceof Error ? requestError.message : "Unable to create your account. Please try again.",
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (status === "loading" || status === "authenticated") {
    return <p className="py-16 text-center text-sm text-slate-600" aria-live="polite">Checking sign-in status…</p>;
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 items-center px-5 py-10 sm:px-8">
      <section className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-7 space-y-2">
          <p className="text-sm font-semibold text-indigo-700">Get started</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-950">Create your account</h1>
          <p className="text-sm leading-6 text-slate-600">Register to create your private workspace.</p>
        </div>

        {success ? (
          <div className="space-y-4" role="status">
            <p className="rounded-lg bg-emerald-50 px-3.5 py-3 text-sm text-emerald-800">
              Account created. You can now sign in.
            </p>
            <Link href="/login" className="block rounded-xl bg-indigo-600 px-4 py-3 text-center text-sm font-semibold text-white hover:bg-indigo-700">
              Continue to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <AuthField
              label="Username"
              name="username"
              autoComplete="username"
              required
              maxLength={50}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              error={fieldErrors.username}
              disabled={isSubmitting}
            />
            <AuthField
              label="Email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              error={fieldErrors.email}
              disabled={isSubmitting}
            />
            <AuthField
              label="Password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={fieldErrors.password}
              disabled={isSubmitting}
            />
            <AuthField
              label="Confirm password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              error={fieldErrors.confirmPassword}
              disabled={isSubmitting}
            />

            {formError ? <p role="alert" className="rounded-lg bg-rose-50 px-3.5 py-3 text-sm text-rose-800">{formError}</p> : null}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Creating account…" : "Create account"}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-indigo-700 hover:text-indigo-900">
            Sign in
          </Link>
        </p>
      </section>
    </main>
  );
}
