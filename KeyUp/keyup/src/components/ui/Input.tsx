import type { InputHTMLAttributes } from "react";

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  error?: string | null;
};

export const Input = ({ type = "text", error, className, ...props }: InputProps) => {
  return (
    <div className="input-wrapper">
      <input
        type={type}
        className={["input-field", className].filter(Boolean).join(" ")}
        aria-invalid={error ? true : undefined}
        {...props}
      />
      {error && <span className="input-error">{error}</span>}
    </div>
  );
};
