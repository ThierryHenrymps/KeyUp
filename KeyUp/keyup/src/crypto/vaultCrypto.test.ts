import { describe, expect, it } from "vitest";
import {
  createVaultKey,
  decryptFile,
  decryptJson,
  deriveKeys,
  encryptFile,
  encryptJson,
  openVaultKey,
  randomSalt,
  type KdfParams,
} from "./vaultCrypto";

// Parâmetros leves só para os testes rodarem rápido; o app usa KDF_V1.
const FAST: KdfParams = { memoryKiB: 1024, iterations: 1, parallelism: 1 };
const FORMAT = /^v1\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]+={0,2}$/;

describe("vaultCrypto", () => {
  it("deriva a mesma authKey para a mesma senha e salt, e outra para senha diferente", async () => {
    const salt = randomSalt();
    const a = await deriveKeys("senha mestra longa", salt, FAST);
    const b = await deriveKeys("senha mestra longa", salt, FAST);
    const c = await deriveKeys("senha mestra errada", salt, FAST);
    expect(a.authKey).toBe(b.authKey);
    expect(a.authKey).not.toBe(c.authKey);
    expect(a.authKey).not.toContain("senha");
  });

  it("a chave do cofre só abre com a senha mestra certa", async () => {
    const salt = randomSalt();
    const right = await deriveKeys("senha mestra longa", salt, FAST);
    const { vaultKey, encryptedVaultKey } = await createVaultKey(right.encKey);
    expect(encryptedVaultKey).toMatch(FORMAT);

    const item = await encryptJson(vaultKey, { password: "segredo-123" }, "password");
    const reopened = await openVaultKey((await deriveKeys("senha mestra longa", salt, FAST)).encKey, encryptedVaultKey);
    await expect(decryptJson(reopened, item, "password")).resolves.toEqual({ password: "segredo-123" });

    const wrong = await deriveKeys("senha mestra errada", salt, FAST);
    await expect(openVaultKey(wrong.encKey, encryptedVaultKey)).rejects.toThrow();
  });

  it("cifra itens com nonce novo, no formato aceito pelo servidor, sem texto puro", async () => {
    const { vaultKey } = await createVaultKey((await deriveKeys("x".repeat(12), randomSalt(), FAST)).encKey);
    const one = await encryptJson(vaultKey, { password: "segredo-123" }, "password");
    const two = await encryptJson(vaultKey, { password: "segredo-123" }, "password");
    expect(one).toMatch(FORMAT);
    expect(one).not.toBe(two);
    expect(atob(one.split(".")[2])).not.toContain("segredo");
  });

  it("não deixa usar um blob de senha como se fosse nota", async () => {
    const { vaultKey } = await createVaultKey((await deriveKeys("x".repeat(12), randomSalt(), FAST)).encKey);
    const blob = await encryptJson(vaultKey, { title: "a" }, "password");
    await expect(decryptJson(vaultKey, blob, "note")).rejects.toThrow();
  });

  it("cifra e decifra arquivos byte a byte, e detecta adulteração", async () => {
    const { vaultKey } = await createVaultKey((await deriveKeys("x".repeat(12), randomSalt(), FAST)).encKey);
    const original = crypto.getRandomValues(new Uint8Array(5000));
    const encrypted = await encryptFile(vaultKey, original.buffer);
    expect(encrypted.length).toBe(original.length + 28);

    const decrypted = new Uint8Array(await decryptFile(vaultKey, encrypted.buffer));
    expect(decrypted).toEqual(original);

    encrypted[100] ^= 1;
    await expect(decryptFile(vaultKey, encrypted.buffer)).rejects.toThrow();
  });
});
