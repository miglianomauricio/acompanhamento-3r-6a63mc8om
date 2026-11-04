import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type HomeCardTone = 'dark' | 'light' | 'yellow' | 'green' | 'blue' | 'purple'

const TONE_CLASSES: Record<HomeCardTone, { card: string; icon: string }> = {
  dark: {
    card: 'bg-emerald-950 text-white border-emerald-950',
    icon: 'bg-emerald-200 text-emerald-950',
  },
  light: { card: 'bg-white border-emerald-200', icon: 'bg-emerald-100 text-emerald-800' },
  yellow: { card: 'bg-amber-50 border-amber-300', icon: 'bg-amber-300 text-amber-950' },
  green: { card: 'bg-emerald-50 border-emerald-300', icon: 'bg-emerald-600 text-white' },
  blue: { card: 'bg-blue-50 border-blue-300', icon: 'bg-blue-600 text-white' },
  purple: { card: 'bg-violet-50 border-violet-300', icon: 'bg-violet-500 text-white' },
}

interface HomeJourneyCardProps {
  to: string
  title: string
  subtitle: string
  icon: LucideIcon
  tone: HomeCardTone
  /** Número real; null enquanto carrega. */
  count: number | null
  countLabel?: string
}

/** Card clicável do dashboard inicial: ícone, nome, subtítulo e número real. */
export function HomeJourneyCard({
  to,
  title,
  subtitle,
  icon: Icon,
  tone,
  count,
  countLabel,
}: HomeJourneyCardProps) {
  const classes = TONE_CLASSES[tone]
  return (
    <Link
      to={to}
      aria-label={`${title}: ${subtitle}`}
      className={cn(
        'group flex items-center gap-3 rounded-2xl border p-3 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600',
        classes.card,
      )}
    >
      <span
        className={cn(
          'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
          classes.icon,
        )}
      >
        <Icon className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-bold leading-tight">{title}</span>
        <span className="block text-xs leading-snug opacity-80">{subtitle}</span>
      </span>
      <span className="flex shrink-0 flex-col items-end">
        <span className="text-2xl font-extrabold tabular-nums leading-none">
          {count === null ? '—' : count.toLocaleString('pt-BR')}
        </span>
        {countLabel && <span className="mt-1 text-[10px] opacity-70">{countLabel}</span>}
      </span>
    </Link>
  )
}
