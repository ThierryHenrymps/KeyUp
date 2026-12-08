import { useId, type ReactNode } from "react";

type FormFieldProps = {
  label: string;
  error?: string;
  hint?: string;
  optional?: boolean;
  /** Recebe o id para ligar o label ao campo. */
  children: (id: string, describedBy: string | undefined) => ReactNode;
};

export function FormField({ label, error, hint, optional, children }: FormFieldProps) {
  const id = useId();
  const msgId = `${id}-msg`;
  return (
    <div className={`ff ${error ? "ff-error" : ""}`}>
      <label htmlFor={id}>
        {label}
        {optional && <span className="ff-opt"> (opcional)</span>}
      </label>
      {children(id, error || hint ? msgId : undefined)}
      {(error || hint) && (
        <small id={msgId} className={error ? "ff-msg err" : "ff-msg"} role={error ? "alert" : undefined}>
          {error ?? hint}
        </small>
      )}
    </div>
  );
}
