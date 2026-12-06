import {
  Building2,
  ChevronLeft,
  ChevronRight,
  History,
  Layers,
  UserRound,
  UserRoundX,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type {
  IndicadoresObras,
  ObraUniverso,
  OrdenacaoObras,
  SituacaoObra,
} from '@/services/universo-obras'
import { cn } from '@/lib/utils'

export const ROTULO_ORDENACAO: Record<OrdenacaoObras, string> = {
  nome_asc: 'Nome (A–Z)',
  nome_desc: 'Nome (Z–A)',
  pessoas_desc: 'Mais pessoas vinculadas',
  recentes: 'Mais recentes',
  antigos: 'Mais antigos',
}

export const CLASSE_SITUACAO: Record<SituacaoObra, string> = {
  ativa: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  historica: 'border-amber-200 bg-amber-50 text-amber-800',
  sem_vinculos: 'border-stone-200 bg-stone-50 text-stone-600',
}

/** Campo cadastral não preenchido — representação explícita, nunca valor inventado. */
function Vazio({ texto = '—' }: { texto?: string }) {
  return <span className="text-stone-400">{texto}</span>
}

export function Indicadores({ dados }: { dados: IndicadoresObras | null }) {
  const cards: {
    rotulo: string
    valor: number | null
    icone: React.ComponentType<{ className?: string }>
  }[] = [
    { rotulo: 'Total de obras', valor: dados ? dados.total : null, icone: Building2 },
    { rotulo: 'Ativas', valor: dados ? dados.ativas : null, icone: Layers },
    { rotulo: 'Somente histórico', valor: dados ? dados.historicas : null, icone: History },
    { rotulo: 'Sem vínculos', valor: dados ? dados.sem_vinculos : null, icone: UserRoundX },
    { rotulo: 'Sem cuidador', valor: dados ? dados.sem_cuidador : null, icone: UserRound },
  ]

  // Faixa horizontal compacta: um único cartão contínuo com os 5 indicadores
  // lado a lado (rolagem horizontal no mobile), liberando espaço vertical para
  // a listagem.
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

export function ObraCard({ obra, onAbrir }: { obra: ObraUniverso; onAbrir: () => void }) {
  return (
    <button
      type="button"
      onClick={onAbrir}
      title={`Abrir a Mesa da obra ${obra.name}`}
      aria-label={`Abrir a Mesa da obra ${obra.name}`}
      className="flex h-full w-full flex-col gap-2 rounded-xl border border-emerald-900/10 bg-white p-4 text-left shadow-sm transition-colors hover:bg-stone-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-serif text-lg font-semibold text-emerald-950">{obra.name}</span>
        <Badge variant="outline" className={cn(CLASSE_SITUACAO[obra.situacao])}>
          {obra.situacao_rotulo}
        </Badge>
      </div>
      <div className="mt-auto space-y-1.5 text-sm">
        <p className="truncate text-stone-700">
          <span className="text-stone-500">Cuidador: </span>
          {obra.cuidador_nome ? obra.cuidador_nome : <Vazio />}
        </p>
        <p className="text-stone-700">
          <span className="text-stone-500">Pessoas vinculadas: </span>
          {obra.pessoas_vinculadas.toLocaleString('pt-BR')}
        </p>
      </div>
    </button>
  )
}

export function ObraLinha({ obra, onAbrir }: { obra: ObraUniverso; onAbrir: () => void }) {
  return (
    <button
      type="button"
      onClick={onAbrir}
      title={`Abrir a Mesa da obra ${obra.name}`}
      aria-label={`Abrir a Mesa da obra ${obra.name}`}
      className="grid w-full grid-cols-2 items-center gap-3 px-4 py-3 text-left text-sm transition-colors hover:bg-stone-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:grid-cols-[1.5fr_1.1fr_1fr_auto]"
    >
      <span className="col-span-2 truncate font-medium text-emerald-950 md:col-span-1">
        {obra.name}
      </span>
      <span className="truncate text-stone-700">
        {obra.cuidador_nome ? obra.cuidador_nome : <Vazio />}
      </span>
      <span className="text-stone-700">
        {obra.pessoas_vinculadas.toLocaleString('pt-BR')}{' '}
        {obra.pessoas_vinculadas === 1 ? 'pessoa' : 'pessoas'}
      </span>
      <Badge variant="outline" className={cn(CLASSE_SITUACAO[obra.situacao])}>
        {obra.situacao_rotulo}
      </Badge>
    </button>
  )
}

export function CabecalhoLista() {
  return (
    <div className="hidden grid-cols-[1.5fr_1.1fr_1fr_auto] gap-3 border-b border-emerald-900/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-stone-500 md:grid">
      <span>Obra</span>
      <span>Cuidador</span>
      <span>Pessoas vinculadas</span>
      <span>Situação</span>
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
        {totalItems.toLocaleString('pt-BR')} obras no filtro atual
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
