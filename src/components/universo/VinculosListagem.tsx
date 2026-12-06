import {
  Handshake,
  Users,
  Building2,
  CheckCircle2,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Link } from 'react-router-dom'
import type {
  IndicadoresVinculos,
  OrdenacaoVinculos,
  VinculoUniverso,
} from '@/services/universo-vinculos'
import { cn } from '@/lib/utils'

/** Vocabulário da situação — mesmo da natureza (relationship_type). */
export const ROTULO_NATUREZA: Record<string, string> = {
  atual: 'Atual',
  historico: 'Histórico',
}

/** Campo de vínculo não registrado — representação explícita, nunca inventado. */
export function Vazio({ texto = '—' }: { texto?: string }) {
  return <span className="text-stone-400">{texto}</span>
}

/**
 * Situação do vínculo: atual / histórico / não determinada — mesma distinção
 * das Mesas (relationship_type). Valor vazio ou fora do vocabulário é
 * "não determinada", nunca inferido como ativo.
 */
export function BadgeSituacaoVinculo({ natureza }: { natureza: string }) {
  if (natureza === 'atual') {
    return (
      <Badge variant="outline" className="border-emerald-700/30 bg-emerald-50 text-emerald-900">
        Atual
      </Badge>
    )
  }
  if (natureza === 'historico') {
    return (
      <Badge variant="outline" className="border-stone-300 bg-stone-100 text-stone-600">
        Histórico
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="border-dashed border-stone-300 bg-white text-stone-500">
      Não determinada
    </Badge>
  )
}

export function BadgePrimario({ primario }: { primario: boolean }) {
  return primario ? (
    <Badge variant="outline" className="border-primary/30 bg-primary/5 text-primary">
      Primário
    </Badge>
  ) : (
    <Vazio />
  )
}

export const ROTULO_ORDENACAO: Record<OrdenacaoVinculos, string> = {
  pessoa_asc: 'Pessoa (A–Z)',
  pessoa_desc: 'Pessoa (Z–A)',
  obra_asc: 'Obra (A–Z)',
  recentes: 'Mais recentes',
  antigos: 'Mais antigos',
}

/** Período registrado (start_date/end_date ISO → ano-mês); vazio = "—". */
function formatarData(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function PeriodoVinculo({ start, end }: { start: string; end: string }) {
  const ini = formatarData(start)
  const fim = formatarData(end)
  if (!ini && !fim) return <Vazio />
  if (ini && fim) return <span className="text-stone-700">{`${ini} – ${fim}`}</span>
  if (ini) return <span className="text-stone-700">Desde {ini}</span>
  return <span className="text-stone-700">Até {fim}</span>
}

export function Indicadores({ dados }: { dados: IndicadoresVinculos | null }) {
  const cards: {
    rotulo: string
    valor: number | null
    icone: React.ComponentType<{ className?: string }>
  }[] = [
    { rotulo: 'Total de vínculos', valor: dados ? dados.total : null, icone: Handshake },
    { rotulo: 'Atuais', valor: dados ? dados.atuais : null, icone: CheckCircle2 },
    { rotulo: 'Históricos', valor: dados ? dados.historicos : null, icone: Building2 },
    {
      rotulo: 'Não determinados',
      valor: dados ? dados.nao_determinados : null,
      icone: HelpCircle,
    },
    { rotulo: 'Primários', valor: dados ? dados.primarios : null, icone: Users },
  ]

  // Faixa horizontal compacta: um único cartão contínuo com os 5 indicadores
  // lado a lado (rolagem horizontal no mobile), liberando espaço vertical para
  // a listagem — mesmo padrão aprovado em Pessoas e Obras.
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

/** Nome da pessoa — link interno à Mesa da Pessoa (não recarrega a página). */
export function LinkPessoa({ id, nome }: { id: string; nome: string }) {
  if (!id || !nome) return <Vazio texto="Pessoa não identificada" />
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
export function LinkObra({ id, nome }: { id: string; nome: string }) {
  if (!id || !nome) return <Vazio texto="Obra não identificada" />
  return (
    <Link
      to={`/universo-de-obras/${id}`}
      className="text-emerald-950 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      {nome}
    </Link>
  )
}

export function VinculoLinha({ vinculo }: { vinculo: VinculoUniverso }) {
  return (
    <div
      className={cn(
        'grid grid-cols-2 items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-stone-50',
        'md:grid-cols-[1.3fr_1.2fr_0.8fr_0.9fr_0.7fr_0.8fr]',
      )}
    >
      <span className="col-span-2 truncate md:col-span-1">
        <LinkPessoa id={vinculo.pessoa_id} nome={vinculo.pessoa_nome} />
      </span>
      <span className="truncate">
        <LinkObra id={vinculo.obra_id} nome={vinculo.obra_nome} />
      </span>
      <span className="truncate text-stone-700">{vinculo.funcao ? vinculo.funcao : <Vazio />}</span>
      <span className="truncate text-stone-700">
        {vinculo.natureza ? (ROTULO_NATUREZA[vinculo.natureza] ?? vinculo.natureza) : <Vazio />}
      </span>
      <span>
        <BadgeSituacaoVinculo natureza={vinculo.natureza} />
      </span>
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <BadgePrimario primario={vinculo.primario} />
        <PeriodoVinculo start={vinculo.start_date} end={vinculo.end_date} />
      </span>
    </div>
  )
}

export function CabecalhoLista() {
  return (
    <div className="hidden grid-cols-[1.3fr_1.2fr_0.8fr_0.9fr_0.7fr_0.8fr] gap-3 border-b border-emerald-900/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-stone-500 md:grid">
      <span>Pessoa</span>
      <span>Obra</span>
      <span>Função</span>
      <span>Natureza</span>
      <span>Situação</span>
      <span>Primário · Período</span>
    </div>
  )
}

export function Paginacao({
  page,
  totalPages,
  totalItems,
  onPage,
}: {
  page: number
  totalPages: number
  totalItems: number
  onPage: (p: number) => void
}) {
  return (
    <div className="flex flex-col items-center justify-between gap-2 border-t border-emerald-900/10 px-4 py-3 text-sm text-stone-600 sm:flex-row">
      <span aria-live="polite">
        Página {page.toLocaleString('pt-BR')} de {totalPages.toLocaleString('pt-BR')} ·{' '}
        {totalItems.toLocaleString('pt-BR')} vínculos no filtro atual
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
