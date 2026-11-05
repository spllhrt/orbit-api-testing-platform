import { apiRequest } from "@/services/api-client";
import type { AuthUser } from "./auth.types";

type UserResponse = {
  success: true;
  data: { user: AuthUser };
};

export type RegisterPayload = {
  username: string;
  email: string;
  password: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export function registerAccount(payload: RegisterPayload): Promise<UserResponse> {
  return apiRequest<UserResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginAccount(payload: LoginPayload): Promise<UserResponse> {
  return apiRequest<UserResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function fetchCurrentUser(): Promise<UserResponse> {
  return apiRequest<UserResponse>("/api/auth/me");
}

export function logoutAccount(): Promise<{ success: true; message: string }> {
  return apiRequest<{ success: true; message: string }>("/api/auth/logout", {
    method: "POST",
  });
}
