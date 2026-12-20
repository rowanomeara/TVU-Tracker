import { IconButton } from './Button';

interface StepperProps {
  label: string;
  hint?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
}

export function Stepper({ label, hint, value, onChange, min = 0, max = 999 }: StepperProps) {
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(Number.isFinite(n) ? n : min)));
  const inputId = `stepper-${label.replace(/\W+/g, '-').toLowerCase()}`;
  return (
    <div className="stepper">
      <label className="stepper__text" htmlFor={inputId}>
        <span className="stepper__label">{label}</span>
        {hint && <span className="stepper__hint">{hint}</span>}
      </label>
      <div className="stepper__control">
        <IconButton
          icon="minus"
          label={`Decrease ${label}`}
          tone="filled"
          disabled={value <= min}
          onClick={() => onChange(clamp(value - 1))}
        />
        <input
          id={inputId}
          className="stepper__value serif"
          inputMode="numeric"
          pattern="[0-9]*"
          value={value === 0 ? '' : String(value)}
          placeholder="Off"
          onChange={(e) => onChange(clamp(parseInt(e.target.value.replace(/\D/g, '') || '0', 10)))}
          onFocus={(e) => e.currentTarget.select()}
        />
        <IconButton
          icon="plus"
          label={`Increase ${label}`}
          tone="filled"
          disabled={value >= max}
          onClick={() => onChange(clamp(value + 1))}
        />
      </div>
    </div>
  );
}
