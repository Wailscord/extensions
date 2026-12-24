import { FormItem, Select, Slider } from "@wailscord/api";
import type { Hex } from "./circle";
import type { Fill } from "./loop";

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function Range({ label, unit, value, min, max, step = 1, change }: { label: string; unit: string; value: number; min: number; max: number; step?: number; change(value: number): void }) {
  return <FormItem title={`${label}: ${value}${unit}`}>
    <Slider aria-label={label} aria-valuetext={`${value}${unit}`} value={value} min={min} max={max} step={step} onChange={(next) => change(Math.round(next / step) * step)} />
  </FormItem>;
}

export function Choice<V extends string>({ label, value, options, change }: { label: string; value: V; options: readonly (readonly [value: V, label: string])[]; change(value: V): void }) {
  return <FormItem title={label}>
    <Select aria-label={label} value={value} options={options.map(([value, label]) => ({ value, label }))} onChange={change} />
  </FormItem>;
}

function ColorInput({ label, value, change }: { label: string; value: Hex; change(value: Hex): void }) {
  return <input type="color" className="quick-image-editor-color wc-focus-ring" aria-label={label} value={value} onChange={(event) => change(event.currentTarget.value as Hex)} />;
}

export function ColorField({ label, ...rest }: { label: string; value: Hex; change(value: Hex): void }) {
  return <FormItem title={label}><ColorInput label={label} {...rest} /></FormItem>;
}

export function PlainOrColor<V extends string>({ label, value, plain, standard, change }: {
  label: string; value: V | Hex; plain: readonly (readonly [value: V, label: string])[]; standard: Hex; change(value: V | Hex): void;
}) {
  const color = value.startsWith("#") ? value as Hex : undefined;
  return <FormItem title={label}>
    <div className="quick-image-editor-fill">
      <Select aria-label={label} value={color ? "color" : value} options={[...plain.map(([value, label]) => ({ value: value as string, label })), { value: "color", label: "One color" }]}
        onChange={(next) => change(next === "color" ? standard : next as V)} />
      {color && <ColorInput label={`${label} color`} value={color} change={change} />}
    </div>
  </FormItem>;
}

export function FillField({ label, value, change }: { label: string; value: Fill; change(value: Fill): void }) {
  return <PlainOrColor label={label} value={value} standard="#ffffff" plain={[["transparent", "Transparent"], ["discord", "Color of your chat"]]} change={change} />;
}
