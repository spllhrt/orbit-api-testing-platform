"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Workspace } from "@/features/api-testing/components/workspace";
import { useAuth } from "@/features/auth/hooks/use-auth";

export default function DashboardPage() {
  const { user, status, error, refreshUser } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (status === "unauthenticated") router.replace("/login");
  }, [status, router]);
  if (status === "loading" || status === "unauthenticated") return <p className="workspace-check" aria-live="polite">Checking your session…</p>;
  if (status === "error") return <main className="session-error"><section role="alert"><span className="eyebrow">WORKSPACE UNAVAILABLE</span><h1>Could not check your session.</h1><p>{error ?? "Check your connection and try again."}</p><button className="button-primary" onClick={() => void refreshUser()}>Try again</button></section></main>;
  if (!user) return null;
  return <Workspace user={{ username: user.username, email: user.email }} />;
}
