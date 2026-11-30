import { useState } from "react";
import { Input } from "./components/Input";
import { Button } from "./components/Button";

type LoginFormValues = {
  email: string;
  password: string;
};

export default function Login() {
  const [values, setValues] = useState<LoginFormValues>({ email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    // Simulate login
    setTimeout(() => {
      setIsLoading(false);
      // In a real app, would authenticate here
    }, 1500);
  };

  return (
    <div className="page login-page">
      <div className="auth-container">
        <div className="auth-box">
          <div className="auth-header">
            <div className="auth-illustration">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="auth-lock"
                aria-hidden="true"
              >
                <rect x="3" y="11" width="18" height="18" rx="2" ry="2" />
                <path d="M7 11V8a4 4 0 018 0v3" />
                <path d="M12 3v7l5-5" />
              </svg>
              <h2>Entrar na sua conta</h2>
            </div>
            <p className="auth-description">
              Acesse seu cofre seguro e gerencie suas senhas e arquivos
            </p>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <Input
                type="email"
                placeholder="Seu e-mail"
                value={values.email}
                onChange={(e) =>
                  setValues({ ...values, email: e.target.value })
                }
                error={values.email ? null : "Digite seu e-mail"}
              />
            </div>

            <div className="form-group">
              <Input
                type="password"
                placeholder="Sua senha"
                value={values.password}
                onChange={(e) =>
                  setValues({ ...values, password: e.target.value })
                }
                error={values.password ? null : "Digite sua senha"}
              />
            </div>

            <Button type="submit" disabled={isLoading} fullWidth>
              {isLoading ? "Entrando..." : "Entrar"}
            </Button>

            <div className="auth-footer">
              <span>
                Não tem uma conta?{" "}
                <a href="/cadastro" className="auth-link">
                  Criar conta
                </a>
              </span>
              <span>
                <a href="/recuperar-senha" className="auth-link">
                  Recuperar senha
                </a>
              </span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}