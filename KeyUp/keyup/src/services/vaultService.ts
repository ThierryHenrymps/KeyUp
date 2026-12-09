import { apiRequest } from "../lib/api";
import type { RecoverySetup } from "./authService";

export type VaultInfo = {
  id: string;
  name: string;
  encryptedVaultKey: string;
  kdfSalt: string;
  createdAt: string;
  hasRecoveryKey: boolean;
  counts: { passwords: number; notes: number; files: number };
};

export const vaultService = {
  get: (token?: string) => apiRequest<VaultInfo>("/vault", token ? { token } : {}),
  /** Gera ou troca a chave de recuperação. currentAuthKey é a authKey da senha mestra atual. */
  updateRecoveryKey: (currentAuthKey: string, recovery: RecoverySetup) =>
    apiRequest<void>("/vault/recovery-key", { method: "PUT", body: { currentPassword: currentAuthKey, recovery } }),
};
