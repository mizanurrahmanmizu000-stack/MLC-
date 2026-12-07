import React from 'react';

interface StudioSliderProps {
  id: string;
  label: string;
  valueDisplay: string;
  min: number;
  max: number;
  step: number;
  value: number;
  defaultValue?: number;
  onChange: (value: number) => void;
}

export function StudioSlider({
  id,
  label,
  valueDisplay,
  min,
  max,
  step,
  value,
  defaultValue,
  onChange,
}: StudioSliderProps) {
  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-4">
        <label
          htmlFor={id}
          className="text-xs font-medium text-[#D7CFC6] select-none"
        >
          {label}
        </label>
        <span className="text-xs text-[#E59A4C] font-mono-tabular select-none">
          {valueDisplay}
        </span>
      </div>
      <div className="relative flex items-center">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#E59A4C]/80"
          style={{ width: `${pct}%` }}
        />
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          onDoubleClick={() => {
            if (typeof defaultValue === 'number') {
              onChange(defaultValue);
            }
          }}
          title={typeof defaultValue === 'number' ? 'Double-click to reset' : undefined}
          className="studio-slider relative z-10"
        />
      </div>
    </div>
  );
}
