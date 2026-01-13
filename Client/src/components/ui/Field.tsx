import type { ReactNode, Ref } from "react";

export function Field(props: {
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
  return (
    <div>
      <label className={[
        "flex items-center gap-2 font-semibold uppercase tracking-wider",
        large ? "text-sm" : "text-xs",
        light ? "text-slate-600" : "text-slate-500",
      ].join(" ")}>
        {props.icon && (
          <span className={[
            light ? "text-[#2C8FF4]" : "text-slate-400",
            large ? "[&_svg]:w-5 [&_svg]:h-5" : "[&_svg]:w-4 [&_svg]:h-4",
          ].join(" ")}>{props.icon}</span>
        )}
        {props.label}
      </label>
      <input
        ref={props.inputRef}
        value={props.value}
        placeholder={props.placeholder ?? ""}
        onChange={(e) => props.onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && props.onEnter?.()}
        className={[
          "mt-1.5 w-full rounded-xl border outline-none transition-shadow focus:ring-2",
          large ? "px-5 py-4 text-base" : "px-4 py-3",
          light
            ? [
              "bg-white text-slate-800 placeholder:text-slate-400",
              props.invalid
                ? "border-red-500 focus:border-red-500 focus:ring-red-500/30"
                : "border-slate-300 focus:border-[#2C8FF4] focus:ring-[#2C8FF4]/20",
            ].join(" ")
            : [
              "border-slate-600 bg-slate-800 text-white placeholder:text-slate-500",
              props.invalid
                ? "border-red-500 focus:border-red-500 focus:ring-red-500/30"
                : "border-slate-600 focus:border-emerald-500 focus:ring-emerald-500/30",
            ].join(" "),
        ].join(" ")}
      />
      {props.error && (
        <p className="mt-1.5 text-xs text-red-500" role="alert">{props.error}</p>
      )}
    </div>
  );
}

export function FieldRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-0.5 text-sm text-slate-200">{value}</p>
    </div>
  );
}
