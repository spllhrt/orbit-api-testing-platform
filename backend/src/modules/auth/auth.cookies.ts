import type { CookieOptions } from "express";
import { SESSION_COOKIE_NAME, SESSION_TTL_MS } from "./auth.constants.js";

export { SESSION_COOKIE_NAME };

export function getSessionCookieOptions(): CookieOptions {
  const production = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    secure: production,
    sameSite: production ? "none" : "lax",
    path: "/",
    maxAge: SESSION_TTL_MS,
  };
}

export function getClearCookieOptions(): CookieOptions {
  const { maxAge: _maxAge, ...options } = getSessionCookieOptions();
  return options;
}
