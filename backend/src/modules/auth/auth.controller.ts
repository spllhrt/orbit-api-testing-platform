import type { Request, Response } from "express";
import { ApiError } from "../../utils/api-error.js";
import { getClearCookieOptions, getSessionCookieOptions, SESSION_COOKIE_NAME } from "./auth.cookies.js";
import { loginSchema, registerSchema } from "./auth.schemas.js";
import { invalidateSession, loginUser, registerUser } from "./auth.service.js";

function validationError(issues: Array<{ path: PropertyKey[]; message: string }>): ApiError {
  return new ApiError(
    400,
    "VALIDATION_ERROR",
    "Please check the submitted fields.",
    issues.map((issue) => ({ field: issue.path.map(String).join("."), message: issue.message })),
  );
}

export async function register(req: Request, res: Response): Promise<void> {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);

  const user = await registerUser(parsed.data);
  res.status(201).json({ success: true, data: { user } });
}

export async function login(req: Request, res: Response): Promise<void> {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error.issues);

  const { user, token } = await loginUser(parsed.data);
  res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  res.status(200).json({ success: true, data: { user } });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token: unknown = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof token === "string" && token.length > 0) {
    await invalidateSession(token);
  }

  res.clearCookie(SESSION_COOKIE_NAME, getClearCookieOptions());
  res.status(200).json({ success: true, message: "Logged out." });
}

export function me(req: Request, res: Response): void {
  if (!req.authUser) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required.");
  }
  res.status(200).json({ success: true, data: { user: req.authUser } });
}
