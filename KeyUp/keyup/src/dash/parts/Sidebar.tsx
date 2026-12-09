import { useMemo } from "react";
import logoKeyUp from "../../assets/logoKeyUp.png";
import { useAuth } from "../../auth/authContext";
import { navigate } from "../../lib/router";
import type { VaultEntry } from "../../services/types";
import { Icon, type IconName } from "../icons";
import { matchesFilter, strengthOf, type Filter } from "../types";

const NAV: { key: Filter; label: string; icon: IconName }[] = [
  { key: "todos", label: "Todos os itens", icon: "grid" },
  { key: "senhas", label: "Senhas", icon: "key" },
  { key: "arquivos", label: "Arquivos", icon: "file" },
  { key: "notas", label: "Notas", icon: "note" },
  { key: "favoritos", label: "Favoritos", icon: "star" },
];

type Props = {
  entries: VaultEntry[];
  filter: Filter;
  overview: boolean;
  syncing: boolean;
  failed: boolean;
  onFilter: (f: Filter) => void;
  onOverview: () => void;
  onRecoveryKey: () => void;
};

export function Sidebar({ entries, filter, overview, syncing, failed, onFilter, onOverview, onRecoveryKey }: Props) {
  const score = useMemo(() => {
    const scores = entries.map(strengthOf).filter((s): s is number => s !== null);
    return scores.length ? Math.round(scores.reduce((a, s) => a + s, 0) / scores.length) : null;
  }, [entries]);

  return (
    <aside className="panel side">
      <button type="button" className="brand brand-btn" onClick={onOverview} aria-label="Visão geral do cofre">
        <img src={logoKeyUp} className="brand-mark" alt="" width={34} height={34} />
        KeyUp
      </button>
      <nav aria-label="Categorias">
        <button className="nav" aria-current={overview ? "true" : "false"} onClick={onOverview}>
          <Icon name="home" size={16} />
          Visão geral
        </button>
        {NAV.map((n) => (
          <button key={n.key} className="nav" aria-current={!overview && filter === n.key ? "true" : "false"} onClick={() => onFilter(n.key)}>
            <Icon name={n.icon} size={16} />
            {n.label}
            <span className="n">{entries.filter((e) => matchesFilter(e, n.key)).length}</span>
          </button>
        ))}
      </nav>
      <div className="side-foot">
        <div className="health">
          <small>Saúde das senhas</small>
          <div>
            <b>{score ?? "–"}</b>
            <span style={{ color: "var(--mut)" }}> / 100</span>
          </div>
          <div className="bar">
            <i style={{ width: `${score ?? 0}%` }} />
          </div>
          <div className="sync">
            <span className={`dot ${failed ? "dot-err" : syncing ? "dot-busy" : ""}`} />
            {failed ? "Sem conexão com o cofre" : syncing ? "Sincronizando..." : "Sincronizado"}
          </div>
        </div>
        <AccountBar onRecoveryKey={onRecoveryKey} />
      </div>
    </aside>
  );
}

function AccountBar({ onRecoveryKey }: { onRecoveryKey: () => void }) {
  const { session, logout } = useAuth();
  if (!session) return null;
  const leave = () => {
    logout();
    navigate("/login", { replace: true });
  };
  return (
    <div className="account">
      <div className="account-info">
        <b title={session.user.name}>{session.user.name}</b>
        <small title={session.user.email}>{session.user.email}</small>
      </div>
      <div className="account-actions">
        <button className="account-logout" onClick={onRecoveryKey} title="Chave de recuperação da senha mestra">
          Recuperação
        </button>
        <button className="account-logout" onClick={leave}>
          Sair
        </button>
      </div>
    </div>
  );
}
