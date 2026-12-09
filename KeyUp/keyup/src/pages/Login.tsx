import { useState } from "react";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import "./../styles/login.css";
import logoKeyUp from "../assets/logoKeyUp.png";
import { useAuth } from "../auth/authContext";
import { ApiError } from "../lib/api";
import { navigate } from "../lib/router";
import { isValidRecoveryKey } from "../crypto/vaultCrypto";

type Mode = "login" | "register" | "recover";

type FormValues = {
  name: string;
  email: string;
  recoveryKey: string;
  password: string;
  confirmPassword: string;
};

type FieldErrors = Partial<Record<keyof FormValues, string>>;

const EMPTY: FormValues = { name: "", email: "", recoveryKey: "", password: "", confirmPassword: "" };
const MIN_PASSWORD = 12;

const TEXT: Record<Mode, { title: string; description: string; submit: string; loading: string }> = {
  login: {
    title: "Entrar na sua conta",
    description: "Acesse seu cofre seguro e gerencie suas senhas e arquivos",
    submit: "Entrar",
    loading: "Abrindo cofre...",
  },
  register: {
    title: "Criar sua conta",
    description:
      "Crie sua senha mestra: ela cifra todo o seu cofre. Depois do cadastro você recebe uma chave de recuperação para o caso de esquecê-la.",
    submit: "Criar conta",
    loading: "Criando cofre...",
  },
  recover: {
    title: "Recuperar acesso",
    description: "Use a chave de recuperação que você guardou no cadastro para criar uma senha mestra nova. Seus itens continuam no cofre.",
    submit: "Redefinir senha",
    loading: "Redefinindo...",
  },
};

// Validação local só para dar retorno rápido; quem decide é o backend.
// A senha nunca é alterada (sem trim, sem "sanitização"): ela precisa chegar exatamente como foi digitada.
function validate(mode: Mode, v: FormValues): FieldErrors {
  const errors: FieldErrors = {};
  if (mode === "register" && !v.name.trim()) errors.name = "Informe seu nome.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) errors.email = "Informe um e-mail válido.";
  if (mode === "recover" && !isValidRecoveryKey(v.recoveryKey)) {
    errors.recoveryKey = "A chave tem 32 letras e números, em grupos de 4.";
  }
  if (!v.password) errors.password = "Informe sua senha.";
  if (mode !== "login") {
    if (v.password && v.password.length < MIN_PASSWORD) {
      errors.password = `A senha mestra precisa ter pelo menos ${MIN_PASSWORD} caracteres.`;
    }
    if (v.confirmPassword !== v.password) errors.confirmPassword = "As senhas não conferem.";
  }
  return errors;
}

export default function Login({ mode }: { mode: Mode }) {
  const { login, register, recover, notice } = useAuth();
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const isRegister = mode === "register";
  const isRecover = mode === "recover";
  const isNewPassword = mode !== "login";
  const text = TEXT[mode];

  const update = (field: keyof FormValues) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((prev) => ({ ...prev, [field]: e.target.value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const goTo = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    setValues(EMPTY);
    setFieldErrors({});
    setError(null);
    navigate(path);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // O limite de tentativas fica no servidor (429 com o tempo de espera); aqui só mostramos a mensagem.
    const errors = validate(mode, values);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsLoading(true);
    try {
      const email = values.email.trim();
      if (isRegister) {
        await register({ name: values.name.trim(), email, password: values.password });
      } else if (isRecover) {
        await recover({ email, recoveryKey: values.recoveryKey, newPassword: values.password });
      } else {
        await login({ email, password: values.password });
      }
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setValues((prev) => ({ ...prev, password: "", confirmPassword: "" }));
      if (err instanceof ApiError) {
        setFieldErrors(err.fieldErrors as FieldErrors);
        setError(err.message);
      } else {
        setError("Algo deu errado. Tente novamente.");
      }
    } finally {
      setIsLoading(false);
    }
  };

  const socialUnavailable = (provider: string) => () =>
    setError(`Entrar com ${provider} ainda não está disponível. Use e-mail e senha.`);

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
            <h2>{text.title}</h2>
            <p className="auth-description">{text.description}</p>
          </div>

          <form onSubmit={handleSubmit} className="auth-form" noValidate>
            {isRegister && (
              <div className="form-group">
                <Input
                  name="name"
                  autoComplete="name"
                  aria-label="Nome"
                  placeholder="digite seu nome"
                  maxLength={120}
                  value={values.name}
                  onChange={update("name")}
                  error={fieldErrors.name}
                />
              </div>
            )}

            <div className="form-group">
              <Input
                type="email"
                name="email"
                autoComplete={isRegister ? "email" : "username"}
                aria-label="E-mail"
                placeholder="digite seu email"
                maxLength={180}
                value={values.email}
                onChange={update("email")}
                error={fieldErrors.email}
              />
            </div>

            {isRecover && (
              <div className="form-group">
                <Input
                  name="recoveryKey"
                  autoComplete="off"
                  spellCheck={false}
                  aria-label="Chave de recuperação"
                  placeholder="chave de recuperação (XXXX-XXXX-...)"
                  maxLength={64}
                  value={values.recoveryKey}
                  onChange={update("recoveryKey")}
                  error={fieldErrors.recoveryKey}
                />
              </div>
            )}

            <div className="form-group">
              <Input
                type="password"
                name="password"
                autoComplete={isNewPassword ? "new-password" : "current-password"}
                aria-label={isRecover ? "Nova senha mestra" : isRegister ? "Senha mestra" : "Senha"}
                placeholder={
                  isRecover ? "nova senha mestra (mín. 12 caracteres)" : isRegister ? "senha mestra (mín. 12 caracteres)" : "digite sua senha"
                }
                maxLength={128}
                value={values.password}
                onChange={update("password")}
                error={fieldErrors.password}
              />
            </div>

            {isNewPassword && (
              <div className="form-group">
                <Input
                  type="password"
                  name="confirmPassword"
                  autoComplete="new-password"
                  aria-label="Confirmar senha mestra"
                  placeholder={isRecover ? "confirme a nova senha mestra" : "confirme sua senha mestra"}
                  maxLength={128}
                  value={values.confirmPassword}
                  onChange={update("confirmPassword")}
                  error={fieldErrors.confirmPassword}
                />
              </div>
            )}

            <div className="auth-actions">
              <button type="submit" disabled={isLoading} className="btn-enter">
                {isLoading ? text.loading : text.submit}
              </button>
              <button
                type="button"
                onClick={() => navigate("/")}
                disabled={isLoading}
                className="btn-cancel"
              >
                Cancelar
              </button>
            </div>

            {!isRecover && (<>
            {/* Social Divider */}
            <div className="social-divider">
              <span>Ou continue com</span>
            </div>

            {/* Social Buttons */}
            <div className="social-buttons">
              <Button
                className="social-btn google"
                type="button"
                onClick={socialUnavailable("Google")}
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

              <Button
                className="social-btn apple"
                type="button"
                onClick={socialUnavailable("Apple")}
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
            </div>
            </>)}

            {(error ?? notice) && (
              <div role="alert" style={{ textAlign: "center", marginTop: "0.5rem", fontSize: "0.875rem" }}>
                {error ?? notice}
              </div>
            )}
          </form>

          <div className="auth-footer">
            {mode === "login" && (
              <p>
                <a href="/recover" onClick={goTo("/recover")}>
                  Esqueci minha senha mestra
                </a>
              </p>
            )}
            <p>
              {isRegister || isRecover ? "Já tem uma conta? " : "Ainda não tem conta? "}
              <a href={isRegister || isRecover ? "/login" : "/register"} onClick={goTo(isRegister || isRecover ? "/login" : "/register")}>
                {isRegister || isRecover ? "Entrar" : "Criar conta"}
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}