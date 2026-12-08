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
export type ItemKind = "password" | "note" | "file-metadata" | "file-content" | "vault-key";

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
  const hkdf = (info: string) => ({ name: "HKDF", hash: "SHA-256", salt: new Uint8Array(0), info: utf8.encode(info) });

  const authBits = await crypto.subtle.deriveBits(hkdf("keyup-auth-v1"), hkdfBase, 256);
  const encKey = await crypto.subtle.deriveKey(hkdf("keyup-enc-v1"), hkdfBase, { name: AES, length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  return { authKey: toBase64(new Uint8Array(authBits)), encKey };
}

/** Cria a chave do cofre e devolve ela já protegida pela encKey (o que vai para o servidor). */
export async function createVaultKey(encKey: CryptoKey): Promise<{ vaultKey: CryptoKey; encryptedVaultKey: string }> {
  const raw = crypto.getRandomValues(new Uint8Array(32));
  const encryptedVaultKey = await encryptBytesToString(encKey, raw, "vault-key");
  const vaultKey = await importVaultKey(raw);
  raw.fill(0);
  return { vaultKey, encryptedVaultKey };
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
