import { describe, expect, it } from "vitest";
import { matchesQuery, normalizeText } from "./search";

describe("busca", () => {
  it.each([
    ["github", "GitHub"],
    ["GITHUB", "GitHub"],
    ["gItHuB", "GitHub"],
    ["documentos", "Documentos"],
    ["informacoes", "Informações"],
    ["informacoes pessoais", "Informações pessoais"],
    ["pessoais informações", "Informações pessoais"],
    ["  INFORMAÇÕES   pessoais ", "Informações pessoais"],
    ["joao", "João da Silva"],
  ])("'%s' encontra '%s'", (query, text) => {
    expect(matchesQuery(query, [text])).toBe(true);
  });

  it("procura em vários campos e exige todas as palavras", () => {
    expect(matchesQuery("github desenv", ["GitHub", "https://github.com", "Desenvolvimento"])).toBe(true);
    expect(matchesQuery("github banco", ["GitHub", "Desenvolvimento"])).toBe(false);
  });

  it("busca vazia mostra tudo e campos vazios são ignorados", () => {
    expect(matchesQuery("   ", ["qualquer"])).toBe(true);
    expect(matchesQuery("x", [undefined, ""])).toBe(false);
  });

  it("normaliza acentos, caixa e pontuação", () => {
    expect(normalizeText("Ação, Útil!")).toBe("acao util");
  });
});
