/**
 * Helper utilities for standardizing dates across the system.
 * Dates are stored in YYYY-MM-DD format (or extracted as 10 characters).
 */

/**
 * Extracts pure YYYY-MM-DD from any date representation
 * (e.g. "1990-11-06 12:00:00.000Z", "1990-11-06T00:00:00.000Z", Date object, etc.)
 */
export function extractDate(value: string | Date | null | undefined): string {
  if (!value) return ''
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return ''
    return value.toISOString().slice(0, 10)
  }
  const str = String(value).trim()
  if (!str) return ''
  return str.slice(0, 10)
}
