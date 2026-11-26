// format.js: small helpers shared by several pages.

// "2026-12-01 08:00:00" (from MySQL) -> "Dec 1, 2026, 8:00 AM" for display.
export const fmt = (s) =>
  s ? new Date(s.replace(' ', 'T')).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : ''

// "2026-12-01 08:00:00" -> "2026-12-01T08:00", the format <input type="datetime-local"> needs.
export const toInput = (s) => (s ? s.replace(' ', 'T').slice(0, 16) : '')

// A JavaScript Date -> "2026-12-01T08:00" in the browser's local time (for default form values).
export const inputDate = (d) => {
  const p = (n) => String(n).padStart(2, '0') // 5 -> "05"
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

// 125 seconds -> "02:05" for the countdown.
export const mmss = (secs) =>
  `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`

// Friendly text for the status words stored in the database.
export const STATUS_LABEL = {
  in_progress: 'In progress',
  submitted: 'Submitted',
  expired: 'Time ran out',
}
