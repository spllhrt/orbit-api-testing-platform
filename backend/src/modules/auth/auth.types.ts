import type { User } from "../../generated/prisma/client.js";

export type SafeUser = Pick<User, "id" | "username" | "email" | "createdAt">;
