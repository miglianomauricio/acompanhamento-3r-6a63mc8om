import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronsUpDown, LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { ROTULO_ORDENACAO, ROTULOS_SITUACAO_COMPLETOS } from '@/components/universo/PessoasListagem'
import type { FiltrosPessoas, OrdenacaoPessoas, OpcoesFiltro } from '@/services/universo-pessoas'

export type ViewPessoas = 'lista' | 'cartoes'

/** Situações oferecidas no filtro — mesmos valores do hook universo_pessoas.js. */
const SITUACOES_FILTRO: { valor: string; rotulo: string }[] = [
  ...Object.entries(ROTULOS_SITUACAO_COMPLETOS).map(([valor, rotulo]) => ({
    valor,
    rotulo: rotulo + 's',
  })),
  { valor: 'sem_situacao', rotulo: 'Sem situação' },
]

/** Rótulos dos filtros ativos — reutilizados nos chips e na opção "limpar". */
export function rotulosFiltros(
  filtros: FiltrosPessoas,
  opcoes: OpcoesFiltro | null,
): { chave: keyof FiltrosPessoas; rotulo: string }[] {
  const chips: { chave: keyof FiltrosPessoas; rotulo: string }[] = []
  if (filtros.perfil) {
    const nome = opcoes?.perfis.find((p) => p.id === filtros.perfil)?.name ?? 'Perfil'
    chips.push({ chave: 'perfil', rotulo: `Perfil: ${nome}` })
  }
  if (filtros.situacao) {
    const rotulo =
      SITUACOES_FILTRO.find((s) => s.valor === filtros.situacao)?.rotulo ?? filtros.situacao
    chips.push({ chave: 'situacao', rotulo: `Situação: ${rotulo}` })
  }
  if (filtros.conta) {
    chips.push({
      chave: 'conta',
      rotulo: filtros.conta === 'com' ? 'Com conta de acesso' : 'Sem conta de acesso',
    })
  }
  if (filtros.obra) {
    if (filtros.obra === 'sem_obra') {
      chips.push({ chave: 'obra', rotulo: 'Sem obra primária' })
    } else {
      const nome = opcoes?.obras.find((o) => o.id === filtros.obra)?.name ?? 'Obra'
      chips.push({ chave: 'obra', rotulo: `Obra: ${nome}` })
    }
  }
  return chips
}

const PAGINA_PADRAO = 1

interface PessoasFiltrosBarraProps {
  filtros: FiltrosPessoas
  opcoes: OpcoesFiltro | null
  view: ViewPessoas
  ordenacao: OrdenacaoPessoas
  onFiltrosChange: (proximos: FiltrosPessoas) => void
  onOrdenacaoChange: (ordenacao: OrdenacaoPessoas) => void
  onViewChange: (view: ViewPessoas) => void
}

/**
 * Faixa funcional única do Universo de Pessoas: busca imediatamente visível,
 * ordenação e alternância lista/cartões na mesma linha, e os filtros
 * combináveis em seção recolhível (FECHADA por padrão), com os filtros ativos
 * sempre visíveis em chips removíveis e "limpar todos" — preservando todos os
 * campos e critérios de consulta server-side sobre o universo integral.
 */
export function PessoasFiltrosBarra({
  filtros,
  opcoes,
  view,
  ordenacao,
  onFiltrosChange,
  onOrdenacaoChange,
  onViewChange,
}: PessoasFiltrosBarraProps) {
  const chips = useMemo(() => rotulosFiltros(filtros, opcoes), [filtros, opcoes])
  const temFiltrosAtivos = chips.length > 0

  // Busca com debounce local (350 ms), sincronizada quando os filtros mudam
  // por fora (ex.: chip removido, "limpar todos").
  const [buscaLocal, setBuscaLocal] = useState(filtros.busca ?? '')
  const timerRef = useRef<number | null>(null)
  useEffect(() => {
    setBuscaLocal(filtros.busca ?? '')
  }, [filtros.busca])
  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  // A paginação é gerida pela página (estado `pagina`): mudanças de filtro
  // apenas remontam o objeto de filtros — a página reinicia para a 1ª página.
  const aplicarFiltro = useCallback(
    (chave: keyof FiltrosPessoas, valor: string | undefined) => {
      const proximos: FiltrosPessoas = { ...filtros }
      if (valor) {
        proximos[chave] = valor as never
      } else {
        delete proximos[chave]
      }
      onFiltrosChange(proximos)
    },
    [filtros, onFiltrosChange],
  )

  const limparFiltro = useCallback(
    (chave: keyof FiltrosPessoas) => {
      const proximos = { ...filtros }
      delete proximos[chave]
      onFiltrosChange(proximos)
    },
    [filtros, onFiltrosChange],
  )

  const limparTodos = useCallback(() => {
    onFiltrosChange({})
  }, [onFiltrosChange])

  const onBuscaInput = (valor: string) => {
    setBuscaLocal(valor)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      const proximos: FiltrosPessoas = {
        ...filtros,
        busca: valor.trim() || undefined,
      }
      onFiltrosChange(proximos)
    }, 350)
  }

  return (
    <div className="rounded-xl border border-emerald-900/10 bg-white shadow-sm">
      {/* Faixa funcional: busca + ordenação + filtros + visualização */}
      <div className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            id="pessoas-busca"
            type="search"
            value={buscaLocal}
            onChange={(e) => onBuscaInput(e.target.value)}
            placeholder="Buscar por nome, e-mail ou obra…"
            aria-label="Buscar pessoas por nome, e-mail ou obra"
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Ordenação */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <ChevronsUpDown className="h-4 w-4 text-stone-500" />
                <span className="whitespace-nowrap text-xs font-medium">
                  {ROTULO_ORDENACAO[ordenacao]}
                </span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel className="text-xs">Ordenar por</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={ordenacao}
                onValueChange={(v) => onOrdenacaoChange(v as OrdenacaoPessoas)}
              >
                {(Object.keys(ROTULO_ORDENACAO) as OrdenacaoPessoas[]).map((key) => (
                  <DropdownMenuRadioItem key={key} value={key}>
                    {ROTULO_ORDENACAO[key]}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Filtros combináveis — recolhidos por padrão */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5">
                <SlidersHorizontal className="h-4 w-4 text-stone-500" />
                <span className="text-xs font-medium">Filtros</span>
                {temFiltrosAtivos && (
                  <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-none text-primary-foreground">
                    {chips.length}
                  </span>
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="text-xs">Situação cadastral</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={filtros.situacao ?? 'todas'}
                onValueChange={(v) => aplicarFiltro('situacao', v === 'todas' ? undefined : v)}
              >
                <DropdownMenuRadioItem value="todas">Todas</DropdownMenuRadioItem>
                {SITUACOES_FILTRO.map((s) => (
                  <DropdownMenuRadioItem key={s.valor} value={s.valor}>
                    {s.rotulo}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>

              <DropdownMenuLabel className="mt-1 text-xs">Conta de acesso</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={filtros.conta ?? 'todas'}
                onValueChange={(v) => aplicarFiltro('conta', v === 'todas' ? undefined : v)}
              >
                <DropdownMenuRadioItem value="todas">Todas</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="com">Com conta</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="sem">Sem conta</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>

              <DropdownMenuLabel className="mt-1 text-xs">Perfil Metanoia</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={filtros.perfil ?? 'todos'}
                onValueChange={(v) => aplicarFiltro('perfil', v === 'todos' ? undefined : v)}
              >
                <DropdownMenuRadioItem value="todos">Todos os perfis</DropdownMenuRadioItem>
                {opcoes?.perfis.map((p) => (
                  <DropdownMenuRadioItem key={p.id} value={p.id}>
                    {p.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>

              <DropdownMenuLabel className="mt-1 text-xs">Obra</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={filtros.obra ?? 'todas'}
                onValueChange={(v) => aplicarFiltro('obra', v === 'todas' ? undefined : v)}
              >
                <DropdownMenuRadioItem value="todas">Todas as obras</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="sem_obra">Sem obra primária</DropdownMenuRadioItem>
                {opcoes?.obras.map((o) => (
                  <DropdownMenuRadioItem key={o.id} value={o.id}>
                    {o.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Alternância lista/cartões — mesma faixa funcional */}
          <div
            role="group"
            aria-label="Alternar entre lista e cartões"
            className="flex overflow-hidden rounded-md border border-emerald-900/15"
          >
            <button
              type="button"
              onClick={() => onViewChange('lista')}
              aria-pressed={view === 'lista'}
              aria-label="Ver como lista"
              className={cn(
                'flex items-center gap-1 px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                view === 'lista'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-white text-stone-600 hover:bg-stone-100',
              )}
            >
              <List className="h-4 w-4" />
              Lista
            </button>
            <button
              type="button"
              onClick={() => onViewChange('cartoes')}
              aria-pressed={view === 'cartoes'}
              aria-label="Ver como cartões"
              className={cn(
                'flex items-center gap-1 px-2 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                view === 'cartoes'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-white text-stone-600 hover:bg-stone-100',
              )}
            >
              <LayoutGrid className="h-4 w-4" />
              Cartões
            </button>
          </div>
        </div>
      </div>

      {/* Chips de filtros ativos — visíveis mesmo com os filtros recolhidos */}
      {temFiltrosAtivos && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-emerald-900/10 px-3 py-2">
          {chips.map((chip) => (
            <button
              key={chip.chave}
              type="button"
              onClick={() => limparFiltro(chip.chave)}
              aria-label={`Remover filtro ${chip.rotulo}`}
              className="group inline-flex items-center gap-1 rounded-full border border-emerald-900/15 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {chip.rotulo}
              <X
                className="h-3 w-3 text-emerald-700 group-hover:text-emerald-900"
                aria-hidden="true"
              />
            </button>
          ))}
          <button
            type="button"
            onClick={limparTodos}
            className="ml-1 rounded px-1.5 py-1 text-xs font-semibold text-stone-500 underline-offset-2 hover:text-stone-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            limpar todos
          </button>
        </div>
      )}
    </div>
  )
}
