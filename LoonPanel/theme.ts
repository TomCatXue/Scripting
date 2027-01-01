// @ts-nocheck

export const THEME = {
  text: { light: "#1C1C1E", dark: "#FFFFFF" } as any,
  muted: { light: "#48484A", dark: "#EBEBF5" } as any,
  dim: { light: "#8E8E93", dark: "#A1A1A6" } as any,
  blue: { light: "#007AFF", dark: "#0A84FF" } as any,
  green: { light: "#34C759", dark: "#30D158" } as any,
  orange: { light: "#FF9500", dark: "#FF9F0A" } as any,
  red: { light: "#FF3B30", dark: "#FF453A" } as any,
  purple: { light: "#AF52DE", dark: "#BF5AF2" } as any,
  track: { light: "#E5E5EA", dark: "#2C2C2E" } as any,
  borderSolid: { light: "#D9D9DE", dark: "#3A3A3C" } as any,
  fill: { light: "rgba(120,120,128,0.12)", dark: "rgba(120,120,128,0.24)" } as any,
  cardBg: { light: "#FFFFFF", dark: "#161719" } as any,
  surface: { light: "#FFFFFF", dark: "#1C1C1E" } as any,
  pageBg: { light: "#F1F1F5", dark: "#000000" } as any,
  separator: { light: "rgba(0,0,0,0.07)", dark: "rgba(255,255,255,0.09)" } as any,
  bg: {
    light: {
      gradient: [
        { color: "#F8FAFD", location: 0 },
        { color: "#EDF2F8", location: 1 },
      ],
      startPoint: { x: 0.5, y: 0 },
      endPoint: { x: 0.5, y: 1 },
    },
    dark: {
      gradient: [
        { color: "#151D30", location: 0 },
        { color: "#080B12", location: 1 },
      ],
      startPoint: { x: 0.5, y: 0 },
      endPoint: { x: 0.5, y: 1 },
    },
  } as any,
}

export const HIG_FONT = {
  hero: 28,
  mediumHero: 32,
  statLarge: 20,
  statMedium: 16,
  title: 15,
  smallTitle: 13,
  headline: 13,
  body: 12,
  subhead: 11,
  caption: 10,
} as const

export function formatTime(value?: number): string {
  if (!value || !Number.isFinite(value)) return "--:--"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "--:--"
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`
}

export function formatDateTime(value?: number): string {
  if (!value || !Number.isFinite(value)) return "--"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "--"
  return `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${formatTime(value)}`
}
