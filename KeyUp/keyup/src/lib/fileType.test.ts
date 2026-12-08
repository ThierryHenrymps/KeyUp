import { describe, expect, it } from "vitest";
import { detectFileType } from "./fileType";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
const ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);
const TEXT = new TextEncoder().encode("ola mundo");

describe("detectFileType", () => {
  it("identifica pelo conteúdo", () => {
    expect(detectFileType("documento.pdf", PDF)).toEqual({ label: "PDF", mimeType: "application/pdf" });
    expect(detectFileType("foto.png", PNG).label).toBe("PNG");
    expect(detectFileType("contrato.docx", ZIP).label).toBe("DOCX");
    expect(detectFileType("notas.txt", TEXT)).toEqual({ label: "TXT", mimeType: "text/plain" });
  });

  it("não confia só na extensão", () => {
    expect(() => detectFileType("falso.pdf", PNG)).toThrow(/não corresponde/);
    expect(() => detectFileType("falso.png", TEXT)).toThrow(/não corresponde/);
  });

  it("bloqueia executáveis mesmo renomeados", () => {
    expect(() => detectFileType("programa.exe", EXE)).toThrow(/executáveis/);
    expect(() => detectFileType("foto.txt", EXE)).toThrow(/executáveis/);
  });
});
