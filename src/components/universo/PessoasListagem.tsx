import {
  Users,
  UserRound,
  UserRoundX,
  Building2,
  Tags,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type {
  IndicadoresPessoas,
  PessoaUniverso,
  OrdenacaoPessoas,
} from '@/services/universo-pessoas'
import { cn } from '@/lib/utils'

export const ROTULO_SITUACAO: Record<string, string> = {
  ativo: 'Ativo',
  pausado: 'Pausado',
  concluido: 'Concluído',
}

export const ROTULO_REGISTRO: Record<string, string> = {
  registrado: 'Registrado',
  em_validacao: 'Em validação',
  arquivado: 'Arquivado',
}

export const ROTULOS_SITUACAO_COMPLETOS: Record<string, string> = {
  ...ROTULO_SITUACAO,
  ...ROTULO_REGISTRO,
}

export const ROTULO_ORDENACAO: Record<OrdenacaoPessoas, string> = {
  nome_asc: 'Nome (A–Z)',
  nome_desc: 'Nome (Z–A)',
  recentes: 'Mais recentes',
  antigos: 'Mais antigos',
}

export const ORDENACOES: OrdenacaoPessoas[] = ['nome_asc', 'nome_desc', 'recentes', 'antigos']

/** Campo cadastral não preenchido — representação explícita, nunca valor inventado. */
export function Vazio({ texto = '—' }: { texto?: string }) {
  return <span className="text-stone-400">{texto}</span>
}

export function BadgeConta({ temConta }: { temConta: boolean }) {
  return temConta ? (
    <Badge variant="outline" className="border-emerald-700/30 bg-emerald-50 text-emerald-900">
      Com conta
    </Badge>
  ) : (
    <Badge variant="outline" className="border-stone-300 bg-stone-50 text-stone-500">
      Sem conta
    </Badge>
  )
}

export function BadgeSituacao({ pessoa }: { pessoa: PessoaUniverso }) {
  if (pessoa.registry_status) {
    return (
      <Badge variant="outline" className="border-stone-300 bg-white text-stone-700">
        {ROTULO_REGISTRO[pessoa.registry_status] ?? pessoa.registry_status}
      </Badge>
    )
  }
  if (pessoa.status) {
    return (
      <Badge variant="outline" className="border-stone-300 bg-white text-stone-700">
        {ROTULO_SITUACAO[pessoa.status] ?? pessoa.status}
      </Badge>
    )
  }
  return <Vazio />
}

export function Indicadores({ dados }: { dados: IndicadoresPessoas | null }) {
  const cards: {
    rotulo: string
    valor: number | null
    icone: React.ComponentType<{ className?: string }>
  }[] = [
    { rotulo: 'Total de pessoas', valor: dados ? dados.total : null, icone: Users },
    { rotulo: 'Com conta de acesso', valor: dados ? dados.com_conta : null, icone: UserRound },
    { rotulo: 'Sem conta de acesso', valor: dados ? dados.sem_conta : null, icone: UserRoundX },
    { rotulo: 'Com obra primária', valor: dados ? dados.com_obra : null, icone: Building2 },
    { rotulo: 'Com perfil Metanoia', valor: dados ? dados.com_perfil : null, icone: Tags },
  ]

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {cards.map(({ rotulo, valor, icone: Icone }) =>
        valor === null ? (
          <div
            key={rotulo}
            className="flex min-h-[76px] flex-col justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-4 py-3"
          >
            <span className="text-sm font-medium text-stone-600">{rotulo}</span>
            <span className="mt-0.5 text-xs text-stone-500">
              Aguardando consulta autorizada — valor não disponível
            </span>
          </div>
        ) : (
          <div
            key={rotulo}
            className="flex items-center gap-3 rounded-xl border border-emerald-900/10 bg-white px-4 py-3 shadow-sm"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Icone className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="font-serif text-2xl font-semibold leading-none text-emerald-950">
                {valor.toLocaleString('pt-BR')}
              </p>
              <p className="mt-1 truncate text-xs font-medium text-stone-600">{rotulo}</p>
            </div>
          </div>
        ),
      )}
    </div>
  )
}

export function PessoaCard({
  pessoa,
  selecionada,
  onSelecionar,
}: {
  pessoa: PessoaUniverso
  selecionada: boolean
  onSelecionar: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelecionar}
      aria-pressed={selecionada}
      className={cn(
        'flex h-full flex-col gap-2 rounded-xl border bg-white p-4 text-left shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        selecionada
          ? 'border-primary ring-1 ring-primary'
          : 'border-emerald-900/10 hover:bg-stone-50',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-serif text-lg font-semibold text-emerald-950">{pessoa.name}</span>
        <BadgeConta temConta={pessoa.tem_conta} />
      </div>
      <div className="mt-auto space-y-1.5 text-sm">
        <p className="truncate text-stone-700">
          <span className="text-stone-500">Obra: </span>
          {pessoa.obra_nome ? pessoa.obra_nome : <Vazio texto="Sem obra" />}
        </p>
        <p className="truncate text-stone-700">
          <span className="text-stone-500">Perfil: </span>
          {pessoa.perfil_nome ? pessoa.perfil_nome : <Vazio />}
        </p>
        <p className="text-stone-700">
          <span className="text-stone-500">Situação: </span>
          <BadgeSituacao pessoa={pessoa} />
        </p>
        <p className="truncate text-stone-700">
          <span className="text-stone-500">Cuidador: </span>
          {pessoa.cuidador_nome ? pessoa.cuidador_nome : <Vazio />}
        </p>
      </div>
    </button>
  )
}

export function PessoaLinha({
  pessoa,
  selecionada,
  onSelecionar,
}: {
  pessoa: PessoaUniverso
  selecionada: boolean
  onSelecionar: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelecionar}
      aria-pressed={selecionada}
      className={cn(
        'grid w-full grid-cols-2 items-center gap-3 px-4 py-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring md:grid-cols-[1.4fr_1fr_0.9fr_0.9fr_0.9fr_0.8fr]',
        selecionada ? 'bg-primary/10 ring-1 ring-inset ring-primary' : 'hover:bg-stone-100/70',
      )}
    >
      <span className="col-span-2 truncate font-medium text-emerald-950 md:col-span-1">
        {pessoa.name}
      </span>
      <span className="truncate text-stone-700">
        {pessoa.obra_nome ? pessoa.obra_nome : <Vazio texto="Sem obra" />}
      </span>
      <span className="truncate text-stone-700">
        {pessoa.perfil_nome ? pessoa.perfil_nome : <Vazio />}
      </span>
      <span>
        <BadgeSituacao pessoa={pessoa} />
      </span>
      <span className="truncate text-stone-700">
        {pessoa.cuidador_nome ? pessoa.cuidador_nome : <Vazio />}
      </span>
      <span>
        <BadgeConta temConta={pessoa.tem_conta} />
      </span>
    </button>
  )
}

export function CabecalhoLista() {
  return (
    <div className="hidden grid-cols-[1.4fr_1fr_0.9fr_0.9fr_0.9fr_0.8fr] gap-3 border-b border-emerald-900/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-stone-500 md:grid">
      <span>Nome</span>
      <span>Obra primária</span>
      <span>Perfil Metanoia</span>
      <span>Situação</span>
      <span>Cuidador</span>
      <span>Conta</span>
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
        {totalItems.toLocaleString('pt-BR')} pessoas no filtro atual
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
