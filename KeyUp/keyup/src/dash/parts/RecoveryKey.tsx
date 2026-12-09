import { useState } from "react";
import { useAuth } from "../../auth/authContext";
import { FormField } from "../../components/ui/FormField";
import { Modal } from "../../components/ui/Modal";

/**
 * Mostra a chave de recuperação recém-criada. Ela só existe na memória do navegador: o servidor
 * nunca a recebe. Por isso o aviso só fecha depois que a pessoa confirma que guardou.
 */
export function RecoveryKeyDialog({ recoveryKey, email, onNotify, onDone }: {
  recoveryKey: string;
  email: string;
  onNotify: (message: string) => void;
  onDone: () => void;
}) {
  const [saved, setSaved] = useState(false);

  const copy = () => {
    navigator.clipboard
      ?.writeText(recoveryKey)
      .then(() => onNotify("Chave copiada"))
      .catch(() => onNotify("Não foi possível copiar"));
  };

  const download = () => {
    const text = [
      "KeyUp - chave de recuperação",
      "",
      `Conta: ${email}`,
      `Chave: ${recoveryKey}`,
      "",
      "Use esta chave em \"Esqueci minha senha mestra\" para criar uma senha nova sem perder o cofre.",
      "Guarde em um lugar seguro e fora do computador (impressa, por exemplo). Quem tiver esta chave e o seu e-mail",
      "consegue redefinir a sua senha mestra. Se você gerar uma chave nova, esta deixa de funcionar.",
      "",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "keyup-chave-de-recuperacao.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      title="Sua chave de recuperação"
      onClose={() => {}}
      locked
      footer={
        <button type="button" className="btn-save" disabled={!saved} onClick={onDone}>
          Continuar
        </button>
      }
    >
      <div className="recovery">
        <p className="confirm-msg">
          Se você esquecer a senha mestra, esta chave é o <b>único</b> jeito de voltar ao seu cofre. Nós não
          conseguimos recuperar a sua conta, porque não temos acesso aos seus dados.
        </p>
        <code className="recovery-key" aria-label="Chave de recuperação">
          {recoveryKey}
        </code>
        <div className="recovery-actions">
          <button type="button" className="ghost" onClick={copy}>
            Copiar
          </button>
          <button type="button" className="ghost" onClick={download}>
            Baixar .txt
          </button>
        </div>
        <p className="recovery-warn">
          Ela aparece só agora. Guarde fora do computador, impressa ou anotada, e não compartilhe com ninguém.
        </p>
        <label className="recovery-check">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
          Guardei minha chave em um lugar seguro
        </label>
      </div>
    </Modal>
  );
}

/** Gera uma chave nova. Pede a senha mestra atual: um token roubado sozinho não basta. */
export function RegenerateRecoveryDialog({ hasRecoveryKey, onClose }: { hasRecoveryKey: boolean; onClose: () => void }) {
  const { regenerateRecoveryKey } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError("Informe sua senha mestra.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await regenerateRecoveryKey(password);
      onClose(); // a chave nova aparece no RecoveryKeyDialog
    } catch (err) {
      setPassword("");
      setError(err instanceof Error ? err.message : "Não foi possível gerar a chave.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={hasRecoveryKey ? "Gerar nova chave de recuperação" : "Gerar chave de recuperação"}
      size="sm"
      locked={busy}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ghost" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" form="regen-recovery" className="btn-save" disabled={busy}>
            {busy ? "Gerando..." : "Gerar chave"}
          </button>
        </>
      }
    >
      <form id="regen-recovery" className="form" onSubmit={submit} noValidate>
        <p className="confirm-msg">
          {hasRecoveryKey
            ? "A chave atual vai parar de funcionar. Confirme sua senha mestra para continuar."
            : "Com ela você consegue criar uma senha mestra nova se esquecer a atual. Confirme sua senha mestra."}
        </p>
        <FormField label="Senha mestra" error={error ?? undefined}>
          {(id, describedBy) => (
            <input
              id={id}
              type="password"
              autoComplete="current-password"
              maxLength={128}
              value={password}
              aria-describedby={describedBy}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(null);
              }}
            />
          )}
        </FormField>
      </form>
    </Modal>
  );
}

/** Aviso para contas antigas, criadas antes da chave de recuperação existir. */
export function RecoveryBanner({ onGenerate }: { onGenerate: () => void }) {
  return (
    <div className="recovery-banner" role="status">
      <span>
        Seu cofre ainda não tem chave de recuperação. Se você esquecer a senha mestra, perde o acesso a tudo.
      </span>
      <button type="button" className="btn-save" onClick={onGenerate}>
        Gerar agora
      </button>
    </div>
  );
}
