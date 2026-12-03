import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface UniversoTerritorio {
  id: string
  nome: string
  lema: string
  descricao: string
  to?: string
}

/**
 * Cartão de um território de atuação (ou de uma futura Mesa).
 * Quando `to` está indefinido a funcionalidade ainda não existe: o cartão é
 * renderizado como placeholder identificado (selo "Em construção") — sem
 * clique, sem navegação para rota inexistente.
 */
export function TerritorioCard({
  territorio,
  icone: Icone,
  placeholder,
  placeholderLabel = 'Em construção',
  className,
}: {
  territorio: UniversoTerritorio
  icone: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>
  placeholder?: boolean
  placeholderLabel?: string
  className?: string
}) {
  const iconeNode = (
    <span
      className={cn(
        'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl',
        placeholder ? 'bg-stone-200/80 text-stone-500' : 'bg-primary/10 text-primary',
      )}
    >
      <Icone className="h-5 w-5" />
    </span>
  )

  const corpo = (
    <>
      <div className="flex items-start justify-between gap-3">
        {iconeNode}
        {placeholder ? (
          <span className="rounded-full bg-stone-200/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-600">
            {placeholderLabel}
          </span>
        ) : (
          <ArrowUpRight className="h-4 w-4 text-primary/70" />
        )}
      </div>
      <h3 className="mt-3 font-serif text-xl font-semibold leading-snug text-emerald-950">
        {territorio.nome}
      </h3>
      {!placeholder && <p className="text-sm font-medium text-accent">{territorio.lema}</p>}
      <p className="mt-1 text-sm leading-relaxed text-stone-600">{territorio.descricao}</p>
    </>
  )

  if (placeholder || !territorio.to) {
    return (
      <div
        aria-disabled="true"
        className={cn(
          'relative rounded-2xl border border-dashed border-stone-300 bg-stone-50/70 p-5',
          className,
        )}
      >
        {corpo}
      </div>
    )
  }

  return (
    <Link
      to={territorio.to}
      className={cn(
        'group relative flex h-full flex-col rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 hover:shadow-md',
        className,
      )}
    >
      {corpo}
    </Link>
  )
}
