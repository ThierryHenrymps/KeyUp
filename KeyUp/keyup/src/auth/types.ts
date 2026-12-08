export type User = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

export type LoginInput = { email: string; password: string };
export type RegisterInput = { name: string; email: string; password: string };

/** Tudo só em memória. vaultKey é a chave que decifra o cofre; não é exportável. */
export type Session = { token: string; user: User; expiresAt: number; vaultKey: CryptoKey };

export type AuthContextValue = {
  session: Session | null;
  /** Mensagem para a tela de login (ex.: sessão expirada). */
  notice: string | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: (notice?: string) => void;
};
