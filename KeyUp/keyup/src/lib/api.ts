const API_URL = (import.meta.env.VITE_API_URL ?? "/api").replace(/\/$/, "");

/** Erro devolvido pela API no formato ProblemDetail, ou falha de rede (status 0). */
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type ProblemDetail = {
  detail?: string;
  errors?: Record<string, string>;
};

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Objeto vira JSON; FormData vai como multipart. */
  body?: unknown;
  token?: string | null;
};

/* Sessão: o AuthProvider registra o token atual e o que fazer quando ele expira. */
let sessionToken: string | null = null;
let onSessionExpired: (() => void) | null = null;

export function configureSession(token: string | null, expiredHandler: (() => void) | null) {
  sessionToken = token;
  onSessionExpired = expiredHandler;
}

async function send(path: string, { method = "GET", body, token }: RequestOptions, accept: string): Promise<Response> {
  const authToken = token === undefined ? sessionToken : token;
  const headers: Record<string, string> = { Accept: accept };
  let payload: BodyInit | undefined;
  if (body instanceof FormData) {
    payload = body;
  } else if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { method, headers, body: payload, cache: "no-store" });
  } catch {
    throw new ApiError(0, "Não foi possível conectar ao servidor. Verifique se o backend está rodando.");
  }

  if (!response.ok) {
    if (response.status === 401 && authToken) {
      onSessionExpired?.();
      throw new ApiError(401, "Sua sessão expirou. Entre novamente.");
    }
    const problem = (await response.json().catch(() => ({}))) as ProblemDetail;
    throw new ApiError(response.status, problem.detail ?? fallbackMessage(response.status), problem.errors ?? {});
  }
  return response;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const response = await send(path, options, "application/json");
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function apiDownload(path: string): Promise<ArrayBuffer> {
  const response = await send(path, {}, "application/octet-stream");
  return response.arrayBuffer();
}

function fallbackMessage(status: number): string {
  if (status === 401) return "E-mail ou senha inválidos.";
  if (status === 403) return "Acesso negado.";
  if (status === 404) return "Item não encontrado.";
  if (status === 413) return "Arquivo maior que o limite de 25 MB.";
  if (status === 429) return "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
  if (status >= 500) return "Erro no servidor. Tente novamente mais tarde.";
  return "Não foi possível concluir a operação.";
}
