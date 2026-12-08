export function FormFooter({ formId, saving, onCancel, label = "Salvar" }: { formId: string; saving: boolean; onCancel: () => void; label?: string }) {
  return (
    <>
      <button type="button" className="ghost" onClick={onCancel} disabled={saving}>
        Cancelar
      </button>
      <button type="submit" form={formId} className="btn-save" disabled={saving}>
        {saving ? "Salvando..." : label}
      </button>
    </>
  );
}
