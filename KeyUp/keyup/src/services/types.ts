/** Como os itens chegam da API: só o blob cifrado e datas. */
export type EncryptedItem = { id: string; encryptedData: string; createdAt: string; updatedAt: string | null };
export type EncryptedFile = { id: string; encryptedMetadata: string; encryptedSize: number; createdAt: string; updatedAt: string | null };

/* ---------- conteúdo decifrado (só existe em memória no navegador) ---------- */

export type PasswordData = {
  service: string;
  url: string;
  username: string;
  password: string;
  category: string;
  notes: string;
  favorite: boolean;
};

export type NoteData = {
  title: string;
  content: string;
  category: string;
  notes: string;
  favorite: boolean;
};

export type FileData = {
  name: string;
  folder: string;
  type: string;
  mimeType: string;
  size: number;
  notes: string;
  description: string;
  favorite: boolean;
};

type Base = { id: string; createdAt: string; updatedAt: string };
export type PasswordItem = Base & { kind: "password"; data: PasswordData };
export type NoteItem = Base & { kind: "note"; data: NoteData };
export type FileItem = Base & { kind: "file"; data: FileData };
export type VaultEntry = PasswordItem | NoteItem | FileItem;
export type EntryKind = VaultEntry["kind"];
