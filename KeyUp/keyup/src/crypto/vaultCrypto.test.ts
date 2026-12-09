import { describe, expect, it } from "vitest";
import {
  createVaultKey,
  decryptFile,
  decryptJson,
  deriveKeys,
  encryptFile,
  encryptJson,
  deriveRecoveryKeys,
  generateRecoveryKey,
  isValidRecoveryKey,
  openVaultKey,
  parseRecoveryKey,
  randomSalt,
  rewrapVaultKey,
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

  it("gera chaves de recuperação de 160 bits, legíveis e sempre diferentes", () => {
    const a = generateRecoveryKey();
    const b = generateRecoveryKey();
    expect(a).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/);
    expect(a).not.toBe(b);
    expect(parseRecoveryKey(a)).toHaveLength(20);
  });

  it("aceita a chave digitada com espaços, minúsculas e letras parecidas, e recusa chaves inválidas", () => {
    const key = generateRecoveryKey();
    const typed = key.toLowerCase().replaceAll("-", " ").replaceAll("0", "o").replaceAll("1", "l");
    expect(parseRecoveryKey(typed)).toEqual(parseRecoveryKey(key));
    expect(isValidRecoveryKey(typed)).toBe(true);
    expect(isValidRecoveryKey(key.slice(0, -1))).toBe(false);
    expect(isValidRecoveryKey(key.slice(0, -1) + "U")).toBe(false);
    expect(isValidRecoveryKey("")).toBe(false);
  });

  it("a chave de recuperação abre o mesmo cofre e permite trocar a senha mestra", async () => {
    const salt = randomSalt();
    const master = await deriveKeys("senha mestra esquecida", salt, FAST);
    const recoveryKey = generateRecoveryKey();
    const rec = await deriveRecoveryKeys(recoveryKey);
    const { vaultKey, encryptedVaultKeyRecovery } = await createVaultKey(master.encKey, rec.encKey);
    expect(encryptedVaultKeyRecovery).toMatch(FORMAT);
    expect(rec.authKey).not.toBe(master.authKey);
    const item = await encryptJson(vaultKey, { password: "segredo-123" }, "password");

    // Recuperação: abre com a chave de recuperação e protege com a nova senha mestra.
    const newSalt = randomSalt();
    const next = await deriveKeys("senha mestra nova", newSalt, FAST);
    const sameRec = await deriveRecoveryKeys(recoveryKey.toLowerCase());
    expect(sameRec.authKey).toBe(rec.authKey);
    const rewrapped = await rewrapVaultKey(
      { key: sameRec.encKey, payload: encryptedVaultKeyRecovery!, kind: "vault-key-recovery" },
      { key: next.encKey, kind: "vault-key" },
    );
    const reopened = await openVaultKey(next.encKey, rewrapped);
    await expect(decryptJson(reopened, item, "password")).resolves.toEqual({ password: "segredo-123" });

    // Chave de recuperação errada não abre; e a cópia de recuperação não serve como chave normal.
    const wrong = await deriveRecoveryKeys(generateRecoveryKey());
    await expect(
      rewrapVaultKey({ key: wrong.encKey, payload: encryptedVaultKeyRecovery!, kind: "vault-key-recovery" }, { key: next.encKey, kind: "vault-key" }),
    ).rejects.toThrow();
    await expect(openVaultKey(rec.encKey, encryptedVaultKeyRecovery!)).rejects.toThrow();
  });
});
