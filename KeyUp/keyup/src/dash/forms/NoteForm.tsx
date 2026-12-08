import { useId, useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";
import type { NoteData, NoteItem } from "../../services/types";
import { FormFooter } from "./FormFooter";
import { useFormSubmit } from "./useFormSubmit";

type Props = {
  entry?: NoteItem;
  categories: string[];
  onSave: (data: NoteData, id?: string) => Promise<unknown>;
  onClose: () => void;
};

const EMPTY: NoteData = { title: "", content: "", category: "", notes: "", favorite: false };
const MAX_CONTENT = 200_000;

export function NoteForm({ entry, categories, onSave, onClose }: Props) {
  const formId = useId();
  const listId = useId();
  const [data, setData] = useState<NoteData>(entry?.data ?? EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof NoteData, string>>>({});
  const { saving, error, run } = useFormSubmit();

  const set = (field: keyof NoteData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setData((d) => ({ ...d, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!data.title.trim()) next.title = "Dê um título para a nota.";
    if (!data.content.trim()) next.content = "Escreva o conteúdo da nota.";
    setErrors(next);
    if (Object.keys(next).length) return;
    void run(async () => {
      await onSave({ ...data, title: data.title.trim(), category: data.category.trim(), notes: data.notes.trim() }, entry?.id);
      onClose();
    });
  };

  return (
    <Modal title={entry ? "Editar nota" : "Nova nota"} onClose={onClose} locked={saving}
      footer={<FormFooter formId={formId} saving={saving} onCancel={onClose} />}>
      <form id={formId} className="form" onSubmit={submit} noValidate>
        <FormField label="Título" error={errors.title}>
          {(id, d) => <input id={id} aria-describedby={d} maxLength={150} placeholder="Informações importantes" value={data.title} onChange={set("title")} />}
        </FormField>
        <FormField label="Conteúdo" error={errors.content} hint={`${data.content.length.toLocaleString("pt-BR")} / ${MAX_CONTENT.toLocaleString("pt-BR")} caracteres`}>
          {(id, d) => <textarea id={id} aria-describedby={d} rows={10} maxLength={MAX_CONTENT} className="note-area" value={data.content} onChange={set("content")} />}
        </FormField>
        <FormField label="Categoria" optional>
          {(id) => (
            <>
              <input id={id} list={listId} maxLength={60} placeholder="Pessoal" value={data.category} onChange={set("category")} />
              <datalist id={listId}>{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </>
          )}
        </FormField>
        <FormField label="Observações" optional>
          {(id) => <textarea id={id} rows={2} maxLength={2000} value={data.notes} onChange={set("notes")} />}
        </FormField>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
