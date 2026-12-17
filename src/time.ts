const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Compact relative time for board cards. Falls back when the timestamp is missing. */
export function formatRelativeTime(createdAt: number, now = Date.now()): string {
  if (!Number.isFinite(createdAt) || createdAt <= 0) return 'just now'
  const delta = Math.max(0, now - createdAt)
  if (delta < 45_000) return 'just now'
  if (delta < HOUR) {
    const minutes = Math.round(delta / MINUTE)
    return minutes === 1 ? '1 min ago' : `${minutes} min ago`
  }
  if (delta < DAY) {
    const hours = Math.round(delta / HOUR)
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`
  }
  if (delta < 7 * DAY) {
    const days = Math.round(delta / DAY)
    return days === 1 ? '1 day ago' : `${days} days ago`
  }
  return new Date(createdAt).toLocaleDateString()
}
