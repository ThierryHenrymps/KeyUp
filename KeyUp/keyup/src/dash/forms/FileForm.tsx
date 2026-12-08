import { useId, useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";
import { detectFileType, readHead } from "../../lib/fileType";
import { formatBytes } from "../../lib/format";
import { MAX_FILE_BYTES } from "../../services/fileService";
import type { FileData, FileItem } from "../../services/types";
import { FormFooter } from "./FormFooter";
import { useFormSubmit } from "./useFormSubmit";

type Props = {
  /** Com entry: edita só as informações. Sem entry: envia um arquivo novo. */
  entry?: FileItem;
  folders: string[];
  onUpload: (file: File, data: FileData) => Promise<unknown>;
  onUpdate: (id: string, data: FileData) => Promise<unknown>;
  onClose: () => void;
};

const EMPTY: FileData = { name: "", folder: "", type: "", mimeType: "", size: 0, notes: "", description: "", favorite: false };

export function FileForm({ entry, folders, onUpload, onUpdate, onClose }: Props) {
  const formId = useId();
  const listId = useId();
  const [file, setFile] = useState<File | null>(null);
  const [data, setData] = useState<FileData>(entry?.data ?? EMPTY);
  const [errors, setErrors] = useState<{ file?: string; name?: string }>({});
  const { saving, error, run } = useFormSubmit();

  const set = (field: keyof FileData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setData((d) => ({ ...d, [field]: e.target.value }));
    if (field === "name") setErrors((er) => ({ ...er, name: undefined }));
  };

  const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0] ?? null;
    setFile(null);
    setErrors({});
    if (!picked) return;
    if (picked.size === 0) return setErrors({ file: "O arquivo está vazio." });
    if (picked.size > MAX_FILE_BYTES) return setErrors({ file: `O limite é ${formatBytes(MAX_FILE_BYTES)}. Este tem ${formatBytes(picked.size)}.` });
    try {
      const type = detectFileType(picked.name, await readHead(picked), picked.type);
      setFile(picked);
      setData((d) => ({ ...d, name: picked.name, type: type.label, mimeType: type.mimeType, size: picked.size }));
    } catch (err) {
      e.target.value = "";
      setErrors({ file: err instanceof Error ? err.message : "Arquivo não aceito." });
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!entry && !file) next.file = "Selecione um arquivo.";
    if (!data.name.trim()) next.name = "Informe o nome do arquivo.";
    setErrors(next);
    if (Object.keys(next).length) return;
    const clean = { ...data, name: data.name.trim(), folder: data.folder.trim(), notes: data.notes.trim(), description: data.description.trim() };
    void run(async () => {
      if (entry) await onUpdate(entry.id, clean);
      else await onUpload(file as File, clean);
      onClose();
    });
  };

  return (
    <Modal title={entry ? "Editar arquivo" : "Adicionar arquivo"} onClose={onClose} locked={saving}
      footer={<FormFooter formId={formId} saving={saving} onCancel={onClose} label={entry ? "Salvar" : "Enviar"} />}>
      <form id={formId} className="form" onSubmit={submit} noValidate>
        {!entry && (
          <FormField label="Arquivo" error={errors.file} hint={`Até ${formatBytes(MAX_FILE_BYTES)}. É cifrado no seu navegador antes do envio.`}>
            {(id, d) => <input id={id} aria-describedby={d} type="file" className="file-input" onChange={pick} />}
          </FormField>
        )}
        {(file || entry) && (
          <div className="file-facts">
            <span><b>Tipo</b> {data.type}</span>
            <span><b>Tamanho</b> {formatBytes(data.size)}</span>
          </div>
        )}
        <FormField label="Nome do arquivo" error={errors.name}>
          {(id, d) => <input id={id} aria-describedby={d} maxLength={200} value={data.name} onChange={set("name")} />}
        </FormField>
        <FormField label="Pasta ou categoria" optional>
          {(id) => (
            <>
              <input id={id} list={listId} maxLength={60} placeholder="Documentos pessoais" value={data.folder} onChange={set("folder")} />
              <datalist id={listId}>{folders.map((c) => <option key={c} value={c} />)}</datalist>
            </>
          )}
        </FormField>
        <FormField label="Descrição" optional>
          {(id) => <input id={id} maxLength={300} value={data.description} onChange={set("description")} />}
        </FormField>
        <FormField label="Observações" optional>
          {(id) => <textarea id={id} rows={3} maxLength={2000} placeholder="Documento importante" value={data.notes} onChange={set("notes")} />}
        </FormField>
        {saving && !entry && <p className="form-hint">Cifrando e enviando...</p>}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
