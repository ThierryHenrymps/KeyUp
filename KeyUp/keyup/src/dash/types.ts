import type { EntryKind, VaultEntry } from "../services/types";
import { passwordStrength } from "../lib/passwordGenerator";

export type Filter = "todos" | "senhas" | "arquivos" | "notas" | "favoritos";
export type Tone = "blue" | "purple";

export const KIND_BY_FILTER: Partial<Record<Filter, EntryKind>> = { senhas: "password", arquivos: "file", notas: "note" };

export const KIND_LABEL: Record<EntryKind, string> = { password: "Senha", note: "Nota segura", file: "Arquivo" };

export function entryTitle(e: VaultEntry): string {
  return e.kind === "password" ? e.data.service : e.kind === "note" ? e.data.title : e.data.name;
}

export function entrySubtitle(e: VaultEntry): string {
  if (e.kind === "password") return e.data.username || e.data.url || "Senha";
  if (e.kind === "note") return e.data.category || "Nota segura";
  return [e.data.type, e.data.folder].filter(Boolean).join(" · ") || "Arquivo";
}

export function entryTone(e: VaultEntry): Tone {
  return e.kind === "password" ? "blue" : "purple";
}

/** Campos pesquisáveis. O valor da senha NUNCA entra aqui. */
export function searchFields(e: VaultEntry): string[] {
  if (e.kind === "password") return [e.data.service, e.data.url, e.data.username, e.data.category];
  if (e.kind === "note") return [e.data.title, e.data.content, e.data.category];
  return [e.data.name, e.data.type, e.data.folder, e.data.notes, e.data.description];
}

export function matchesFilter(e: VaultEntry, f: Filter): boolean {
  if (f === "todos") return true;
  if (f === "favoritos") return e.data.favorite;
  return e.kind === KIND_BY_FILTER[f];
}

export function strengthOf(e: VaultEntry): number | null {
  return e.kind === "password" ? passwordStrength(e.data.password) : null;
}

export const strengthLevel = (s: number) =>
  s >= 80 ? { label: "Forte", color: "#3ddc97" } : s >= 55 ? { label: "Média", color: "#ffb84d" } : { label: "Fraca", color: "#ff6b7a" };
