import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AuthContext } from "./authContext";
import type { AuthContextValue, LoginInput, RegisterInput, Session } from "./types";
import { authService } from "../services/authService";
import { vaultService } from "../services/vaultService";
import { createVaultKey, deriveKeys, openVaultKey, randomSalt } from "../crypto/vaultCrypto";
import { ApiError, configureSession } from "../lib/api";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * Sessão e chave do cofre só em memória (nada em localStorage). Recarregar a página
 * bloqueia o cofre, como num gerenciador de senhas.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const logout = useCallback((message?: string) => {
    setSession(null);
    setNotice(message ?? null);
  }, []);

  // Toda requisição protegida usa o token atual; um 401 encerra a sessão.
  useEffect(() => {
    configureSession(session?.token ?? null, session ? () => logout("Sua sessão expirou. Entre novamente.") : null);
  }, [session, logout]);

  const unlock = useCallback(async (email: string, masterPassword: string, saltFromRegister?: string) => {
    const salt = saltFromRegister ?? (await authService.prelogin(email)).kdfSalt;
    const { authKey, encKey } = await deriveKeys(masterPassword, salt);
    const res = await authService.login(email, authKey);
    const vault = await vaultService.get(res.accessToken);
    let vaultKey: CryptoKey;
    try {
      vaultKey = await openVaultKey(encKey, vault.encryptedVaultKey);
    } catch {
      throw new ApiError(0, "Não foi possível abrir o cofre com essa senha mestra.");
    }
    setNotice(null);
    setSession({ token: res.accessToken, user: res.user, vaultKey, expiresAt: Date.now() + res.expiresIn * 1000 });
  }, []);

  const login = useCallback((input: LoginInput) => unlock(normalizeEmail(input.email), input.password), [unlock]);

  const register = useCallback(
    async (input: RegisterInput) => {
      const email = normalizeEmail(input.email);
      const kdfSalt = randomSalt();
      const { authKey, encKey } = await deriveKeys(input.password, kdfSalt);
      const { encryptedVaultKey } = await createVaultKey(encKey);
      await authService.register({ name: input.name, email, authKey, encryptedVaultKey, kdfSalt });
      await unlock(email, input.password, kdfSalt);
    },
    [unlock],
  );

  // Encerra a sessão quando o token expira, mesmo sem nenhuma requisição.
  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => logout("Sua sessão expirou. Entre novamente."), Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [session, logout]);

  const value = useMemo<AuthContextValue>(
    () => ({ session, notice, login, register, logout }),
    [session, notice, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
