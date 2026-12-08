/** Minúsculas, sem acentos e com espaços normalizados: "Informações  Pessoais" -> "informacoes pessoais". */
export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}@.\-_/:]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Todas as palavras da busca precisam aparecer em algum dos campos, em qualquer ordem. */
export function matchesQuery(query: string, fields: Array<string | undefined>): boolean {
  const terms = normalizeText(query).split(" ").filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normalizeText(fields.filter(Boolean).join(" "));
  return terms.every((term) => haystack.includes(term));
}
