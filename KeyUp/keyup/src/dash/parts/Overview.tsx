import { formatRelative } from "../../lib/format";
import type { EntryKind, VaultEntry } from "../../services/types";
import { Icon, type IconName } from "../icons";
import { entryTitle, KIND_LABEL } from "../types";
import { ItemIcon } from "./ItemIcon";

type Props = {
  userName: string;
  entries: VaultEntry[];
  onAdd: (kind: EntryKind) => void;
  onOpen: (id: string) => void;
};

const STATS: Array<{ kind: EntryKind; label: string; icon: IconName; cta: string }> = [
  { kind: "password", label: "Senhas", icon: "key", cta: "Adicionar senha" },
  { kind: "file", label: "Arquivos", icon: "file", cta: "Adicionar arquivo" },
  { kind: "note", label: "Notas", icon: "note", cta: "Nova nota" },
];

/** Números calculados dos itens reais do usuário, atualizados a cada operação. */
export function Overview({ userName, entries, onAdd, onOpen }: Props) {
  const firstName = userName.split(" ")[0];
  const recent = entries.slice(0, 6);

  if (entries.length === 0) {
    return (
      <div className="overview">
        <div className="ov-empty">
          <span className="ov-empty-ico"><Icon name="shield" size={28} /></span>
          <h1>Bem-vindo ao seu cofre, {firstName}</h1>
          <p>Tudo o que você guardar aqui é cifrado no seu navegador antes de ir para o servidor. Comece adicionando:</p>
          <div className="ov-ctas">
            {STATS.map((s) => (
              <button key={s.kind} className="ov-cta" onClick={() => onAdd(s.kind)}>
                <Icon name={s.icon} size={20} />
                <b>{s.cta}</b>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="overview">
      <h1 className="ov-title">Olá, {firstName}</h1>
      <div className="ov-stats">
        {STATS.map((s) => (
          <button key={s.kind} className="ov-stat" onClick={() => onAdd(s.kind)} title={s.cta}>
            <span className="ov-stat-ico"><Icon name={s.icon} size={18} /></span>
            <b>{entries.filter((e) => e.kind === s.kind).length}</b>
            <span>{s.label}</span>
            <small><Icon name="plus" size={12} /> {s.cta}</small>
          </button>
        ))}
      </div>
      <h2 className="ov-sub">Atividade recente</h2>
      <ul className="ov-recent">
        {recent.map((e) => (
          <li key={e.id}>
            <button onClick={() => onOpen(e.id)}>
              <ItemIcon entry={e} size={32} />
              <span className="ov-r-text">
                <b>{entryTitle(e)}</b>
                <small>{KIND_LABEL[e.kind]} · {e.updatedAt !== e.createdAt ? "atualizado" : "adicionado"} {formatRelative(e.updatedAt)}</small>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
