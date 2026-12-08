import { useState } from "react";
import { DEFAULT_GENERATOR, generatePassword, MAX_LENGTH, MIN_LENGTH, type GeneratorOptions } from "../../lib/passwordGenerator";

const OPTIONS: Array<[keyof Omit<GeneratorOptions, "length">, string]> = [
  ["upper", "Maiúsculas"],
  ["lower", "Minúsculas"],
  ["digits", "Números"],
  ["symbols", "Símbolos"],
];

export function PasswordGenerator({ onUse, onCopy }: { onUse: (password: string) => void; onCopy: (password: string) => void }) {
  const [options, setOptions] = useState<GeneratorOptions>(DEFAULT_GENERATOR);
  const [value, setValue] = useState(() => generatePassword(DEFAULT_GENERATOR));

  const regenerate = (next: GeneratorOptions) => {
    setOptions(next);
    if (OPTIONS.some(([k]) => next[k])) setValue(generatePassword(next));
  };

  const noneSelected = !OPTIONS.some(([k]) => options[k]);

  return (
    <div className="gen">
      <div className="gen-out">
        <code aria-live="polite">{noneSelected ? "Escolha um tipo de caractere" : value}</code>
        <button type="button" className="mini" onClick={() => regenerate(options)} disabled={noneSelected}>
          Gerar outra
        </button>
        <button type="button" className="mini" onClick={() => onCopy(value)} disabled={noneSelected}>
          Copiar
        </button>
      </div>
      <label className="gen-len">
        <span>Tamanho: <b>{options.length}</b> caracteres</span>
        <input
          type="range"
          min={MIN_LENGTH}
          max={MAX_LENGTH}
          value={options.length}
          onChange={(e) => regenerate({ ...options, length: Number(e.target.value) })}
        />
      </label>
      <div className="gen-opts">
        {OPTIONS.map(([key, label]) => (
          <label key={key} className="check">
            <input type="checkbox" checked={options[key]} onChange={(e) => regenerate({ ...options, [key]: e.target.checked })} />
            {label}
          </label>
        ))}
      </div>
      <button type="button" className="ghost" onClick={() => onUse(value)} disabled={noneSelected}>
        Usar esta senha
      </button>
    </div>
  );
}
