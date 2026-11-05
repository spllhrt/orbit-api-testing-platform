import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../../config/database.js";
import { ApiError } from "../../utils/api-error.js";
import { SESSION_TTL_MS } from "./auth.constants.js";
import type { LoginInput, RegisterInput } from "./auth.schemas.js";
import type { SafeUser } from "./auth.types.js";

const safeUserSelect = {
  id: true,
  username: true,
  email: true,
  createdAt: true,
} as const;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

export async function registerUser(input: RegisterInput): Promise<SafeUser> {
  const email = input.email.trim().toLowerCase();
  const username = input.username.trim();

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existingUser) {
    throw new ApiError(
      409,
      "EMAIL_ALREADY_REGISTERED",
      "An account with that email already exists.",
    );
  }

  const password = await bcrypt.hash(input.password, 12);

  try {
    return await prisma.user.create({
      data: { username, email, password },
      select: safeUserSelect,
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new ApiError(
        409,
        "EMAIL_ALREADY_REGISTERED",
        "An account with that email already exists.",
      );
    }
    throw error;
  }
}

export async function loginUser(
  input: LoginInput,
): Promise<{ user: SafeUser; token: string }> {
  const email = input.email.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !(await bcrypt.compare(input.password, user.password))) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Invalid email or password.");
  }

  const now = new Date();
  await prisma.session.deleteMany({ where: { expiresAt: { lte: now } } });

  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  await prisma.session.create({
    data: { userId: user.id, tokenHash, expiresAt },
  });

  const { id, username, email: normalizedEmail, createdAt } = user;
  return {
    user: { id, username, email: normalizedEmail, createdAt },
    token,
  };
}

export async function findUserForSession(
  token: string,
): Promise<SafeUser | null> {
  const tokenHash = hashToken(token);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: { user: { select: safeUserSelect } },
  });

  if (!session) return null;

  if (session.expiresAt <= new Date()) {
    await prisma.session.deleteMany({ where: { id: session.id } });
    return null;
  }

  return session.user;
}

export async function invalidateSession(token: string): Promise<void> {
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}
