import { decryptFile, decryptJson, encryptFile, encryptJson } from "../crypto/vaultCrypto";
import { apiDownload, apiRequest } from "../lib/api";
import type { EncryptedFile, FileData, FileItem } from "./types";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

const toItem = async (key: CryptoKey, e: EncryptedFile): Promise<FileItem> => ({
  id: e.id,
  kind: "file",
  createdAt: e.createdAt,
  updatedAt: e.updatedAt ?? e.createdAt,
  data: await decryptJson<FileData>(key, e.encryptedMetadata, "file-metadata"),
});

export const fileService = {
  async list(key: CryptoKey): Promise<FileItem[]> {
    const items = await apiRequest<EncryptedFile[]>("/files");
    return Promise.all(items.map((e) => toItem(key, e)));
  },

  /** Cifra o conteúdo e os metadados no navegador e envia os dois. O servidor nunca vê o arquivo original. */
  async upload(key: CryptoKey, file: File, data: FileData): Promise<FileItem> {
    const encrypted = await encryptFile(key, await file.arrayBuffer());
    const form = new FormData();
    form.append("file", new Blob([encrypted], { type: "application/octet-stream" }), "blob");
    form.append("encryptedMetadata", await encryptJson(key, data, "file-metadata"));
    return toItem(key, await apiRequest<EncryptedFile>("/files", { method: "POST", body: form }));
  },

  async updateMetadata(key: CryptoKey, id: string, data: FileData): Promise<FileItem> {
    const encryptedMetadata = await encryptJson(key, data, "file-metadata");
    return toItem(key, await apiRequest<EncryptedFile>(`/files/${encodeURIComponent(id)}`, { method: "PUT", body: { encryptedMetadata } }));
  },

  /** Baixa o blob cifrado, decifra e salva com o nome e tipo originais. */
  async download(key: CryptoKey, item: FileItem): Promise<void> {
    const encrypted = await apiDownload(`/files/${encodeURIComponent(item.id)}/content`);
    const plain = await decryptFile(key, encrypted);
    const url = URL.createObjectURL(new Blob([plain], { type: item.data.mimeType || "application/octet-stream" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = item.data.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  },

  remove: (id: string) => apiRequest<void>(`/files/${encodeURIComponent(id)}`, { method: "DELETE" }),
};
