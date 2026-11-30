interface InputProps {
  type?: string;
  placeholder: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  error?: string | null;
}

export const Input = ({
  type = "text",
  placeholder,
  value,
  onChange,
  error,
}: InputProps) => {
  return (
    <div className="input-wrapper">
      <input
        type={type}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        className="input-field"
      />
      {error && (
        <span className="input-error">{error}</span>
      )}
    </div>
  );
};