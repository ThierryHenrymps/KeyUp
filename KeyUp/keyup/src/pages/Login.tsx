import { useState, useEffect } from "react";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import "./../styles/login.css";

type LoginFormValues = {
  email: string;
  password: string;
};

type LoginAttempts = {
  attempts: number;
  lockedOut: boolean;
  lockUntil: number;
};

const MAX_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 5;

export default function Login() {
  const [values, setValues] = useState<LoginFormValues>({ email: "", password: "" });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loginState, setLoginState] = useState<LoginAttempts>({
    attempts: 0,
    lockedOut: false,
    lockUntil: 0,
  });

  // Check lockout status
  useEffect(() => {
    if (loginState.lockedOut && Date.now() > loginState.lockUntil) {
      setLoginState((prev) => ({
        ...prev,
        lockedOut: false,
        attempts: 0,
      }));
    }
  }, [loginState]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Check if locked out
    if (loginState.lockedOut) {
      const remainingTime = Math.ceil((loginState.lockUntil - Date.now()) / 60000);
      setError(`Conta bloqueada. Tente novamente em ${remainingTime} minuto(s).`);
      return;
    }

    setIsLoading(true);
    setError(null);

    // Simulate login
    setTimeout(() => {
      setIsLoading(false);
      
      // In a real app, would authenticate here
      // For demo: accept henry@gmail / vick3110
      const isValid = values.email === "henry@gmail" && values.password === "vick3110";
      
      if (isValid) {
        // Login successful - redirect to dashboard
        window.location.pathname = "/dashboard";
      } else {
        // Failed attempt
        const newAttempts = loginState.attempts + 1;
        setLoginState({
          attempts: newAttempts,
          lockedOut: newAttempts >= MAX_ATTEMPTS,
          lockUntil: newAttempts >= MAX_ATTEMPTS ? Date.now() + LOCKOUT_MINUTES * 60000 : loginState.lockUntil,
        });
        
        if (newAttempts >= MAX_ATTEMPTS) {
          setError(`Muitas tentativas falhadas. Conta bloqueada por ${LOCKOUT_MINUTES} minuto(s).`);
        } else {
          setError(`Senha incorreta. Tentativa ${newAttempts} de ${MAX_ATTEMPTS}.`);
        }
      }
    }, 1500);
  };

  const handleGoogleLogin = () => {
    // Google/Gmail login handler
    // In a real app, would integrate with Google OAuth
    window.location.href = "/dashboard";
  };

  const handleAppleLogin = () => {
    // Apple ID login handler
    // In a real app, would integrate with Apple Sign In
    window.location.href = "/dashboard";
  };

  return (
    <div className="login-page">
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

            <div className="form-group">
              <div style={{ display: "flex", gap: 0.5, marginBottom: "1rem" }}>
                <Button type="submit" disabled={isLoading} fullWidth>
                  {isLoading ? "Entrando..." : "Entrar"}
                </Button>
                <Button
                  type="button"
                  onClick={() => setValues({ email: "", password: "" })}
                  disabled={isLoading}
                >
                  Cancelar
                </Button>
              </div>
            </div>

            {/* Gmail Login Button */}
            { !loginState.lockedOut && (
              <Button
                className="btn-gmail"
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoading}
                style={{
                  width: "100%",
                  marginTop: "0.5rem",
                  background: "#ffffff",
                  border: "1px solid #c3c3c3",
                  color: "#000000",
                }}
              >
                <svg
                  width={16}
                  height={16}
                  viewBox="0 0 24 24"
                  fill="#ffb400"
                  stroke="none"
                >
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h6.01c1.66 0 2.4 1.36 2.4 3.35 0 1.26-.6 2.25-1.6 2.25H5.41c-.1 0-.2-.02-.29-.03l-6.17-1.55c-.49.16-1.02.24-1.58.24-1.66 0-2.56-1.46-2.43-3.35h6.32c-.22-.61-.35-1.29-.35-1.83 0-1.65.8-3.62 2.03-4.83H2.85C.94 5.94 0 11.92 0 18.86c0 3.43 2.32 6.03 5.33 6.78L12 21.75l7.2-3.42c3.01.75 5.33-3.33 5.33-6.78 0-1.61-.56-3.08-1.5-4.22zm-11.4-2.35c0-.37.02-.73.06-1.07h1.8c.31 0 .62.07.93.22l3.46-1.73c.52-.26.99-.53 1.36-.88 1.06-.92.78-2.25.19-3.27L12 3.05l-2.08-2.16c-.76-.79-1.79-1.19-2.95-1.19-2.51 0-3.6 2.06-3.6 4.77 0 .66.12 1.29.35 1.87l3.52 1.76c.56.29.86.73.95 1.27.06.46.03 1.01-.07 1.55h-1.8c-.13 0-.27.02-.4.06l-3.46 1.73c-.53.26-1 .6-1.36 1.02-1.05.94-.77 2.23.18 3.27l2.08 2.16 2.08-2.16c.76-.79 1.79-1.19 2.95-1.19 1.1 0 2.14.37 2.95 1.19l2.08 2.16c.88.97.9 2.41.12 3.27l-3.52 1.76c-.58.5-1.23.88-1.96 1.07h1.8c-.47 0-.89-.14-1.27-.45z" />
                </svg>
                Gmail
              </Button>
            )}

            {/* Apple Login Button */}
            { !loginState.lockedOut && (
              <Button
                className="btn-apple"
                type="button"
                onClick={handleAppleLogin}
                disabled={isLoading}
                style={{
                  width: "100%",
                  marginTop: "0.75rem",
                  background: "#000000",
                  border: "1px solid #000000",
                  color: "#ffffff",
                }}
              >
                <svg
                  width={16}
                  height={16}
                  viewBox="0 0 24 24"
                  fill="#000000"
                  stroke="none"
                >
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.57l-6.18 3.25L7 9.27l-5 4.87 1.18 6.88L2 17.57l6.81-3.54L12 2z" />
                </svg>
                Apple ID
              </Button>
            )}

            {error && (
              <div style={{ textAlign: "center", marginTop: "0.5rem", fontSize: "0.875rem" }}>
                {error}
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}