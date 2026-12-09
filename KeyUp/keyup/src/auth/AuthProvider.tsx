import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AuthContext } from "./authContext";
import type { AuthContextValue, LoginInput, RecoverInput, RegisterInput, Session } from "./types";
import { authService, type RecoverySetup } from "../services/authService";
import { vaultService } from "../services/vaultService";
import {
  createVaultKey,
  deriveKeys,
  deriveRecoveryKeys,
  generateRecoveryKey,
  isValidRecoveryKey,
  openVaultKey,
  randomSalt,
  rewrapVaultKey,
} from "../crypto/vaultCrypto";
import { ApiError, configureSession } from "../lib/api";

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Cria uma chave de recuperação nova e o que vai ao servidor sobre ela. */
async function newRecoveryKey() {
  const recoveryKey = generateRecoveryKey();
  const { authKey, encKey } = await deriveRecoveryKeys(recoveryKey);
  return { recoveryKey, recoveryAuthKey: authKey, recoveryEncKey: encKey };
}

/**
 * Sessão e chave do cofre só em memória (nada em localStorage). Recarregar a página
 * bloqueia o cofre, como num gerenciador de senhas.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingRecoveryKey, setPendingRecoveryKey] = useState<string | null>(null);

  const logout = useCallback((message?: string) => {
    setSession(null);
    setPendingRecoveryKey(null);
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
    setSession({
      token: res.accessToken,
      user: res.user,
      vaultKey,
      hasRecoveryKey: vault.hasRecoveryKey,
      expiresAt: Date.now() + res.expiresIn * 1000,
    });
  }, []);

  const login = useCallback((input: LoginInput) => unlock(normalizeEmail(input.email), input.password), [unlock]);

  const register = useCallback(
    async (input: RegisterInput) => {
      const email = normalizeEmail(input.email);
      const kdfSalt = randomSalt();
      const { authKey, encKey } = await deriveKeys(input.password, kdfSalt);
      const { recoveryKey, recoveryAuthKey, recoveryEncKey } = await newRecoveryKey();
      const { encryptedVaultKey, encryptedVaultKeyRecovery } = await createVaultKey(encKey, recoveryEncKey);
      const recovery: RecoverySetup = { recoveryAuthKey, encryptedVaultKey: encryptedVaultKeyRecovery! };
      await authService.register({ name: input.name, email, authKey, encryptedVaultKey, kdfSalt, recovery });
      await unlock(email, input.password, kdfSalt);
      setPendingRecoveryKey(recoveryKey);
    },
    [unlock],
  );

  const recover = useCallback(
    async (input: RecoverInput) => {
      if (!isValidRecoveryKey(input.recoveryKey)) {
        throw new ApiError(400, "Confira a chave de recuperação.", {
          recoveryKey: "A chave tem 32 letras e números, em grupos de 4.",
        });
      }
      const email = normalizeEmail(input.email);
      const recoveryKeys = await deriveRecoveryKeys(input.recoveryKey);
      const { encryptedVaultKeyRecovery } = await authService.startRecovery(email, recoveryKeys.authKey);

      // Abre a chave do cofre com a chave de recuperação e protege ela com a nova senha mestra.
      const kdfSalt = randomSalt();
      const next = await deriveKeys(input.newPassword, kdfSalt);
      let encryptedVaultKey: string;
      try {
        encryptedVaultKey = await rewrapVaultKey(
          { key: recoveryKeys.encKey, payload: encryptedVaultKeyRecovery, kind: "vault-key-recovery" },
          { key: next.encKey, kind: "vault-key" },
        );
      } catch {
        throw new ApiError(0, "Não foi possível abrir o cofre com essa chave de recuperação.");
      }
      await authService.completeRecovery({
        email,
        recoveryAuthKey: recoveryKeys.authKey,
        authKey: next.authKey,
        encryptedVaultKey,
        kdfSalt,
      });
      await unlock(email, input.newPassword, kdfSalt);
    },
    [unlock],
  );

  const regenerateRecoveryKey = useCallback(
    async (masterPassword: string) => {
      if (!session) throw new ApiError(401, "Sua sessão expirou. Entre novamente.");
      const vault = await vaultService.get();
      const current = await deriveKeys(masterPassword, vault.kdfSalt);
      const { recoveryKey, recoveryAuthKey, recoveryEncKey } = await newRecoveryKey();
      let encryptedVaultKey: string;
      try {
        encryptedVaultKey = await rewrapVaultKey(
          { key: current.encKey, payload: vault.encryptedVaultKey, kind: "vault-key" },
          { key: recoveryEncKey, kind: "vault-key-recovery" },
        );
      } catch {
        throw new ApiError(403, "Senha mestra incorreta.");
      }
      await vaultService.updateRecoveryKey(current.authKey, { recoveryAuthKey, encryptedVaultKey });
      setSession((prev) => (prev ? { ...prev, hasRecoveryKey: true } : prev));
      setPendingRecoveryKey(recoveryKey);
    },
    [session],
  );

  const acknowledgeRecoveryKey = useCallback(() => setPendingRecoveryKey(null), []);

  // Encerra a sessão quando o token expira, mesmo sem nenhuma requisição.
  useEffect(() => {
    if (!session) return;
    const timer = window.setTimeout(() => logout("Sua sessão expirou. Entre novamente."), Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [session, logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      notice,
      login,
      register,
      recover,
      regenerateRecoveryKey,
      pendingRecoveryKey,
      acknowledgeRecoveryKey,
      logout,
    }),
    [session, notice, login, register, recover, regenerateRecoveryKey, pendingRecoveryKey, acknowledgeRecoveryKey, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
