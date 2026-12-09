import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useAuth } from "../auth/authContext";
import { ConfirmDialog } from "../components/ui/ConfirmDialog";
import { matchesQuery } from "../lib/search";
import { useDebounced } from "../lib/useDebounced";
import type { EntryKind, FileItem, NoteItem, PasswordItem, VaultEntry } from "../services/types";
import { FileForm } from "./forms/FileForm";
import { NoteForm } from "./forms/NoteForm";
import { PasswordForm } from "./forms/PasswordForm";
import { ItemDetail } from "./parts/ItemDetail";
import { ItemList } from "./parts/ItemList";
import { Overview } from "./parts/Overview";
import { RecoveryBanner, RecoveryKeyDialog, RegenerateRecoveryDialog } from "./parts/RecoveryKey";
import { Sidebar } from "./parts/Sidebar";
import { entryTitle, KIND_BY_FILTER, matchesFilter, searchFields, type Filter } from "./types";
import { useVault } from "./useVault";
import "./dashboard.css";

type ModalState =
  | { type: "password"; entry?: PasswordItem }
  | { type: "note"; entry?: NoteItem }
  | { type: "file"; entry?: FileItem }
  | { type: "delete"; entry: VaultEntry }
  | { type: "recovery" }
  | null;

function useToast() {
  const [msg, setMsg] = useState("");
  const timer = useRef<number | null>(null);
  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(""), 2200);
  }, []);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);
  return { msg, show };
}

const unique = (values: string[]) =>
  [...new Set(values.map((v) => v.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));

export default function Dashboard() {
  const { session } = useAuth();
  // App só renderiza o dashboard com sessão; a checagem é só para o TypeScript.
  if (!session) return null;
  return <VaultScreen vaultKey={session.vaultKey} userName={session.user.name} />;
}

function VaultScreen({ vaultKey, userName }: { vaultKey: CryptoKey; userName: string }) {
  const vault = useVault(vaultKey);
  const [filter, setFilter] = useState<Filter>("todos");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const { msg, show } = useToast();
  const reduce = useReducedMotion();
  const debouncedQuery = useDebounced(query, 200);
  const { session, pendingRecoveryKey, acknowledgeRecoveryKey } = useAuth();
  const hasRecoveryKey = session?.hasRecoveryKey ?? true;
  const userEmail = session?.user.email ?? "";

  const visible = useMemo(
    () =>
      vault.entries
        .filter((e) => matchesFilter(e, filter) && matchesQuery(debouncedQuery, searchFields(e)))
        .sort((a, b) => entryTitle(a).localeCompare(entryTitle(b), "pt-BR", { sensitivity: "base" })),
    [vault.entries, filter, debouncedQuery],
  );

  // Sem seleção (ou item que saiu do filtro) mostra a visão geral.
  const selected = vault.entries.find((e) => e.id === selectedId) ?? null;
  const showOverview = !selected;

  const categories = useMemo(
    () => unique(vault.entries.flatMap((e) => (e.kind === "file" ? [] : [e.data.category]))),
    [vault.entries],
  );
  const folders = useMemo(() => unique(vault.entries.flatMap((e) => (e.kind === "file" ? [e.data.folder] : []))), [vault.entries]);

  const copy = useCallback(
    (text: string, label: string) => {
      navigator.clipboard
        ?.writeText(text)
        .then(() => show(`${label} copiado`))
        .catch(() => show("Não foi possível copiar"));
    },
    [show],
  );

  const openAdd = (kind: EntryKind) => setModal({ type: kind });
  const openEdit = (e: VaultEntry) => {
    if (e.kind === "password") setModal({ type: "password", entry: e });
    else if (e.kind === "note") setModal({ type: "note", entry: e });
    else setModal({ type: "file", entry: e });
  };

  const afterSave = (message: string) => (entry: VaultEntry) => {
    setSelectedId(entry.id);
    show(message);
    return entry;
  };

  const toggleFavorite = async (e: VaultEntry) => {
    try {
      await vault.toggleFavorite(e);
      show(e.data.favorite ? "Removido dos favoritos" : "Adicionado aos favoritos");
    } catch (err) {
      show(err instanceof Error ? err.message : "Não foi possível salvar");
    }
  };

  const download = async (e: VaultEntry) => {
    setDownloadingId(e.id);
    try {
      await vault.download(e);
      show("Download iniciado");
    } catch (err) {
      show(err instanceof Error ? err.message : "Não foi possível baixar o arquivo");
    } finally {
      setDownloadingId(null);
    }
  };

  const loading = vault.status === "loading";

  return (
    <>
      <div className="dashboard-bg">
        <div className="app">
          <div className="sidebar">
            <Sidebar
              entries={vault.entries}
              filter={filter}
              overview={showOverview}
              syncing={vault.syncing || loading}
              failed={vault.status === "error"}
              onFilter={(f) => {
                setFilter(f);
                setSelectedId(null);
              }}
              onOverview={() => {
                setFilter("todos");
                setQuery("");
                setSelectedId(null);
              }}
              onRecoveryKey={() => setModal({ type: "recovery" })}
            />
          </div>
          <div className="main-panel">
            <div className="list-panel">
              <ItemList
                entries={visible}
                total={vault.entries.length}
                loading={loading}
                selectedId={selectedId}
                query={query}
                preferredKind={KIND_BY_FILTER[filter]}
                onQuery={setQuery}
                onSelect={setSelectedId}
                onAdd={openAdd}
              />
            </div>
            <div className="detail-panel">
              <main className="panel detail">
                {vault.status === "error" ? (
                  <div className="empty">
                    <h3>Não foi possível carregar o cofre</h3>
                    <p>{vault.error}</p>
                    <button className="ghost" onClick={vault.reload}>Tentar de novo</button>
                  </div>
                ) : loading ? (
                  <div className="empty" aria-live="polite">Abrindo o cofre...</div>
                ) : (
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={selected?.id ?? "overview"}
                      initial={reduce ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.16 }}
                    >
                      {selected ? (
                        <>
                          <button className="back-link" onClick={() => setSelectedId(null)}>← Visão geral</button>
                          <ItemDetail
                            entry={selected}
                            onEdit={() => openEdit(selected)}
                            onDelete={() => setModal({ type: "delete", entry: selected })}
                            onFavorite={() => void toggleFavorite(selected)}
                            onDownload={() => void download(selected)}
                            onCopy={copy}
                            downloading={downloadingId === selected.id}
                          />
                        </>
                      ) : (
                        <Overview userName={userName} entries={vault.entries} onAdd={openAdd} onOpen={setSelectedId} />
                      )}
                    </motion.div>
                  </AnimatePresence>
                )}
              </main>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {modal?.type === "password" && (
          <PasswordForm
            key="password"
            entry={modal.entry}
            categories={categories}
            onCopy={copy}
            onClose={() => setModal(null)}
            onSave={(data, id) => vault.savePassword(data, id).then(afterSave(id ? "Senha atualizada" : "Senha salva"))}
          />
        )}
        {modal?.type === "note" && (
          <NoteForm
            key="note"
            entry={modal.entry}
            categories={categories}
            onClose={() => setModal(null)}
            onSave={(data, id) => vault.saveNote(data, id).then(afterSave(id ? "Nota atualizada" : "Nota salva"))}
          />
        )}
        {modal?.type === "file" && (
          <FileForm
            key="file"
            entry={modal.entry}
            folders={folders}
            onClose={() => setModal(null)}
            onUpload={(file, data) => vault.uploadFile(file, data).then(afterSave("Arquivo enviado"))}
            onUpdate={(id, data) => vault.updateFile(id, data).then(afterSave("Arquivo atualizado"))}
          />
        )}
        {modal?.type === "delete" && (
          <ConfirmDialog
            key="delete"
            title="Excluir item?"
            message={`"${entryTitle(modal.entry)}" será excluído do seu cofre. Essa ação não pode ser desfeita.`}
            confirmLabel="Excluir"
            onClose={() => setModal(null)}
            onConfirm={async () => {
              await vault.remove(modal.entry);
              setSelectedId(null);
              show("Item excluído");
            }}
          />
        )}
        {modal?.type === "recovery" && (
          <RegenerateRecoveryDialog key="recovery" hasRecoveryKey={hasRecoveryKey} onClose={() => setModal(null)} />
        )}
        {pendingRecoveryKey && (
          <RecoveryKeyDialog
            key="recovery-key"
            recoveryKey={pendingRecoveryKey}
            email={userEmail}
            onNotify={show}
            onDone={acknowledgeRecoveryKey}
          />
        )}
      </AnimatePresence>

      {!hasRecoveryKey && !pendingRecoveryKey && modal?.type !== "recovery" && (
        <RecoveryBanner onGenerate={() => setModal({ type: "recovery" })} />
      )}

      <div className={"toast " + (msg ? "on" : "")} role="status" aria-live="polite">
        {msg}
      </div>
    </>
  );
}
