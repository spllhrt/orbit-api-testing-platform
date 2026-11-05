import type { RequestHandler } from "express";
import { SESSION_COOKIE_NAME } from "../modules/auth/auth.constants.js";
import { findUserForSession } from "../modules/auth/auth.service.js";
import { ApiError } from "../utils/api-error.js";

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token: unknown = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof token !== "string" || token.length === 0) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required.");
  }

  const user = await findUserForSession(token);
  if (!user) {
    throw new ApiError(401, "UNAUTHENTICATED", "Authentication is required.");
  }

  req.authUser = user;
  next();
};
