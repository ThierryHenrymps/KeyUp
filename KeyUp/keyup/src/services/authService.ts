import { apiRequest } from "../lib/api";
import type { User } from "../auth/types";

export type LoginResponse = { accessToken: string; tokenType: "Bearer"; expiresIn: number; user: User };
export type PreloginResponse = { kdf: string; kdfSalt: string };

export const authService = {
  prelogin: (email: string) => apiRequest<PreloginResponse>("/auth/prelogin", { method: "POST", body: { email }, token: null }),
  /** "password" aqui é a authKey derivada no navegador, nunca a senha mestra. */
  login: (email: string, authKey: string) =>
    apiRequest<LoginResponse>("/auth/login", { method: "POST", body: { email, password: authKey }, token: null }),
  register: (input: { name: string; email: string; authKey: string; encryptedVaultKey: string; kdfSalt: string }) =>
    apiRequest<User>("/auth/register", {
      method: "POST",
      token: null,
      body: {
        name: input.name,
        email: input.email,
        password: input.authKey,
        vault: { encryptedVaultKey: input.encryptedVaultKey, kdfSalt: input.kdfSalt },
      },
    }),
  me: () => apiRequest<User>("/users/me"),
};
