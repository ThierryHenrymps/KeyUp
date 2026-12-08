import { useId, useState } from "react";
import { Modal } from "../../components/ui/Modal";
import { FormField } from "../../components/ui/FormField";
import { safeUrl } from "../../lib/format";
import { passwordStrength } from "../../lib/passwordGenerator";
import type { PasswordData, PasswordItem } from "../../services/types";
import { strengthLevel } from "../types";
import { FormFooter } from "./FormFooter";
import { PasswordGenerator } from "./PasswordGenerator";
import { useFormSubmit } from "./useFormSubmit";

type Props = {
  entry?: PasswordItem;
  categories: string[];
  onSave: (data: PasswordData, id?: string) => Promise<unknown>;
  onClose: () => void;
  onCopy: (text: string, label: string) => void;
};

const EMPTY: PasswordData = { service: "", url: "", username: "", password: "", category: "", notes: "", favorite: false };

export function PasswordForm({ entry, categories, onSave, onClose, onCopy }: Props) {
  const formId = useId();
  const listId = useId();
  const [data, setData] = useState<PasswordData>(entry?.data ?? EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof PasswordData, string>>>({});
  const [show, setShow] = useState(false);
  const [generator, setGenerator] = useState(false);
  const { saving, error, run } = useFormSubmit();

  const set = (field: keyof PasswordData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setData((d) => ({ ...d, [field]: e.target.value }));
    setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!data.service.trim()) next.service = "Informe o nome do serviço.";
    if (data.url.trim() && !safeUrl(data.url)) next.url = "Endereço inválido. Ex.: https://github.com";
    if (!data.password) next.password = "Informe ou gere uma senha.";
    setErrors(next);
    if (Object.keys(next).length) return;
    const clean: PasswordData = {
      ...data,
      service: data.service.trim(),
      url: data.url.trim() ? safeUrl(data.url) ?? data.url.trim() : "",
      username: data.username.trim(),
      category: data.category.trim(),
      notes: data.notes.trim(),
    };
    void run(async () => {
      await onSave(clean, entry?.id);
      onClose();
    });
  };

  const strength = passwordStrength(data.password);
  const level = strengthLevel(strength);

  return (
    <Modal
      title={entry ? "Editar senha" : "Adicionar senha"}
      onClose={onClose}
      locked={saving}
      footer={<FormFooter formId={formId} saving={saving} onCancel={onClose} />}
    >
      <form id={formId} className="form" onSubmit={submit} noValidate>
        <FormField label="Serviço ou site" error={errors.service}>
          {(id, d) => <input id={id} aria-describedby={d} maxLength={120} placeholder="GitHub" value={data.service} onChange={set("service")} />}
        </FormField>
        <FormField label="Endereço (URL)" optional error={errors.url}>
          {(id, d) => <input id={id} aria-describedby={d} inputMode="url" maxLength={500} placeholder="https://github.com" value={data.url} onChange={set("url")} />}
        </FormField>
        <FormField label="Usuário ou e-mail" optional>
          {(id) => <input id={id} autoComplete="off" maxLength={200} placeholder="voce@exemplo.com" value={data.username} onChange={set("username")} />}
        </FormField>
        <FormField label="Senha" error={errors.password}>
          {(id, d) => (
            <>
              <div className="pw-row">
                <input id={id} aria-describedby={d} type={show ? "text" : "password"} autoComplete="new-password" maxLength={4096}
                  value={data.password} onChange={set("password")} spellCheck={false} />
                <button type="button" className="mini" onClick={() => setShow((s) => !s)}>{show ? "Ocultar" : "Mostrar"}</button>
                <button type="button" className="mini" onClick={() => setGenerator((g) => !g)} aria-expanded={generator}>Gerar</button>
              </div>
              {data.password && (
                <div className="strength-row">
                  <div className="bar strength"><i style={{ width: `${strength}%`, background: level.color }} /></div>
                  <small style={{ color: level.color }}>{level.label}</small>
                </div>
              )}
            </>
          )}
        </FormField>
        {generator && (
          <PasswordGenerator
            onCopy={(p) => onCopy(p, "Senha gerada")}
            onUse={(p) => {
              setData((d) => ({ ...d, password: p }));
              setErrors((er) => ({ ...er, password: undefined }));
              setShow(true);
              setGenerator(false);
            }}
          />
        )}
        <FormField label="Categoria" optional>
          {(id) => (
            <>
              <input id={id} list={listId} maxLength={60} placeholder="Desenvolvimento" value={data.category} onChange={set("category")} />
              <datalist id={listId}>{categories.map((c) => <option key={c} value={c} />)}</datalist>
            </>
          )}
        </FormField>
        <FormField label="Observações" optional>
          {(id) => <textarea id={id} rows={3} maxLength={2000} placeholder="Conta pessoal" value={data.notes} onChange={set("notes")} />}
        </FormField>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
