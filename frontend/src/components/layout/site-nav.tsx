"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/features/auth/hooks/use-auth";

export function SiteNav() {
  const { status, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const onLanding = pathname === "/";

  async function handleLogout() {
    setLogoutError(null);
    setIsLoggingOut(true);
    try { await signOut(); router.replace("/"); }
    catch { setLogoutError("Sign out failed. Please try again."); }
    finally { setIsLoggingOut(false); }
  }

  return <header className={`site-header ${onLanding ? "site-header-landing" : ""}`}>
    <nav aria-label="Main navigation" className="site-nav">
      <Link href="/" className="brand-lockup"><span className="orbit-mark" aria-hidden="true"><i /><b /></span><span>ORBIT<small>API WORKSPACE</small></span></Link>
      <button className="menu-toggle" type="button" aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"} aria-expanded={menuOpen} aria-controls="site-navigation" onClick={() => setMenuOpen(!menuOpen)}><span /><span /><span /></button>
      <div id="site-navigation" className={`site-nav-links ${menuOpen ? "is-open" : ""}`}>
        {onLanding && <><a href="#features" onClick={() => setMenuOpen(false)}>Features</a><a href="#documentation" onClick={() => setMenuOpen(false)}>Documentation</a></>}
        {status === "loading" ? <span className="nav-loading" aria-live="polite">Checking session…</span> : status === "authenticated" ? <>
          <Link href="/dashboard" className="nav-dashboard" onClick={() => setMenuOpen(false)}>Dashboard <span>↗</span></Link>
          {!onLanding && <button type="button" className="nav-logout" onClick={handleLogout} disabled={isLoggingOut}>{isLoggingOut ? "Signing out…" : "Logout"}</button>}
        </> : <><Link href="/login" className="nav-login" onClick={() => setMenuOpen(false)}>Sign in</Link><Link href="/register" className="nav-register" onClick={() => setMenuOpen(false)}>Create account <span>↗</span></Link></>}
      </div>
    </nav>
    {logoutError && <p className="nav-error" role="alert">{logoutError}</p>}
  </header>;
}
