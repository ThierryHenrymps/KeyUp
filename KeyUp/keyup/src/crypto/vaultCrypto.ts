import { argon2id } from "hash-wasm";
import { fromBase64, toBase64, utf8 } from "./encoding";

/*
 * Criptografia do cofre (Zero-Knowledge). Tudo aqui roda só no navegador.
 *
 * senha mestra --Argon2id(salt)--> segredo mestre
 *   segredo mestre --HKDF "keyup-auth-v1"--> authKey   (enviada ao servidor no lugar da senha)
 *   segredo mestre --HKDF "keyup-enc-v1"---> encKey    (nunca sai do navegador)
 * encKey --AES-256-GCM--> protege a vaultKey (aleatória, 256 bits)
 * vaultKey --AES-256-GCM--> protege cada senha, nota, arquivo
 *
 * Chave de recuperação (160 bits aleatórios, mostrada uma vez ao usuário):
 *   chave --HKDF "keyup-recovery-auth-v1"--> recoveryAuthKey (servidor guarda o hash)
 *   chave --HKDF "keyup-recovery-enc-v1"---> recoveryEncKey  (protege uma segunda cópia da vaultKey)
 * Como a chave já é aleatória e longa, não precisa de Argon2id: não dá para adivinhar.
 */

export type KdfParams = { memoryKiB: number; iterations: number; parallelism: number };

/** Parâmetros da versão "argon2id-v1". Mudar isso exige uma nova versão e migração das contas. */
export const KDF_V1: KdfParams = { memoryKiB: 64 * 1024, iterations: 3, parallelism: 1 };

const SALT_BYTES = 16;
const IV_BYTES = 12;
const AES = "AES-GCM";

export type DerivedKeys = {
  /** Base64 de 32 bytes. Vai para o servidor, que aplica Argon2id de novo antes de guardar. */
  authKey: string;
  /** Chave que abre a vaultKey. Não exportável. */
  encKey: CryptoKey;
};

/** Tipos de item: entram como "dado adicional autenticado" para impedir trocar um blob de lugar. */
export type ItemKind = "password" | "note" | "file-metadata" | "file-content" | "vault-key" | "vault-key-recovery";

export function randomSalt(): string {
  return toBase64(crypto.getRandomValues(new Uint8Array(SALT_BYTES)));
}

export async function deriveKeys(masterPassword: string, saltB64: string, params: KdfParams = KDF_V1): Promise<DerivedKeys> {
  const master = (await argon2id({
    password: masterPassword.normalize("NFKC"),
    salt: fromBase64(saltB64),
    memorySize: params.memoryKiB,
    iterations: params.iterations,
    parallelism: params.parallelism,
    hashLength: 32,
    outputType: "binary",
  })) as Uint8Array<ArrayBuffer>;

  const hkdfBase = await crypto.subtle.importKey("raw", master, "HKDF", false, ["deriveBits", "deriveKey"]);
  master.fill(0);
  const authBits = await crypto.subtle.deriveBits(hkdfParams("keyup-auth-v1"), hkdfBase, 256);
  const encKey = await crypto.subtle.deriveKey(hkdfParams("keyup-enc-v1"), hkdfBase, { name: AES, length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  return { authKey: toBase64(new Uint8Array(authBits)), encKey };
}

/**
 * Cria a chave do cofre e devolve ela já protegida pela encKey (o que vai para o servidor).
 * Com recoveryEncKey, devolve também a cópia protegida pela chave de recuperação.
 */
export async function createVaultKey(
  encKey: CryptoKey,
  recoveryEncKey?: CryptoKey,
): Promise<{ vaultKey: CryptoKey; encryptedVaultKey: string; encryptedVaultKeyRecovery?: string }> {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  try {
    const encryptedVaultKey = await encryptBytesToString(encKey, raw, "vault-key");
    const encryptedVaultKeyRecovery = recoveryEncKey
      ? await encryptBytesToString(recoveryEncKey, raw, "vault-key-recovery")
      : undefined;
    const vaultKey = await importVaultKey(raw);
    return { vaultKey, encryptedVaultKey, encryptedVaultKeyRecovery };
  } finally {
    raw.fill(0);
  }
}

/**
 * Troca quem protege a chave do cofre (ex.: da chave de recuperação para a nova senha mestra).
 * A vaultKey em si não muda, então nenhum item precisa ser cifrado de novo.
 * Falha se fromKey estiver errada ou o dado tiver sido alterado.
 */
export async function rewrapVaultKey(
  from: { key: CryptoKey; payload: string; kind: VaultKeyKind },
  to: { key: CryptoKey; kind: VaultKeyKind },
): Promise<string> {
  const raw = await decryptStringToBytes(from.key, from.payload, from.kind);
  try {
    return await encryptBytesToString(to.key, raw, to.kind);
  } finally {
    raw.fill(0);
  }
}

export type VaultKeyKind = "vault-key" | "vault-key-recovery";

/* ---------- chave de recuperação ---------- */

const RECOVERY_BYTES = 20; // 160 bits
const RECOVERY_CHARS = 32; // 160 / 5 bits por caractere
// Base32 de Crockford: sem I, L, O e U, para não confundir na hora de copiar à mão.
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Gera uma chave nova, no formato "XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX". */
export function generateRecoveryKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(RECOVERY_BYTES));
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += CROCKFORD[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
    value &= (1 << bits) - 1;
  }
  bytes.fill(0);
  return out.match(/.{4}/g)!.join("-");
}

/**
 * Lê a chave digitada: ignora espaços, hífens e maiúsculas/minúsculas, e aceita O no lugar de 0
 * e I/L no lugar de 1. Devolve null se não for uma chave válida.
 */
export function parseRecoveryKey(input: string): Uint8Array<ArrayBuffer> | null {
  const clean = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  if (clean.length !== RECOVERY_CHARS) return null;
  const bytes = new Uint8Array(RECOVERY_BYTES);
  let bits = 0;
  let value = 0;
  let index = 0;
  for (const char of clean) {
    const digit = CROCKFORD.indexOf(char);
    if (digit < 0) return null;
    value = (value << 5) | digit;
    bits += 5;
    if (bits >= 8) {
      bytes[index++] = (value >>> (bits - 8)) & 255;
      bits -= 8;
    }
    value &= (1 << bits) - 1;
  }
  return bytes;
}

export function isValidRecoveryKey(input: string): boolean {
  const bytes = parseRecoveryKey(input);
  bytes?.fill(0);
  return bytes !== null;
}

/** Deriva da chave de recuperação a recoveryAuthKey (vai ao servidor) e a recoveryEncKey (fica aqui). */
export async function deriveRecoveryKeys(recoveryKey: string): Promise<DerivedKeys> {
  const bytes = parseRecoveryKey(recoveryKey);
  if (!bytes) throw new Error("Chave de recuperação inválida");
  const base = await crypto.subtle.importKey("raw", bytes, "HKDF", false, ["deriveBits", "deriveKey"]);
  bytes.fill(0);
  const authBits = await crypto.subtle.deriveBits(hkdfParams("keyup-recovery-auth-v1"), base, 256);
  const encKey = await crypto.subtle.deriveKey(hkdfParams("keyup-recovery-enc-v1"), base, { name: AES, length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  return { authKey: toBase64(new Uint8Array(authBits)), encKey };
}

/** Abre a chave do cofre. Falha se a senha mestra estiver errada ou o dado tiver sido alterado. */
export async function openVaultKey(encKey: CryptoKey, encryptedVaultKey: string): Promise<CryptoKey> {
  const raw = await decryptStringToBytes(encKey, encryptedVaultKey, "vault-key");
  const key = await importVaultKey(raw);
  raw.fill(0);
  return key;
}

export async function encryptJson(key: CryptoKey, value: unknown, kind: ItemKind): Promise<string> {
  return encryptBytesToString(key, utf8.encode(JSON.stringify(value)), kind);
}

export async function decryptJson<T>(key: CryptoKey, payload: string, kind: ItemKind): Promise<T> {
  return JSON.parse(utf8.decode(await decryptStringToBytes(key, payload, kind))) as T;
}

/** Arquivos: binário "iv || ciphertext+tag", sem base64, para não inflar o upload. */
export async function encryptFile(key: CryptoKey, content: ArrayBuffer): Promise<Uint8Array<ArrayBuffer>> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const cipher = new Uint8Array(await crypto.subtle.encrypt(aesParams(iv, "file-content"), key, content));
  const out = new Uint8Array(IV_BYTES + cipher.length);
  out.set(iv);
  out.set(cipher, IV_BYTES);
  return out;
}

export async function decryptFile(key: CryptoKey, blob: ArrayBuffer): Promise<ArrayBuffer> {
  const bytes = new Uint8Array(blob);
  return crypto.subtle.decrypt(aesParams(bytes.slice(0, IV_BYTES), "file-content"), key, bytes.slice(IV_BYTES));
}

/* ---------- internos ---------- */

function hkdfParams(info: string): HkdfParams {
  return { name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: utf8.encode(info) };
}

function aesParams(iv: Uint8Array<ArrayBuffer>, kind: ItemKind): AesGcmParams {
  return { name: AES, iv, additionalData: utf8.encode(`keyup:${kind}:v1`) };
}

function importVaultKey(raw: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", raw, { name: AES, length: 256 }, false, ["encrypt", "decrypt"]);
}

// Formato texto: "v1.<iv base64>.<ciphertext base64>". Nonce novo a cada operação.
async function encryptBytesToString(key: CryptoKey, data: Uint8Array<ArrayBuffer>, kind: ItemKind): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const cipher = new Uint8Array(await crypto.subtle.encrypt(aesParams(iv, kind), key, data));
  return `v1.${toBase64(iv)}.${toBase64(cipher)}`;
}

async function decryptStringToBytes(key: CryptoKey, payload: string, kind: ItemKind): Promise<Uint8Array<ArrayBuffer>> {
  const [version, ivB64, dataB64] = payload.split(".");
  if (version !== "v1" || !ivB64 || !dataB64) throw new Error("Formato de dado cifrado desconhecido");
  return new Uint8Array(await crypto.subtle.decrypt(aesParams(fromBase64(ivB64), kind), key, fromBase64(dataB64)));
}
