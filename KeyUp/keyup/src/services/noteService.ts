import { decryptJson, encryptJson } from "../crypto/vaultCrypto";
import { apiRequest } from "../lib/api";
import type { EncryptedItem, NoteData, NoteItem } from "./types";

const toItem = async (key: CryptoKey, e: EncryptedItem): Promise<NoteItem> => ({
  id: e.id,
  kind: "note",
  createdAt: e.createdAt,
  updatedAt: e.updatedAt ?? e.createdAt,
  data: await decryptJson<NoteData>(key, e.encryptedData, "note"),
});

export const noteService = {
  async list(key: CryptoKey): Promise<NoteItem[]> {
    const items = await apiRequest<EncryptedItem[]>("/notes");
    return Promise.all(items.map((e) => toItem(key, e)));
  },
  async create(key: CryptoKey, data: NoteData): Promise<NoteItem> {
    const encryptedData = await encryptJson(key, data, "note");
    return toItem(key, await apiRequest<EncryptedItem>("/notes", { method: "POST", body: { encryptedData } }));
  },
  async update(key: CryptoKey, id: string, data: NoteData): Promise<NoteItem> {
    const encryptedData = await encryptJson(key, data, "note");
    return toItem(key, await apiRequest<EncryptedItem>(`/notes/${encodeURIComponent(id)}`, { method: "PUT", body: { encryptedData } }));
  },
  remove: (id: string) => apiRequest<void>(`/notes/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
