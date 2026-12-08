import { Building2, ChevronLeft, ChevronRight, Landmark, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Link } from 'react-router-dom'
import type { EventoMemoria, IndicadoresMemoria, OrdenacaoMemoria } from '@/services/memoria'
import { cn } from '@/lib/utils'

/** Vocabulário visual por território (cores suaves, mesmo tom institucional). */
const CLASSE_TERRITORIO: Record<string, string> = {
  Oportunidades: 'border-amber-700/25 bg-amber-50 text-amber-900',
  Construção: 'border-sky-700/25 bg-sky-50 text-sky-900',
  Consolidação: 'border-violet-700/25 bg-violet-50 text-violet-900',
  Cultivo: 'border-emerald-700/25 bg-emerald-50 text-emerald-900',
}

/** Campo não registrado — representação explícita, nunca inventado. */
export function Vazio({ texto = '—' }: { texto?: string }) {
  return <span className="text-stone-400">{texto}</span>
}

export function BadgeTerritorio({ territorio }: { territorio: string }) {
  if (!territorio) return <Vazio />
  const classe = CLASSE_TERRITORIO[territorio] ?? 'border-stone-300 bg-stone-100 text-stone-600'
  return (
    <Badge variant="outline" className={classe}>
      {territorio}
    </Badge>
  )
}

export function BadgeNatureza({ natureza }: { natureza: string }) {
  if (!natureza) return <Vazio />
  return (
    <Badge variant="outline" className="border-emerald-900/15 bg-white text-stone-700">
      {natureza}
    </Badge>
  )
}

export function BadgeMarco({ isMarco }: { isMarco: boolean }) {
  if (!isMarco) return null
  return (
    <Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary">
      Marco
    </Badge>
  )
}

/** Data real do acontecimento (ISO → dd/mm/aaaa); vazio = "—". */
export function DataEvento({ iso }: { iso: string }) {
  if (!iso) return <Vazio />
  const d = new Date(iso)
  if (isNaN(d.getTime())) return <Vazio texto={iso} />
  return (
    <time dateTime={iso} className="font-medium text-emerald-950">
      {d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })}
    </time>
  )
}

/** Nome da pessoa — link interno à Mesa da Pessoa (não recarrega a página). */
function LinkPessoa({ id, nome }: { id: string; nome: string }) {
  if (!id || !nome) return <Vazio />
  return (
    <Link
      to={`/universo-de-pessoas/${id}`}
      className="font-medium text-emerald-950 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {nome}
    </Link>
  )
}

/** Nome da obra — link interno à Mesa da Obra (não recarrega a página). */
function LinkObra({ id, nome }: { id: string; nome: string }) {
  if (!id || !nome) return <Vazio />
  return (
    <Link
      to={`/universo-de-obras/${id}`}
      className="text-emerald-950 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {nome}
    </Link>
  )
}

/** Indicadores — faixa horizontal compacta, mesmo padrão das demais páginas. */
export function Indicadores({ dados }: { dados: IndicadoresMemoria | null }) {
  const cards: {
    rotulo: string
    valor: number | null
    icone: React.ComponentType<{ className?: string }>
  }[] = [
    {
      rotulo: 'Eventos publicados',
      valor: dados ? dados.publicados : null,
      icone: Landmark,
    },
    { rotulo: 'Marcos', valor: dados ? dados.marcos : null, icone: Users },
  ]

  return (
    <div className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white shadow-sm">
      <dl className="flex divide-x divide-emerald-900/10 overflow-x-auto">
        {cards.map(({ rotulo, valor, icone: Icone }) => (
          <div
            key={rotulo}
            className="flex min-w-[9.5rem] flex-1 items-center gap-2.5 px-3.5 py-2.5"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icone className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <dd className="font-serif text-lg font-semibold leading-none text-emerald-950">
                {valor === null ? '—' : valor.toLocaleString('pt-BR')}
              </dd>
              <dt className="mt-1 truncate text-[11px] font-medium text-stone-600">{rotulo}</dt>
            </div>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** Anel da linha do tempo (desktop) / ponto (mobile). */
function MarcoTimeline({ evento }: { evento: EventoMemoria }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-3 w-3 shrink-0 rounded-full border-2',
        evento.is_marco ? 'border-primary bg-primary' : 'border-stone-300 bg-white',
      )}
    />
  )
}

/** Cartão de um evento na linha do tempo. */
export function EventoCartao({ evento }: { evento: EventoMemoria }) {
  return (
    <div
      className={cn(
        'flex-1 rounded-lg border px-3.5 py-2.5 text-sm shadow-sm',
        evento.is_marco ? 'border-primary/25 bg-white' : 'border-emerald-900/10 bg-white',
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-serif text-base font-semibold text-emerald-950">
          {evento.title ? evento.title : <Vazio />}
        </span>
        <BadgeMarco isMarco={evento.is_marco} />
      </div>
      <p className="mt-1 text-xs text-stone-600">
        <DataEvento iso={evento.event_date} />
        <span className="mx-1.5 text-stone-300">·</span>
        <BadgeTerritorio territorio={evento.territorio} />
        <span className="mx-1.5 text-stone-300">·</span>
        <BadgeNatureza natureza={evento.natureza} />
      </p>
      {evento.description && (
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-stone-700">
          {evento.description}
        </p>
      )}
      <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
        <span className="inline-flex items-center gap-1">
          <Users className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
          {evento.pessoas.length > 0 ? (
            evento.pessoas.map((p, i) => (
              <span key={p.id}>
                {i > 0 && <span className="text-stone-300">, </span>}
                <LinkPessoa id={p.id} nome={p.nome} />
              </span>
            ))
          ) : (
            <Vazio />
          )}
        </span>
        <span className="inline-flex items-center gap-1">
          <Building2 className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
          {evento.obras.length > 0 ? (
            evento.obras.map((o, i) => (
              <span key={o.id}>
                {i > 0 && <span className="text-stone-300">, </span>}
                <LinkObra id={o.id} nome={o.nome} />
              </span>
            ))
          ) : (
            <Vazio />
          )}
        </span>
      </div>
    </div>
  )
}

/**
 * Linha do tempo cronológica vertical: data real à esquerda (desktop), anel
 * com destaque para marcos, cartão do evento à direita. No mobile, empilha.
 */
export function MemoriaTimeline({ eventos }: { eventos: EventoMemoria[] }) {
  return (
    <ol className="relative pl-6">
      <span
        aria-hidden="true"
        className="absolute bottom-2 left-[5px] top-2 w-px bg-emerald-900/15"
      />
      {eventos.map((evento) => (
        <li key={evento.id} className="relative pb-3 last:pb-0">
          <span className="absolute left-[-6px] top-4">
            <MarcoTimeline evento={evento} />
          </span>
          <EventoCartao evento={evento} />
        </li>
      ))}
    </ol>
  )
}

export function PaginacaoMemoria({
  page,
  totalPages,
  totalItems,
  onPage,
  modo,
}: {
  page: number
  totalPages: number
  totalItems: number
  onPage: (p: number) => void
  modo: 'historia' | 'marcos'
}) {
  const rotulo = modo === 'marcos' ? 'marcos' : 'eventos'
  return (
    <div className="flex flex-col items-center justify-between gap-2 border-t border-emerald-900/10 px-4 py-3 text-sm text-stone-600 sm:flex-row">
      <span aria-live="polite">
        Página {page.toLocaleString('pt-BR')} de {totalPages.toLocaleString('pt-BR')} ·{' '}
        {totalItems.toLocaleString('pt-BR')} {rotulo} no filtro atual
      </span>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(page - 1)}
          disabled={page <= 1}
          aria-label="Página anterior"
        >
          <ChevronLeft className="h-4 w-4" />
          Anterior
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onPage(page + 1)}
          disabled={page >= totalPages}
          aria-label="Próxima página"
        >
          Próxima
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}

export const ROTULO_ORDENACAO_MEMORIA: Record<OrdenacaoMemoria, string> = {
  recentes: 'Data real (recentes)',
  antigos: 'Data real (antigos)',
}
