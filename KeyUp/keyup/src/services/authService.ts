import { apiRequest } from "../lib/api";
import type { User } from "../auth/types";

export type LoginResponse = { accessToken: string; tokenType: "Bearer"; expiresIn: number; user: User };
export type PreloginResponse = { kdf: string; kdfSalt: string };
/** O que vai ao servidor sobre a chave de recuperação. A chave em si nunca sai do navegador. */
export type RecoverySetup = { recoveryAuthKey: string; encryptedVaultKey: string };

export const authService = {
  prelogin: (email: string) => apiRequest<PreloginResponse>("/auth/prelogin", { method: "POST", body: { email }, token: null }),
  /** "password" aqui é a authKey derivada no navegador, nunca a senha mestra. */
  login: (email: string, authKey: string) =>
    apiRequest<LoginResponse>("/auth/login", { method: "POST", body: { email, password: authKey }, token: null }),
  register: (input: {
    name: string;
    email: string;
    authKey: string;
    encryptedVaultKey: string;
    kdfSalt: string;
    recovery: RecoverySetup;
  }) =>
    apiRequest<User>("/auth/register", {
      method: "POST",
      token: null,
      body: {
        name: input.name,
        email: input.email,
        password: input.authKey,
        vault: { encryptedVaultKey: input.encryptedVaultKey, kdfSalt: input.kdfSalt },
        recovery: input.recovery,
      },
    }),
  /** Recuperação, etapa 1: prova que tem a chave e recebe a chave do cofre cifrada com ela. */
  startRecovery: (email: string, recoveryAuthKey: string) =>
    apiRequest<{ encryptedVaultKeyRecovery: string }>("/auth/recovery/start", {
      method: "POST",
      token: null,
      body: { email, recoveryAuthKey },
    }),
  /** Recuperação, etapa 2: nova senha mestra (authKey) e a chave do cofre cifrada com ela. */
  completeRecovery: (input: { email: string; recoveryAuthKey: string; authKey: string; encryptedVaultKey: string; kdfSalt: string }) =>
    apiRequest<void>("/auth/recovery/complete", {
      method: "POST",
      token: null,
      body: {
        email: input.email,
        recoveryAuthKey: input.recoveryAuthKey,
        password: input.authKey,
        vault: { encryptedVaultKey: input.encryptedVaultKey, kdfSalt: input.kdfSalt },
      },
    }),
  me: () => apiRequest<User>("/users/me"),
};
