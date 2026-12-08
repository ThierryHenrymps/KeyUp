export type User = {
  id: string;
  name: string;
  email: string;
  createdAt: string;
};

export type AuthResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: User;
};

export type LoginInput = { email: string; password: string };
export type RegisterInput = { name: string; email: string; password: string };

export type Session = { token: string; user: User; expiresAt: number };

export type AuthContextValue = {
  session: Session | null;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
};
