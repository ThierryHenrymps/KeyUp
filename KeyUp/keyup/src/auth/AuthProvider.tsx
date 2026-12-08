import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi } from "./authApi";
import { AuthContext } from "./authContext";
import type { AuthContextValue, LoginInput, RegisterInput, Session } from "./types";

/**
 * Sessão guardada só em memória (nada em localStorage): um script injetado não encontra
 * o token no armazenamento do navegador, e recarregar a página bloqueia o cofre,
 * como num gerenciador de senhas.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);

  const logout = useCallback(() => setSession(null), []);

  const login = useCallback(async (input: LoginInput) => {
    const res = await authApi.login(input);
    setSession({ token: res.accessToken, user: res.user, expiresAt: Date.now() + res.expiresIn * 1000 });
  }, []);

  const register = useCallback(
    async (input: RegisterInput) => {
      await authApi.register(input);
      await login({ email: input.email, password: input.password });
    },
    [login],
  );

  // Encerra a sessão quando o token expira.
  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(logout, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [session, logout]);

  const value = useMemo<AuthContextValue>(() => ({ session, login, register, logout }), [session, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
