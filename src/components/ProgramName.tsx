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
  if (lower.includes('devir')) return 'font-bold text-amber-700'
  if (lower.includes('maestria')) return 'font-bold text-emerald-700'
  if (lower.includes('sing')) return 'font-bold text-purple-700'
  return ''
}

/**
 * Retorna as classes Tailwind para chip/selo colorido do programa com fundo sutil,
 * borda e texto na cor oficial do programa.
 */
export function programBadgeClass(name: string): string {
  if (!name) return 'bg-stone-100 text-stone-700 border-stone-200'
  const lower = name.toLowerCase()
  if (lower.includes('riquezas')) {
    return 'bg-metanoia-orange-50 text-metanoia-orange-700 border-metanoia-orange-200'
  }
  if (lower.includes('alta potência') || lower.includes('alta potencia')) {
    return 'bg-metanoia-green-50 text-metanoia-green-800 border-metanoia-green-200'
  }
  if (lower.includes('devir')) {
    return 'bg-amber-50 text-amber-800 border-amber-200'
  }
  if (lower.includes('maestria')) {
    return 'bg-emerald-50 text-emerald-800 border-emerald-200'
  }
  if (lower.includes('sing')) {
    return 'bg-purple-50 text-purple-800 border-purple-200'
  }
  return 'bg-stone-100 text-stone-700 border-stone-200'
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

interface ProgramBadgeProps {
  name: string
  className?: string
  display?: boolean
  size?: 'sm' | 'md'
}

/**
 * Chip/selo colorido do programa com a cor oficial (RIQUEZAS: laranja,
 * ALTA POTÊNCIA: verde escuro, DEVIR: âmbar, MAESTRIA: esmeralda, Sing.: roxo).
 */
export function ProgramBadge({ name, className, display = true, size = 'sm' }: ProgramBadgeProps) {
  const text = display ? displayProgramName(name) : name
  return (
    <span
      className={cn(
        'inline-flex items-center font-medium rounded-full border',
        size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs sm:text-sm',
        programBadgeClass(name),
        className,
      )}
    >
      {text}
    </span>
  )
}
