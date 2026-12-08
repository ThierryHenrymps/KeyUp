/*
 * Identifica o tipo do arquivo pelo conteúdo (assinatura nos primeiros bytes), não só pela extensão.
 * O servidor recebe o arquivo já cifrado e não consegue fazer essa checagem, então ela acontece aqui.
 */

type Signature = { label: string; mime: string; extensions: string[]; matches: (b: Uint8Array) => boolean };

const startsWith = (...bytes: number[]) => (b: Uint8Array) => bytes.every((v, i) => b[i] === v);

const SIGNATURES: Signature[] = [
  { label: "PDF", mime: "application/pdf", extensions: ["pdf"], matches: startsWith(0x25, 0x50, 0x44, 0x46) },
  { label: "PNG", mime: "image/png", extensions: ["png"], matches: startsWith(0x89, 0x50, 0x4e, 0x47) },
  { label: "JPEG", mime: "image/jpeg", extensions: ["jpg", "jpeg"], matches: startsWith(0xff, 0xd8, 0xff) },
  { label: "GIF", mime: "image/gif", extensions: ["gif"], matches: startsWith(0x47, 0x49, 0x46, 0x38) },
  {
    label: "WEBP",
    mime: "image/webp",
    extensions: ["webp"],
    matches: (b) => startsWith(0x52, 0x49, 0x46, 0x46)(b) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
  },
  {
    label: "Documento Office / ZIP",
    mime: "application/zip",
    extensions: ["zip", "docx", "xlsx", "pptx", "odt", "ods", "odp", "epub"],
    matches: startsWith(0x50, 0x4b, 0x03, 0x04),
  },
];

const EXECUTABLE_EXTENSIONS = ["exe", "msi", "bat", "cmd", "com", "scr", "ps1", "vbs", "jar", "apk", "dll"];
const isExecutableContent = (b: Uint8Array) => startsWith(0x4d, 0x5a)(b) || startsWith(0x7f, 0x45, 0x4c, 0x46)(b);

const KNOWN_MIME: Record<string, string> = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  csv: "text/csv",
  md: "text/markdown",
  json: "application/json",
};

export type DetectedType = { label: string; mimeType: string };

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

/** Devolve o tipo identificado, ou lança um erro com mensagem amigável se o arquivo não for aceito. */
export function detectFileType(name: string, head: Uint8Array, browserMime = ""): DetectedType {
  const ext = extensionOf(name);
  if (EXECUTABLE_EXTENSIONS.includes(ext) || isExecutableContent(head)) {
    throw new Error("Arquivos executáveis não são aceitos no cofre.");
  }

  const byContent = SIGNATURES.find((s) => s.matches(head));
  const claimed = SIGNATURES.find((s) => s.extensions.includes(ext));
  if (claimed && byContent !== claimed) {
    throw new Error(`O conteúdo do arquivo não corresponde à extensão .${ext}.`);
  }
  if (byContent) {
    const label = byContent.label === "Documento Office / ZIP" && ext && ext !== "zip" ? ext.toUpperCase() : byContent.label;
    return { label, mimeType: KNOWN_MIME[ext] ?? byContent.mime };
  }
  return { label: ext ? ext.toUpperCase() : "Arquivo", mimeType: KNOWN_MIME[ext] ?? (browserMime || "application/octet-stream") };
}

export async function readHead(file: File, bytes = 16): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(0, bytes).arrayBuffer());
}
