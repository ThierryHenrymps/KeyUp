import type { VaultEntry } from "../../services/types";
import { entryTitle, entryTone } from "../types";

export function ItemIcon({ entry, size = 36 }: { entry: VaultEntry; size?: number }) {
  const letter = entryTitle(entry).trim().charAt(0).toUpperCase() || "?";
  return (
    <div className={`ico ${entryTone(entry)}`} aria-hidden="true"
      style={{ width: size, height: size, fontSize: size > 40 ? 22 : 14, display: "grid", placeItems: "center", borderRadius: "var(--radius)", fontWeight: 700, flexShrink: 0 }}>
      {letter}
    </div>
  );
}
