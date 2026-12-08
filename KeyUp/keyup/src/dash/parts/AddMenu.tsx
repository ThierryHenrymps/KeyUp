import { useEffect, useRef, useState } from "react";
import type { EntryKind } from "../../services/types";
import { Icon } from "../icons";

const OPTIONS: Array<[EntryKind, string]> = [
  ["password", "Senha"],
  ["note", "Nota segura"],
  ["file", "Arquivo"],
];

/** Botão "Adicionar": abre direto o formulário certo quando há uma categoria escolhida. */
export function AddMenu({ preferred, onPick }: { preferred?: EntryKind; onPick: (kind: EntryKind) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div className="add-wrap" ref={ref}>
      <button className="add" aria-haspopup={preferred ? undefined : "menu"} aria-expanded={preferred ? undefined : open}
        onClick={() => (preferred ? onPick(preferred) : setOpen((o) => !o))}>
        <Icon name="plus" size={16} />
        Adicionar
      </button>
      {open && (
        <div className="menu" role="menu">
          {OPTIONS.map(([kind, label]) => (
            <button key={kind} role="menuitem" onClick={() => { setOpen(false); onPick(kind); }}>
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
