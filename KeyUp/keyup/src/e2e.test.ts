/**
 * Teste ponta a ponta contra um backend rodando de verdade (PostgreSQL + Spring Boot).
 * Usa os mesmos services e a mesma criptografia do navegador.
 * Só roda com KEYUP_E2E_API, ex.: KEYUP_E2E_API=http://localhost:8080/api npm test
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

declare const process: { env: Record<string, string | undefined> };
const API = process.env.KEYUP_E2E_API;

describe.skipIf(!API)("E2E: cofre individual", () => {
  type Mods = {
    api: typeof import("./lib/api");
    crypto: typeof import("./crypto/vaultCrypto");
    auth: typeof import("./services/authService");
    vault: typeof import("./services/vaultService");
    pw: typeof import("./services/passwordService");
    notes: typeof import("./services/noteService");
    files: typeof import("./services/fileService");
  };
  let m: Mods;
  const stamp = Date.now();

  beforeAll(async () => {
    vi.stubEnv("VITE_API_URL", API!);
    m = {
      api: await import("./lib/api"),
      crypto: await import("./crypto/vaultCrypto"),
      auth: await import("./services/authService"),
      vault: await import("./services/vaultService"),
      pw: await import("./services/passwordService"),
      notes: await import("./services/noteService"),
      files: await import("./services/fileService"),
    };
  });

  /** Mesmo fluxo do AuthProvider: cadastro com cofre cifrado e chave de recuperação, depois login. */
  async function signUpAndUnlock(email: string, master: string) {
    const salt = m.crypto.randomSalt();
    const keys = await m.crypto.deriveKeys(master, salt);
    const recoveryKey = m.crypto.generateRecoveryKey();
    const rec = await m.crypto.deriveRecoveryKeys(recoveryKey);
    const { encryptedVaultKey, encryptedVaultKeyRecovery } = await m.crypto.createVaultKey(keys.encKey, rec.encKey);
    await m.auth.authService.register({
      name: "E2E", email, authKey: keys.authKey, encryptedVaultKey, kdfSalt: salt,
      recovery: { recoveryAuthKey: rec.authKey, encryptedVaultKey: encryptedVaultKeyRecovery! },
    });
    return { ...(await unlock(email, master)), recoveryKey };
  }

  /** Mesmo fluxo do AuthProvider.recover. */
  async function recover(email: string, recoveryKey: string, newMaster: string) {
    const rec = await m.crypto.deriveRecoveryKeys(recoveryKey);
    const { encryptedVaultKeyRecovery } = await m.auth.authService.startRecovery(email, rec.authKey);
    const kdfSalt = m.crypto.randomSalt();
    const next = await m.crypto.deriveKeys(newMaster, kdfSalt);
    const encryptedVaultKey = await m.crypto.rewrapVaultKey(
      { key: rec.encKey, payload: encryptedVaultKeyRecovery, kind: "vault-key-recovery" },
      { key: next.encKey, kind: "vault-key" },
    );
    await m.auth.authService.completeRecovery({ email, recoveryAuthKey: rec.authKey, authKey: next.authKey, encryptedVaultKey, kdfSalt });
  }

  async function unlock(email: string, master: string) {
    const { kdfSalt } = await m.auth.authService.prelogin(email);
    const keys = await m.crypto.deriveKeys(master, kdfSalt);
    const res = await m.auth.authService.login(email, keys.authKey);
    m.api.configureSession(res.accessToken, null);
    const v = await m.vault.vaultService.get();
    return { token: res.accessToken, key: await m.crypto.openVaultKey(keys.encKey, v.encryptedVaultKey) };
  }

  it("cria, lê, edita, baixa e exclui; isola usuários; persiste após novo login", async () => {
    const ana = `ana.${stamp}@e2e.test`;
    const bia = `bia.${stamp}@e2e.test`;
    const MASTER = "senha mestra da ana 2026";

    // --- Ana cria uma senha, uma nota e um arquivo
    const ana0 = await signUpAndUnlock(ana, MASTER);
    let s: { token: string; key: CryptoKey } = ana0;
    const pw = await m.pw.passwordService.create(s.key, {
      service: "GitHub", url: "https://github.com", username: "ana@example.com",
      password: "gH!senha-secreta-123", category: "Desenvolvimento", notes: "Conta pessoal", favorite: false,
    });
    const note = await m.notes.noteService.create(s.key, {
      title: "Informações importantes", content: "Conteúdo privado da Ana", category: "Pessoal", notes: "", favorite: false,
    });
    const original = new Uint8Array(300_000);
    for (let i = 0; i < original.length; i += 65_536) crypto.getRandomValues(original.subarray(i, i + 65_536));
    original.set([0x25, 0x50, 0x44, 0x46]);
    const file = new File([original], "documento.pdf", { type: "application/pdf" });
    const fileItem = await m.files.fileService.upload(s.key, file, {
      name: "documento.pdf", folder: "Documentos pessoais", type: "PDF", mimeType: "application/pdf",
      size: file.size, notes: "Documento importante", description: "", favorite: false,
    });

    // O servidor só guarda dados cifrados
    m.api.configureSession(s.token, null);
    const raw = await m.api.apiRequest<Array<{ encryptedData: string }>>("/passwords");
    expect(raw[0].encryptedData).toMatch(/^v1\./);
    expect(JSON.stringify(raw)).not.toContain("gH!senha");
    expect(JSON.stringify(raw)).not.toContain("GitHub");

    // Edição
    const edited = await m.pw.passwordService.update(s.key, pw.id, { ...pw.data, password: "nova-senha-456" });
    expect(edited.data.password).toBe("nova-senha-456");

    // Download: os bytes decifrados são idênticos ao original
    const blob = await m.api.apiDownload(`/files/${fileItem.id}/content`);
    expect(new Uint8Array(await m.crypto.decryptFile(s.key, blob))).toEqual(original);

    const counts = (await m.vault.vaultService.get()).counts;
    expect(counts).toEqual({ passwords: 1, notes: 1, files: 1 });

    // --- Bia não vê nada da Ana e não consegue acessar pelos ids
    const b = await signUpAndUnlock(bia, "senha mestra da bia 2026");
    expect(await m.pw.passwordService.list(b.key)).toEqual([]);
    expect(await m.notes.noteService.list(b.key)).toEqual([]);
    expect(await m.files.fileService.list(b.key)).toEqual([]);
    await expect(m.api.apiDownload(`/files/${fileItem.id}/content`)).rejects.toMatchObject({ status: 404 });
    await expect(m.pw.passwordService.remove(pw.id)).rejects.toMatchObject({ status: 404 });
    await expect(m.notes.noteService.update(b.key, note.id, note.data)).rejects.toMatchObject({ status: 404 });

    // Senha mestra errada não entra
    await expect(unlock(ana, "senha errada qualquer")).rejects.toMatchObject({ status: 401 });

    // --- Ana entra de novo: tudo persistiu e decifra
    s = await unlock(ana, MASTER);
    const pws = await m.pw.passwordService.list(s.key);
    expect(pws.map((p) => [p.data.service, p.data.password])).toEqual([["GitHub", "nova-senha-456"]]);
    expect((await m.notes.noteService.list(s.key))[0].data.content).toBe("Conteúdo privado da Ana");
    expect((await m.files.fileService.list(s.key))[0].data).toMatchObject({ name: "documento.pdf", folder: "Documentos pessoais" });

    // --- Ana esquece a senha mestra e usa a chave de recuperação
    const NEW_MASTER = "nova senha mestra da ana 2027";
    const staleToken = s.token;
    await expect(recover(ana, m.crypto.generateRecoveryKey(), NEW_MASTER)).rejects.toMatchObject({ status: 401 });
    await recover(ana, ana0.recoveryKey.toLowerCase().replaceAll("-", " "), NEW_MASTER);
    await expect(unlock(ana, MASTER)).rejects.toMatchObject({ status: 401 });
    m.api.configureSession(staleToken, null);
    await expect(m.vault.vaultService.get()).rejects.toMatchObject({ status: 401 });
    s = await unlock(ana, NEW_MASTER);
    expect((await m.pw.passwordService.list(s.key))[0].data.password).toBe("nova-senha-456");
    expect(new Uint8Array(await m.crypto.decryptFile(s.key, await m.api.apiDownload(`/files/${fileItem.id}/content`)))).toEqual(original);

    // Exclusões
    await m.pw.passwordService.remove(pw.id);
    await m.notes.noteService.remove(note.id);
    await m.files.fileService.remove(fileItem.id);
    expect((await m.vault.vaultService.get()).counts).toEqual({ passwords: 0, notes: 0, files: 0 });
  }, 60_000);
});
