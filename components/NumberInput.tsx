"use client";

// A field for a whole number between min and max (minutes, nights).
//
// The field keeps its own text while the user types, so it can be empty for a moment
// (to erase "0" and write "15"). Only a valid number is passed on. When the user leaves
// the field, the text is tidied up: empty goes back to the last valid number, "015" becomes "15".

import { useState } from "react";

interface Props extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max"> {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

export default function NumberInput({ value, min, max, onChange, onBlur, ...rest }: Props) {
  const [text, setText] = useState(String(value));
  // If the number is changed from outside (e.g. "Clear" or a recent search), show the new number.
  const [shownValue, setShownValue] = useState(value);
  if (value !== shownValue) {
    setShownValue(value);
    setText(String(value));
  }

  return (
    <input
      {...rest}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        if (e.target.value.trim() === "") return; // empty for now: keep the last valid number
        const number = Math.round(Number(e.target.value));
        if (!Number.isFinite(number)) return;
        const clamped = Math.min(Math.max(number, min), max);
        setShownValue(clamped);
        onChange(clamped);
      }}
      onBlur={(e) => {
        setText(String(value));
        onBlur?.(e);
      }}
    />
  );
}
