import type { EntryKind, VaultEntry } from "../../services/types";
import { Icon } from "../icons";
import { entrySubtitle, entryTitle, KIND_LABEL } from "../types";
import { AddMenu } from "./AddMenu";
import { ItemIcon } from "./ItemIcon";

type Props = {
  entries: VaultEntry[];
  total: number;
  loading: boolean;
  selectedId: string | null;
  query: string;
  preferredKind?: EntryKind;
  onQuery: (q: string) => void;
  onSelect: (id: string) => void;
  onAdd: (kind: EntryKind) => void;
};

export function ItemList({ entries, total, loading, selectedId, query, preferredKind, onQuery, onSelect, onAdd }: Props) {
  return (
    <section className="panel list-panel">
      <div className="top">
        <label className="search">
          <Icon name="search" size={15} />
          <input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="Buscar no cofre" aria-label="Buscar no cofre" />
        </label>
        <AddMenu preferred={preferredKind} onPick={onAdd} />
      </div>
      <div className="list" role="listbox" aria-label="Itens" aria-busy={loading}>
        {loading ? (
          <div className="skeletons" aria-label="Carregando">
            {Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton" />)}
          </div>
        ) : entries.length === 0 ? (
          <div className="empty">
            {total === 0 ? (
              <>
                <h3>Nada por aqui ainda</h3>
                <p>Adicione seu primeiro item pelo botão acima.</p>
              </>
            ) : query.trim() ? (
              <>
                <h3>Nenhum resultado para "{query.trim()}"</h3>
                <p>A busca ignora acentos e maiúsculas. Tente outra palavra.</p>
              </>
            ) : (
              <>
                <h3>Nenhum item nesta categoria</h3>
                <p>Use o botão Adicionar para criar um.</p>
              </>
            )}
          </div>
        ) : (
          <>
            <h3>{entries.length} {entries.length === 1 ? "item" : "itens"}</h3>
            {entries.map((e) => (
              <button key={e.id} className="row" role="option" aria-selected={e.id === selectedId} onClick={() => onSelect(e.id)}>
                <ItemIcon entry={e} />
                <div>
                  <b>{entryTitle(e)}</b>
                  <span>{entrySubtitle(e)}</span>
                </div>
                {e.data.favorite && <span className="row-star" aria-label="Favorito"><Icon name="star" size={13} /></span>}
                <span className="sr-only">{KIND_LABEL[e.kind]}</span>
              </button>
            ))}
          </>
        )}
      </div>
    </section>
  );
}
