import { describe, expect, it } from "vitest";
import { generatePassword, passwordStrength } from "./passwordGenerator";

describe("gerador de senhas", () => {
  it("respeita tamanho e tipos escolhidos", () => {
    for (let i = 0; i < 200; i++) {
      const p = generatePassword({ length: 16, upper: true, lower: false, digits: true, symbols: false });
      expect(p).toHaveLength(16);
      expect(p).toMatch(/^[A-Z2-9]+$/);
      expect(p).toMatch(/[A-Z]/);
      expect(p).toMatch(/[2-9]/);
    }
  });

  it("limita o tamanho e exige ao menos um tipo", () => {
    expect(generatePassword({ length: 500, upper: true, lower: true, digits: true, symbols: true })).toHaveLength(64);
    expect(generatePassword({ length: 1, upper: true, lower: true, digits: true, symbols: true })).toHaveLength(8);
    expect(() => generatePassword({ length: 12, upper: false, lower: false, digits: false, symbols: false })).toThrow();
  });

  it("não repete senhas", () => {
    const set = new Set(Array.from({ length: 500 }, () => generatePassword({ length: 20, upper: true, lower: true, digits: true, symbols: true })));
    expect(set.size).toBe(500);
  });

  it("dá nota baixa para senha fraca e alta para senha gerada", () => {
    expect(passwordStrength("123456")).toBeLessThan(30);
    expect(passwordStrength("aaaaaaaaaaaa")).toBeLessThan(30);
    expect(passwordStrength(generatePassword({ length: 20, upper: true, lower: true, digits: true, symbols: true }))).toBeGreaterThanOrEqual(80);
  });
});
