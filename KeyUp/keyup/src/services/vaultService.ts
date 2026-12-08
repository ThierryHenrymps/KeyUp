import { apiRequest } from "../lib/api";

export type VaultInfo = {
  id: string;
  name: string;
  encryptedVaultKey: string;
  kdfSalt: string;
  createdAt: string;
  counts: { passwords: number; notes: number; files: number };
};

export const vaultService = {
  get: (token?: string) => apiRequest<VaultInfo>("/vault", token ? { token } : {}),
};
