import { useState } from "react";
import { ApiError } from "../../lib/api";

/** Estado comum dos formulários: salvando, erro geral e erros por campo vindos da API. */
export function useFormSubmit() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<void>) => {
    setSaving(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(e instanceof ApiError || e instanceof Error ? e.message : "Não foi possível salvar.");
      setSaving(false);
    }
  };

  return { saving, error, run };
}
