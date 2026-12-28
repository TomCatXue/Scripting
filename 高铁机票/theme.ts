import type { Color } from "scripting"

export const FONT = {
  tag: 11,
  note: 12,
  label: 13,
  text: 15,
  title: 17,
  big: 20,
  hero: 28,
} as const

export const GAP = 12
export const PAD = 16
export const RADIUS = 24
export const SIDE = 16

export const ACCENT: Color = "systemBlue"
export const FLIGHT: Color = "systemBlue"
export const RAIL: Color = "systemRed"
export const SUCCESS: Color = "systemGreen"
export const WARN: Color = "systemOrange"

export const C = {
  bg: "systemGroupedBackground",
  card: "secondarySystemGroupedBackground",
  label: "label",
  secondary: "secondaryLabel",
  tertiary: "tertiaryLabel",
  separator: "separator",
  fill: "tertiarySystemFill",
  blue: "systemBlue",
  red: "systemRed",
  green: "systemGreen",
  orange: "systemOrange",
} as const

export const RR = (r: number) => ({ type: "rect" as const, cornerRadius: r, style: "continuous" as const })
export const CAPSULE = { type: "capsule" as const, style: "continuous" as const }

export function alpha(hex: string, a: number): Color {
  const h = hex.replace("#", "")
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${a})` as Color
}
