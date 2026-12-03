import { useState, useEffect } from "react";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import "./../styles/login.css";
import logoKeyUp from "../assets/logoKeyUp.png";

// Script injection protection - sanitize inputs to neutralize XSS attempts
const sanitizeInput = (value: string): string => {
  // Neutralize common XSS patterns
  const cleaned = value
    .replace(/<[^>]*>/g, "") // Remove HTML tags
    .replace(/javascript:/gi, "") // Remove javascript: protocol
    .replace(/on\w+\s*=/gi, "") // Remove event handlers like onClick=
    .replace(/[\x00-\x1f\x7f]/g, "") // Remove control characters
    .trim();
  return cleaned;
};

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
      const isValid = values.email === "henry@gmail.com" && values.password === "vick3110";
      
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
            <div className="login-illustration">
        {/* Glass Orbs Background */}     <div className="glass-orb orb-1" />      <div className="glass-orb orb-2" />
              <img
                src={logoKeyUp}
                alt="KeyUp"
                width={150}
                height={150}
                style={{ objectFit: 'contain' }}
              />
            </div>
            <h2>Entrar na sua conta</h2>
            <p className="auth-description">
              Acesse seu cofre seguro e gerencie suas senhas e arquivos
            </p>
          </div>

          <form onSubmit={handleSubmit} className="auth-form">
            <div className="form-group">
              <Input
                type="email"
                placeholder="digite seu email"
                value={values.email}
                onChange={(e) =>
                  setValues({ ...values, email: sanitizeInput(e.target.value) })
                }
               
              />
            </div>

            <div className="form-group">
              <Input
                type="password"
                placeholder="digite sua senha"
                value={values.password}
                onChange={(e) =>
                  setValues({ ...values, password: sanitizeInput(e.target.value) })
                }
                
              />
            </div>

            <div className="auth-actions">
              <button type="submit" disabled={isLoading} className="btn-enter">
                {isLoading ? "Entrando..." : "Entrar"}
              </button>
              <button
                type="button"
                onClick={() => setValues({ email: "", password: "" })}
                disabled={isLoading}
                className="btn-cancel"
              >
                Cancelar
              </button>
            </div>

            {/* Social Divider */}
            <div className="social-divider">
              <span>Ou continue com</span>
            </div>

            {/* Social Buttons */}
            <div className="social-buttons">
              { !loginState.lockedOut && (
                <Button
                  className="social-btn google"
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isLoading}
                >
                  <svg
                    width={20}
                    height={20}
                    viewBox="0 0 48 48"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      fill="#4285F4"
                      d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11c-.5 2.5-1.9 4.6-4 6v5h6.5c3.8-3.5 6.1-8.6 6.1-14.7Z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 44c5.5 0 10.1-1.8 13.5-4.8l-6.5-5c-1.8 1.2-4.1 1.9-7 1.9-5.3 0-9.8-3.6-11.4-8.4H5.9v5.2C9.3 39.5 16.1 44 24 44Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M12.6 27.7a12 12 0 0 1 0-7.4v-5.2H5.9a20 20 0 0 0 0 17.8l6.7-5.2Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M24 11.9c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 5.9 29.5 4 24 4 16.1 4 9.3 8.5 5.9 15.1l6.7 5.2c1.6-4.8 6.1-8.4 11.4-8.4Z"
                    />
                  </svg>

                  <span>Gmail</span>
                </Button>
              )}

              { !loginState.lockedOut && (
                <Button
                  className="social-btn apple"
                  type="button"
                  onClick={handleAppleLogin}
                  disabled={isLoading}
                >
                  <svg
                    width={20}
                    height={20}
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M17.05 12.54c-.02-2.05 1.67-3.03 1.75-3.08-.95-1.39-2.42-1.58-2.94-1.6-1.25-.13-2.46.74-3.09.74-.64 0-1.62-.72-2.66-.7-1.36.02-2.62.8-3.32 2.04-1.42 2.46-.36 6.08 1.02 8.08.68.98 1.48 2.08 2.53 2.04 1.02-.04 1.4-.66 2.63-.66 1.22 0 1.58.66 2.65.64 1.1-.02 1.79-1 2.46-1.98.78-1.13 1.1-2.23 1.12-2.29-.02-.01-2.13-.82-2.15-3.23ZM15.03 6.54c.55-.67.92-1.59.82-2.51-.8.03-1.77.54-2.34 1.2-.51.59-.96 1.53-.84 2.43.89.07 1.8-.45 2.36-1.12Z" />
                  </svg>
                  <span>Apple ID</span>
                </Button>
              )}
            </div>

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