import React, { forwardRef, useMemo, type ReactNode, type Ref } from "react";
import PhoneInput from "react-phone-number-input";
import "react-phone-number-input/style.css";

export function PhoneField(props: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
  inputRef?: Ref<HTMLInputElement>;
  onEnter?: () => void;
  invalid?: boolean;
  error?: string;
  icon?: ReactNode;
  variant?: "default" | "light";
  size?: "default" | "large";
}) {
  const light = props.variant === "light";
  const large = props.size === "large";
  const inputClasses = [
    "PhoneInputInput border-0 outline-none bg-transparent w-full min-w-0",
    large ? "px-5 py-4 text-base" : "px-2 py-3 text-[length:inherit]",
  ].join(" ");

  const wrapperClasses = [
    "mt-1.5 w-full rounded-xl border outline-none transition-shadow focus-within:ring-2 flex items-center",
    large ? "pl-2 pr-5" : "pl-2 pr-4",
    light
      ? [
        "bg-white text-slate-800 placeholder:text-slate-400",
        props.invalid
          ? "border-red-500 focus-within:border-red-500 focus-within:ring-red-500/30"
          : "border-slate-300 focus-within:border-[#2C8FF4] focus-within:ring-[#2C8FF4]/20",
      ].join(" ")
      : [
        "border-slate-600 bg-slate-800 text-white placeholder:text-slate-500",
        props.invalid
          ? "border-red-500 focus-within:ring-red-500/30"
          : "border-slate-600 focus-within:border-emerald-500 focus-within:ring-emerald-500/30",
      ].join(" "),
  ].join(" ");

  const inputRef = props.inputRef;
  const CustomInput = useMemo(
    () =>
      forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { value?: string; onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void }>(
        (inputProps, ref) => (
          <input
            {...inputProps}
            type="tel"
            ref={(el) => {
              if (inputRef && typeof inputRef === "object" && "current" in inputRef) (inputRef as React.MutableRefObject<HTMLInputElement | null>).current = el;
              if (typeof ref === "function") ref(el);
              else if (ref) (ref as React.MutableRefObject<HTMLInputElement | null>).current = el;
            }}
            className={[inputProps.className, inputClasses].filter(Boolean).join(" ")}
          />
        )
      ),
    [inputClasses, inputRef]
  );

  return (
    <div>
      <label
        className={[
          "flex items-center gap-2 font-semibold uppercase tracking-wider",
          large ? "text-sm" : "text-xs",
          light ? "text-slate-600" : "text-slate-500",
        ].join(" ")}
      >
        {props.icon && (
          <span
            className={[
              light ? "text-[#2C8FF4]" : "text-slate-400",
              large ? "[&_svg]:w-5 [&_svg]:h-5" : "[&_svg]:w-4 [&_svg]:h-4",
            ].join(" ")}
          >
            {props.icon}
          </span>
        )}
        {props.label}
      </label>
      <div className={wrapperClasses} aria-invalid={props.invalid ? "true" : undefined}>
        <PhoneInput
          international
          defaultCountry="AU"
          placeholder={props.placeholder ?? ""}
          value={props.value || undefined}
          onChange={(v) => props.onChange(v ?? "")}
          onKeyDown={(e: React.KeyboardEvent) => e.key === "Enter" && props.onEnter?.()}
          className="PhoneInput flex-1 min-w-0 flex items-center gap-1"
          inputComponent={CustomInput}
        />
      </div>
      {props.error && (
        <p className="mt-1.5 text-xs text-red-500" role="alert">
          {props.error}
        </p>
      )}
    </div>
  );
}
