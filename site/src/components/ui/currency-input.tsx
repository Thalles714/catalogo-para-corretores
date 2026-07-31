"use client";

import {
  useId,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent,
} from "react";
import { Input } from "./input";
import {
  brlStringToCentsDigits,
  centsDigitsToCents,
  centsDigitsToReais,
  centsToCentsDigits,
  formatCentsDigits,
  normalizeCentsDigits,
  reaisToCentsDigits,
} from "@/lib/format/brl-mask";

type BaseProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "defaultValue" | "onChange" | "inputMode" | "onKeyDown"
> & {
  className?: string;
  invalid?: boolean;
};

const MAX_CENTS_DIGITS = 15;

/**
 * Digit-by-digit BRL mask (centavos).
 * Never re-parses the formatted display — that caused jumps / stray zeros.
 */
function applyCentsKey(digits: string, key: string): string {
  if (key === "Backspace" || key === "Delete") {
    return digits.slice(0, -1);
  }
  if (!/^\d$/.test(key)) return digits;
  return normalizeCentsDigits((digits + key).slice(0, MAX_CENTS_DIGITS));
}

function onCentsKeyDown(
  event: KeyboardEvent<HTMLInputElement>,
  digits: string,
  setDigits: (next: string) => void,
) {
  if (event.ctrlKey || event.metaKey || event.altKey) return;

  if (event.key === "Backspace" || event.key === "Delete") {
    event.preventDefault();
    setDigits(applyCentsKey(digits, event.key));
    return;
  }

  if (/^\d$/.test(event.key)) {
    event.preventDefault();
    setDigits(applyCentsKey(digits, event.key));
    return;
  }

  if (
    event.key === "Tab" ||
    event.key === "ArrowLeft" ||
    event.key === "ArrowRight" ||
    event.key === "Home" ||
    event.key === "End" ||
    event.key === "Escape" ||
    event.key === "Enter"
  ) {
    return;
  }

  // Block letters, punctuation, space — value field is digits only.
  if (event.key.length === 1) {
    event.preventDefault();
  }
}

/** Controlled input bound to price in cents (listing admin). */
export function CurrencyCentsInput({
  valueCents,
  onValueCentsChange,
  className,
  id,
  invalid,
  ...rest
}: BaseProps & {
  valueCents: number | null;
  onValueCentsChange: (cents: number | null) => void;
}) {
  const autoId = useId();
  const digits = centsToCentsDigits(valueCents);
  const display = formatCentsDigits(digits);

  return (
    <Input
      {...rest}
      id={id ?? autoId}
      invalid={invalid}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={display}
      onChange={() => {
        /* Digits handled in onKeyDown — ignore paste/parse of formatted text. */
      }}
      onKeyDown={(event) =>
        onCentsKeyDown(event, digits, (next) => {
          onValueCentsChange(centsDigitsToCents(next));
        })
      }
      onPaste={(event) => {
        event.preventDefault();
        const text = event.clipboardData.getData("text");
        const next = brlStringToCentsDigits(text);
        onValueCentsChange(centsDigitsToCents(next));
      }}
      className={className}
    />
  );
}

/**
 * Currency field for GET forms.
 * Visible masked field + hidden `name` with integer reais.
 */
export function CurrencyReaisField({
  name,
  defaultReais,
  className,
  id,
  invalid,
  ...rest
}: BaseProps & {
  name: string;
  defaultReais?: number | null;
}) {
  const autoId = useId();
  const [digits, setDigits] = useState(reaisToCentsDigits(defaultReais ?? null));
  const reais = centsDigitsToReais(digits);
  const display = formatCentsDigits(digits);

  return (
    <>
      <input type="hidden" name={name} value={reais ?? ""} />
      <Input
        {...rest}
        id={id ?? autoId}
        invalid={invalid}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={display}
        onChange={() => {}}
        onKeyDown={(event) => onCentsKeyDown(event, digits, setDigits)}
        onPaste={(event) => {
          event.preventDefault();
          setDigits(brlStringToCentsDigits(event.clipboardData.getData("text")));
        }}
        className={className}
      />
    </>
  );
}

/**
 * Hero price_label field — stores formatted BRL string.
 * Digits fill centavos one by one (no jump on delete/type).
 */
export function CurrencyLabelInput({
  name,
  defaultValue,
  className,
  id,
  invalid,
  ...rest
}: BaseProps & {
  name: string;
  defaultValue?: string | null;
}) {
  const autoId = useId();
  const [digits, setDigits] = useState(brlStringToCentsDigits(defaultValue ?? ""));
  const display = formatCentsDigits(digits);

  return (
    <>
      <input type="hidden" name={name} value={display} />
      <Input
        {...rest}
        id={id ?? autoId}
        invalid={invalid}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={display}
        onChange={() => {}}
        onKeyDown={(event) => onCentsKeyDown(event, digits, setDigits)}
        onPaste={(event) => {
          event.preventDefault();
          setDigits(brlStringToCentsDigits(event.clipboardData.getData("text")));
        }}
        className={className}
      />
    </>
  );
}
