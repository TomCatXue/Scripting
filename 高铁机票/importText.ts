import { parseCalendarEvent } from "./calendar"
import type { Trip } from "./model"

function hashText(value: string): string {
  let hash = 2166136261
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function parseDateAndTime(raw: string, now = Date.now()): Date | null {
  const text = String(raw ?? "")
  let year = 0, month = 0, day = 0
  let match = text.match(/(20\d{2})\s*[年./-]\s*(\d{1,2})\s*[月./-]\s*(\d{1,2})\s*日?/)
  if (match) {
    year = Number(match[1]); month = Number(match[2]); day = Number(match[3])
  } else if ((match = text.match(/(?<!\d)(20\d{2})(\d{2})(\d{2})(?!\d)/))) {
    year = Number(match[1]); month = Number(match[2]); day = Number(match[3])
  } else if ((match = text.match(/(\d{1,2})\s*月\s*(\d{1,2})\s*日?/))) {
    year = new Date(now).getFullYear(); month = Number(match[1]); day = Number(match[2])
  } else if ((match = text.match(/(?<!\d)(\d{1,2})\/(\d{1,2})(?!\/)/))) {
    year = new Date(now).getFullYear(); month = Number(match[1]); day = Number(match[2])
  }
  if (!year || !month || !day) return null
  const time = text.match(/(?:^|[^\d])(\d{1,2})[:：](\d{2})(?:[^\d]|$)/)
  const date = new Date(year, month - 1, day, time ? Number(time[1]) : 0, time ? Number(time[2]) : 0, 0, 0)
  if (!Number.isFinite(date.getTime()) || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return date
}

export function parseImportedText(raw: string, now = Date.now()): Trip | null {
  const text = String(raw ?? "").trim()
  if (!text) return null
  const date = parseDateAndTime(text, now)
  if (!date) return null
  const parsed = parseCalendarEvent({
    identifier: `import-${hashText(text)}`,
    title: text,
    notes: text,
    location: "",
    startDate: date,
    endDate: date,
    occurrenceDate: date,
    lastModifiedDate: new Date(now),
    calendar: { identifier: "import", title: "" },
  }, now)
  if (!parsed) return null
  return {
    ...parsed,
    id: `import:${hashText(text)}`,
    source: "import",
    arriveAt: undefined,
    eventId: undefined,
    calendarId: undefined,
    createdAt: now,
    updatedAt: now,
    statusText: "已导入，请核对",
  }
}
