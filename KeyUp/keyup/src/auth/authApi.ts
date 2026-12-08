import { apiRequest } from "../lib/api";
import type { AuthResponse, LoginInput, RegisterInput, User } from "./types";

export const authApi = {
  login: (input: LoginInput) => apiRequest<AuthResponse>("/auth/login", { method: "POST", body: input }),
  register: (input: RegisterInput) => apiRequest<User>("/auth/register", { method: "POST", body: input }),
  me: (token: string) => apiRequest<User>("/users/me", { token }),
};
