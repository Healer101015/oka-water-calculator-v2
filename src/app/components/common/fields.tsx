/**
 * Shared form controls. All fields are controlled by the store profile and
 * commit on change (the store debounces recomputation).
 */
import { useId, useState, useEffect, type ReactNode } from 'react';

interface NumberFieldProps {
  label: ReactNode;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  help?: string;
  required?: boolean;
  disabled?: boolean;
}

/** Numeric input that tolerates transient invalid text while typing. */
export function NumberField({
  label,
  value,
  onChange,
  min,
  max,
  step,
  prefix,
  suffix,
  help,
  required,
  disabled,
}: NumberFieldProps) {
  const id = useId();
  const [text, setText] = useState(String(value));
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    if (!focused) setText(String(value));
  }, [value, focused]);

  const commit = (raw: string) => {
    setText(raw);
    const n = Number.parseFloat(raw);
    if (Number.isFinite(n)) {
      let clamped = n;
      if (min !== undefined) clamped = Math.max(min, clamped);
      if (max !== undefined) clamped = Math.min(max, clamped);
      onChange(clamped);
    }
  };

  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={id}>
        {label}
        {required && <span className="text-danger ms-1" aria-hidden="true">*</span>}
      </label>
      <div className="input-group">
        {prefix && <span className="input-group-text">{prefix}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          className="form-control"
          value={text}
          min={min}
          max={max}
          step={step}
          required={required}
          disabled={disabled}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            setText(String(value));
          }}
          onChange={(e) => commit(e.target.value)}
        />
        {suffix && <span className="input-group-text">{suffix}</span>}
      </div>
      {help && <div className="form-text">{help}</div>}
    </div>
  );
}

interface SliderFieldProps extends Omit<NumberFieldProps, 'prefix'> {
  min: number;
  max: number;
  step?: number;
  suffix?: string;
}

/** Range slider paired with a number input (the old tool's dual-control pattern). */
export function SliderField({ label, value, onChange, min, max, step = 1, suffix, help }: SliderFieldProps) {
  const id = useId();
  return (
    <div className="mb-3">
      <label className="form-label d-flex justify-content-between" htmlFor={id}>
        <span>{label}</span>
        <span className="fw-semibold">
          {value}
          {suffix}
        </span>
      </label>
      <div className="d-flex gap-2 align-items-center">
        <input
          id={id}
          type="range"
          className="form-range"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => onChange(Number.parseFloat(e.target.value))}
        />
        <input
          type="number"
          className="form-control form-control-sm"
          style={{ width: '6.5rem' }}
          aria-label={`${typeof label === 'string' ? label : 'value'} (number)`}
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const n = Number.parseFloat(e.target.value);
            if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
          }}
        />
      </div>
      {help && <div className="form-text">{help}</div>}
    </div>
  );
}

interface TextFieldProps {
  label: ReactNode;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  help?: string;
}

export function TextField({ label, value, onChange, required, help }: TextFieldProps) {
  const id = useId();
  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={id}>
        {label}
        {required && <span className="text-danger ms-1" aria-hidden="true">*</span>}
      </label>
      <input
        id={id}
        type="text"
        className="form-control"
        value={value}
        required={required}
        onChange={(e) => onChange(e.target.value)}
      />
      {help && <div className="form-text">{help}</div>}
    </div>
  );
}

interface CheckFieldProps {
  label: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  help?: string;
}

export function CheckField({ label, checked, onChange, help }: CheckFieldProps) {
  const id = useId();
  return (
    <div className="form-check form-switch mb-3">
      <input
        id={id}
        className="form-check-input"
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <label className="form-check-label" htmlFor={id}>
        {label}
      </label>
      {help && <div className="form-text">{help}</div>}
    </div>
  );
}

interface SelectFieldProps<T extends string> {
  label: ReactNode;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  help?: string;
}

export function SelectField<T extends string>({ label, value, options, onChange, help }: SelectFieldProps<T>) {
  const id = useId();
  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={id}>
        {label}
      </label>
      <select id={id} className="form-select" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {help && <div className="form-text">{help}</div>}
    </div>
  );
}
