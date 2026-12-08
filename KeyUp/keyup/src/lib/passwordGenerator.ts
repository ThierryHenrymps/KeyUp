export type GeneratorOptions = {
  length: number;
  upper: boolean;
  lower: boolean;
  digits: boolean;
  symbols: boolean;
};

export const DEFAULT_GENERATOR: GeneratorOptions = { length: 20, upper: true, lower: true, digits: true, symbols: true };
export const MIN_LENGTH = 8;
export const MAX_LENGTH = 64;

// Sem caracteres parecidos (O/0, l/1/I) para facilitar quando precisar digitar.
const SETS = {
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  lower: "abcdefghijkmnopqrstuvwxyz",
  digits: "23456789",
  symbols: "!@#$%^&*-_=+?",
};

/** Inteiro uniforme em [0, max) com crypto.getRandomValues, sem viés de módulo. Nunca Math.random. */
function randomIndex(max: number): number {
  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % max;
}

export function generatePassword(options: GeneratorOptions): string {
  const length = Math.min(MAX_LENGTH, Math.max(MIN_LENGTH, Math.round(options.length)));
  const sets = (Object.keys(SETS) as Array<keyof typeof SETS>).filter((k) => options[k]).map((k) => SETS[k]);
  if (sets.length === 0) throw new Error("Escolha pelo menos um tipo de caractere.");

  // Garante pelo menos um caractere de cada tipo escolhido, depois embaralha.
  const chars = sets.map((set) => set[randomIndex(set.length)]);
  const all = sets.join("");
  while (chars.length < length) chars.push(all[randomIndex(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/** Estimativa simples de força (0-100) pela entropia: tamanho x variedade de caracteres. */
export function passwordStrength(password: string): number {
  if (!password) return 0;
  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/\d/.test(password)) pool += 10;
  if (/[^a-zA-Z0-9]/.test(password)) pool += 32;
  const unique = new Set(password).size;
  const bits = Math.log2(Math.max(pool, 2)) * Math.min(password.length, unique * 2);
  return Math.max(0, Math.min(100, Math.round((bits / 90) * 100)));
}
