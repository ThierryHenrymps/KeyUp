import { useCallback, useEffect, useState } from "react";
import { fileService } from "../services/fileService";
import { noteService } from "../services/noteService";
import { passwordService } from "../services/passwordService";
import type { FileData, NoteData, PasswordData, VaultEntry } from "../services/types";

type Status = "loading" | "ready" | "error";

const byUpdated = (a: VaultEntry, b: VaultEntry) => b.updatedAt.localeCompare(a.updatedAt);

/**
 * Estado do cofre do usuário logado: carrega, decifra e mantém a lista atualizada após cada operação.
 * Toda chamada vai pelos services; o backend decide de quem são os dados pelo token.
 */
export function useVault(vaultKey: CryptoKey) {
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(0);

  const fetchAll = useCallback(async () => {
    try {
      const [passwords, notes, files] = await Promise.all([
        passwordService.list(vaultKey),
        noteService.list(vaultKey),
        fileService.list(vaultKey),
      ]);
      setEntries([...passwords, ...notes, ...files].sort(byUpdated));
      setError(null);
      setStatus("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível carregar o cofre.");
      setStatus("error");
    }
  }, [vaultKey]);

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  const reload = useCallback(() => {
    setStatus("loading");
    void fetchAll();
  }, [fetchAll]);

  /** Roda uma operação marcando o cofre como "sincronizando" e aplica o resultado na lista. */
  const track = useCallback(async <T,>(op: () => Promise<T>): Promise<T> => {
    setBusy((n) => n + 1);
    try {
      return await op();
    } finally {
      setBusy((n) => n - 1);
    }
  }, []);

  const upsert = useCallback((entry: VaultEntry) => {
    setEntries((prev) => [entry, ...prev.filter((e) => e.id !== entry.id)].sort(byUpdated));
    return entry;
  }, []);

  const savePassword = useCallback(
    (data: PasswordData, id?: string) =>
      track(async () => upsert(id ? await passwordService.update(vaultKey, id, data) : await passwordService.create(vaultKey, data))),
    [track, upsert, vaultKey],
  );

  const saveNote = useCallback(
    (data: NoteData, id?: string) =>
      track(async () => upsert(id ? await noteService.update(vaultKey, id, data) : await noteService.create(vaultKey, data))),
    [track, upsert, vaultKey],
  );

  const uploadFile = useCallback(
    (file: File, data: FileData) => track(async () => upsert(await fileService.upload(vaultKey, file, data))),
    [track, upsert, vaultKey],
  );

  const updateFile = useCallback(
    (id: string, data: FileData) => track(async () => upsert(await fileService.updateMetadata(vaultKey, id, data))),
    [track, upsert, vaultKey],
  );

  const remove = useCallback(
    (entry: VaultEntry) =>
      track(async () => {
        const service = entry.kind === "password" ? passwordService : entry.kind === "note" ? noteService : fileService;
        await service.remove(entry.id);
        setEntries((prev) => prev.filter((e) => e.id !== entry.id));
      }),
    [track],
  );

  const toggleFavorite = useCallback(
    (entry: VaultEntry) => {
      if (entry.kind === "password") return savePassword({ ...entry.data, favorite: !entry.data.favorite }, entry.id);
      if (entry.kind === "note") return saveNote({ ...entry.data, favorite: !entry.data.favorite }, entry.id);
      return updateFile(entry.id, { ...entry.data, favorite: !entry.data.favorite });
    },
    [savePassword, saveNote, updateFile],
  );

  const download = useCallback(
    (entry: VaultEntry) => {
      if (entry.kind !== "file") return Promise.resolve();
      return track(() => fileService.download(vaultKey, entry));
    },
    [track, vaultKey],
  );

  return { entries, status, error, syncing: busy > 0, reload, savePassword, saveNote, uploadFile, updateFile, remove, toggleFavorite, download };
}

export type VaultApi = ReturnType<typeof useVault>;
