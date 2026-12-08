import { useState, type ReactNode } from "react";
import { formatBytes, formatDate, formatRelative, safeUrl } from "../../lib/format";
import { passwordStrength } from "../../lib/passwordGenerator";
import type { VaultEntry } from "../../services/types";
import { Icon } from "../icons";
import { entryTitle, KIND_LABEL, strengthLevel } from "../types";
import { ItemIcon } from "./ItemIcon";

type Props = {
  entry: VaultEntry;
  onEdit: () => void;
  onDelete: () => void;
  onFavorite: () => void;
  onDownload: () => void;
  onCopy: (text: string, label: string) => void;
  downloading: boolean;
};

function Field({ label, children, actions }: { label: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="f">
      <div className="grow">
        <label>{label}</label>
        {children}
      </div>
      {actions}
    </div>
  );
}

export function ItemDetail({ entry, onEdit, onDelete, onFavorite, onDownload, onCopy, downloading }: Props) {
  // A senha começa oculta. A chave do componente (id do item) reinicia este estado ao trocar de item.
  const [revealed, setRevealed] = useState(false);
  const copy = (text: string, label: string) => (
    <button className="mini" onClick={() => onCopy(text, label)}>Copiar</button>
  );

  return (
    <div>
      <div className="dh">
        <ItemIcon entry={entry} size={56} />
        <div className="dh-title">
          <h1>{entryTitle(entry)}</h1>
          <p>{KIND_LABEL[entry.kind]}</p>
        </div>
        <div className="acts">
          <button className="ghost" onClick={onFavorite} aria-pressed={entry.data.favorite}>
            {entry.data.favorite ? "Desfavoritar" : "Favoritar"}
          </button>
          <button className="ghost" onClick={onEdit}>Editar</button>
          <button className="ghost danger" onClick={onDelete}>Excluir</button>
        </div>
      </div>

      <div className="fields">
        {entry.kind === "password" && (() => {
          const d = entry.data;
          const url = safeUrl(d.url);
          const lv = strengthLevel(passwordStrength(d.password));
          return (
            <>
              {d.username && (
                <Field label="Usuário ou e-mail" actions={copy(d.username, "Usuário")}>
                  <div className="v">{d.username}</div>
                </Field>
              )}
              <Field label="Senha" actions={<>
                <button className="mini" onClick={() => setRevealed((r) => !r)}>{revealed ? "Ocultar" : "Mostrar"}</button>
                {copy(d.password, "Senha")}
              </>}>
                <div className={`v ${revealed ? "mono" : "pw"}`}>{revealed ? d.password : "••••••••••"}</div>
                <div className="strength-row">
                  <div className="bar strength"><i style={{ width: `${passwordStrength(d.password)}%`, background: lv.color }} /></div>
                  <small style={{ color: lv.color }}>{lv.label}</small>
                </div>
              </Field>
              {d.url && (
                <Field label="Site" actions={<>
                  {url && <a className="mini mini-link" href={url} target="_blank" rel="noopener noreferrer">Abrir</a>}
                  {copy(d.url, "Endereço")}
                </>}>
                  <div className="v link">{d.url}</div>
                </Field>
              )}
              {d.category && <Field label="Categoria"><div className="v">{d.category}</div></Field>}
            </>
          );
        })()}

        {entry.kind === "note" && (
          <>
            <Field label="Conteúdo" actions={copy(entry.data.content, "Conteúdo")}>
              <div className="v note-content">{entry.data.content}</div>
            </Field>
            {entry.data.category && <Field label="Categoria"><div className="v">{entry.data.category}</div></Field>}
          </>
        )}

        {entry.kind === "file" && (
          <>
            <Field label="Arquivo" actions={
              <button className="mini mini-primary" onClick={onDownload} disabled={downloading}>
                <Icon name="download" size={14} /> {downloading ? "Baixando..." : "Baixar arquivo"}
              </button>
            }>
              <div className="v">{entry.data.name}</div>
            </Field>
            <Field label="Tipo"><div className="v">{entry.data.type}</div></Field>
            <Field label="Tamanho"><div className="v">{formatBytes(entry.data.size)}</div></Field>
            {entry.data.folder && <Field label="Pasta"><div className="v">{entry.data.folder}</div></Field>}
            {entry.data.description && <Field label="Descrição"><div className="v">{entry.data.description}</div></Field>}
          </>
        )}

        {entry.data.notes && (
          <Field label="Observações">
            <div className="v note">{entry.data.notes}</div>
          </Field>
        )}
      </div>

      <div className="meta">
        <span className="chip"><Icon name="shield" size={14} />Cifrado no seu navegador</span>
        <span className="chip" title={formatDate(entry.createdAt)}>
          <Icon name="clock" size={14} />{entry.kind === "file" ? "Enviado" : "Criado"} {formatRelative(entry.createdAt)}
        </span>
        {entry.updatedAt !== entry.createdAt && (
          <span className="chip" title={formatDate(entry.updatedAt)}>
            <Icon name="refresh" size={14} />Atualizado {formatRelative(entry.updatedAt)}
          </span>
        )}
      </div>
    </div>
  );
}
