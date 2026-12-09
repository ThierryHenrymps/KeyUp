export type User = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

export type LoginInput = { email: string; password: string };
export type RegisterInput = { name: string; email: string; password: string };
export type RecoverInput = { email: string; recoveryKey: string; newPassword: string };

/** Tudo só em memória. vaultKey é a chave que decifra o cofre; não é exportável. */
export type Session = { token: string; user: User; expiresAt: number; vaultKey: CryptoKey; hasRecoveryKey: boolean };

export type AuthContextValue = {
  session: Session | null;
  /** Mensagem para a tela de login (ex.: sessão expirada). */
  notice: string | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  /** Redefine a senha mestra com a chave de recuperação e já abre o cofre. */
  recover: (input: RecoverInput) => Promise<void>;
  /** Gera uma chave de recuperação nova (a antiga para de valer). Exige a senha mestra atual. */
  regenerateRecoveryKey: (masterPassword: string) => Promise<void>;
  /** Chave de recuperação recém-criada, para mostrar uma única vez. Só em memória. */
  pendingRecoveryKey: string | null;
  acknowledgeRecoveryKey: () => void;
  logout: (notice?: string) => void;
};
