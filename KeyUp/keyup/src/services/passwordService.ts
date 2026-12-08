import { decryptJson, encryptJson } from "../crypto/vaultCrypto";
import { apiRequest } from "../lib/api";
import type { EncryptedItem, PasswordData, PasswordItem } from "./types";

const toItem = async (key: CryptoKey, e: EncryptedItem): Promise<PasswordItem> => ({
  id: e.id,
  kind: "password",
  createdAt: e.createdAt,
  updatedAt: e.updatedAt ?? e.createdAt,
  data: await decryptJson<PasswordData>(key, e.encryptedData, "password"),
});

export const passwordService = {
  async list(key: CryptoKey): Promise<PasswordItem[]> {
    const items = await apiRequest<EncryptedItem[]>("/passwords");
    return Promise.all(items.map((e) => toItem(key, e)));
  },
  async create(key: CryptoKey, data: PasswordData): Promise<PasswordItem> {
    const encryptedData = await encryptJson(key, data, "password");
    return toItem(key, await apiRequest<EncryptedItem>("/passwords", { method: "POST", body: { encryptedData } }));
  },
  async update(key: CryptoKey, id: string, data: PasswordData): Promise<PasswordItem> {
    const encryptedData = await encryptJson(key, data, "password");
    return toItem(key, await apiRequest<EncryptedItem>(`/passwords/${encodeURIComponent(id)}`, { method: "PUT", body: { encryptedData } }));
  },
  remove: (id: string) => apiRequest<void>(`/passwords/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
