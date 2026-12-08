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
  body?: unknown;
  token?: string | null;
};

export async function apiRequest<T>(path: string, { method = "GET", body, token }: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Não foi possível conectar ao servidor. Verifique se o backend está rodando.");
  }

  if (!response.ok) {
    const problem = (await response.json().catch(() => ({}))) as ProblemDetail;
    throw new ApiError(response.status, problem.detail ?? fallbackMessage(response.status), problem.errors ?? {});
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function fallbackMessage(status: number): string {
  if (status === 401) return "Sessão expirada. Entre novamente.";
  if (status >= 500) return "Erro no servidor. Tente novamente mais tarde.";
  return "Não foi possível concluir a operação.";
}
