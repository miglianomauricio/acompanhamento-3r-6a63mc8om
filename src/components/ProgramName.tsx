import type { ReactNode } from 'react'
import { displayProgramName } from '@/lib/program-utils'
import { cn } from '@/lib/utils'

/**
 * Returns the visual identity class for a program based on its name.
 *
 * - METANOIA RIQUEZAS      → bold + Metanoia orange (Pantone 2019C: #D76B00)
 * - METANOIA ALTA POTÊNCIA → bold + Metanoia dark green (Pantone 3308C: #004538)
 * - Other programs (DEVIR, MAESTRIA, Sing.) → no special styling (standard)
 *
 * Detection works on both the raw stored name ("METANOIA RIQUEZAS") and the
 * display name produced by `displayProgramName` ("RIQUEZAS"), since the
 * distinguishing keywords survive that transformation.
 */
export function programNameClass(name: string): string {
  if (!name) return ''
  const lower = name.toLowerCase()
  if (lower.includes('riquezas')) return 'font-bold text-metanoia-orange-500'
  if (lower.includes('alta potência') || lower.includes('alta potencia')) {
    return 'font-bold text-metanoia-green-500'
  }
  return ''
}

interface ProgramNameProps {
  /** The program name. Raw by default; pass `display={false}` if already display-transformed. */
  name: string
  className?: string
  /** Apply `displayProgramName` (strip "METANOIA " prefix etc.). Default true. */
  display?: boolean
  children?: ReactNode
}

/**
 * Renders a program name with its visual identity applied (bold + color for
 * RIQUEZAS / ALTA POTÊNCIA, standard otherwise). Use everywhere a program
 * name is shown so styling stays consistent across the interface.
 */
export function ProgramName({ name, className, display = true }: ProgramNameProps) {
  const text = display ? displayProgramName(name) : name
  // programNameClass is appended last so the program identity wins over any
  // conflicting color/weight passed via className (twMerge keeps the last).
  return <span className={cn(className, programNameClass(name))}>{text}</span>
}
