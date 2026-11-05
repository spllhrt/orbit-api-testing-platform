"use client";

import {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ApiRequestError } from "@/services/api-client";
import { fetchCurrentUser, logoutAccount } from "./auth.api";
import type { AuthContextValue, AuthUser } from "./auth.types";

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthContextValue["status"]>("loading");
  const [error, setError] = useState<string | null>(null);
  const initialCheckStarted = useRef(false);

  const refreshUser = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const response = await fetchCurrentUser();
      setUser(response.data.user);
      setStatus("authenticated");
    } catch (requestError) {
      setUser(null);
      if (requestError instanceof ApiRequestError && requestError.status === 401) {
        setStatus("unauthenticated");
        return;
      }
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Unable to check your sign-in status.",
      );
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    if (initialCheckStarted.current) return;
    initialCheckStarted.current = true;
    void refreshUser();
  }, [refreshUser]);

  const setAuthenticatedUser = useCallback((authenticatedUser: AuthUser) => {
    setUser(authenticatedUser);
    setError(null);
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(async () => {
    await logoutAccount();
    setUser(null);
    setError(null);
    setStatus("unauthenticated");
  }, []);

  const value = useMemo(
    () => ({ user, status, error, refreshUser, setAuthenticatedUser, signOut }),
    [user, status, error, refreshUser, setAuthenticatedUser, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
