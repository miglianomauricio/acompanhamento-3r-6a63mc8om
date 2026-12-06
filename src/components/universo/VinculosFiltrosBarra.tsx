import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronsUpDown, Search, SlidersHorizontal, X } from 'lucide-react'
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
import { ROTULO_ORDENACAO } from '@/components/universo/VinculosListagem'
import type {
  FiltrosVinculos,
  OrdenacaoVinculos,
  OpcoesVinculos,
} from '@/services/universo-vinculos'

/** Situações oferecidas no filtro — mesmo vocabulário do hook universo_vinculos.js. */
const SITUACOES_FILTRO: { valor: string; rotulo: string }[] = [
  { valor: 'atual', rotulo: 'Atuais' },
  { valor: 'historico', rotulo: 'Históricos' },
  { valor: 'nao_determinado', rotulo: 'Não determinadas' },
]

/** Rótulos dos filtros ativos — reutilizados nos chips e na opção "limpar". */
export function rotulosFiltros(
  filtros: FiltrosVinculos,
  opcoes: OpcoesVinculos | null,
): { chave: keyof FiltrosVinculos; rotulo: string }[] {
  const chips: { chave: keyof FiltrosVinculos; rotulo: string }[] = []
  if (filtros.situacao) {
    const rotulo =
      SITUACOES_FILTRO.find((s) => s.valor === filtros.situacao)?.rotulo ?? filtros.situacao
    chips.push({ chave: 'situacao', rotulo: `Situação: ${rotulo}` })
  }
  if (filtros.obra) {
    if (filtros.obra === 'sem_obra') {
      chips.push({ chave: 'obra', rotulo: 'Sem obra' })
    } else {
      const nome = opcoes?.obras.find((o) => o.id === filtros.obra)?.name ?? 'Obra'
      chips.push({ chave: 'obra', rotulo: `Obra: ${nome}` })
    }
  }
  if (filtros.pessoa) {
    const nome = opcoes?.pessoas.find((p) => p.id === filtros.pessoa)?.name ?? 'Pessoa'
    chips.push({ chave: 'pessoa', rotulo: `Pessoa: ${nome}` })
  }
  if (filtros.primario) {
    chips.push({
      chave: 'primario',
      rotulo: filtros.primario === 'sim' ? 'Vínculos primários' : 'Vínculos não primários',
    })
  }
  return chips
}

interface VinculosFiltrosBarraProps {
  filtros: FiltrosVinculos
  opcoes: OpcoesVinculos | null
  ordenacao: OrdenacaoVinculos
  onFiltrosChange: (proximos: FiltrosVinculos) => void
  onOrdenacaoChange: (ordenacao: OrdenacaoVinculos) => void
}

/**
 * Faixa funcional única do Universo de Vínculos: busca imediatamente visível
 * (debounce) e ordenação na mesma linha; filtros combináveis em seção
 * recolhível (DropdownMenu, FECHADO por padrão), com os filtros ativos sempre
 * visíveis em chips removíveis e "limpar todos" — consulta server-side sobre
 * o universo integral. Mesmo padrão aprovado em Pessoas e Obras.
 */
export function VinculosFiltrosBarra({
  filtros,
  opcoes,
  ordenacao,
  onFiltrosChange,
  onOrdenacaoChange,
}: VinculosFiltrosBarraProps) {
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

  const aplicarFiltro = useCallback(
    (chave: keyof FiltrosVinculos, valor: string | undefined) => {
      const proximos: FiltrosVinculos = { ...filtros }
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
    (chave: keyof FiltrosVinculos) => {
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
      const proximos: FiltrosVinculos = {
        ...filtros,
        busca: valor.trim() || undefined,
      }
      onFiltrosChange(proximos)
    }, 350)
  }

  return (
    <div className="rounded-xl border border-emerald-900/10 bg-white shadow-sm">
      {/* Faixa funcional: busca + ordenação + filtros */}
      <div className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            id="vinculos-busca"
            type="search"
            value={buscaLocal}
            onChange={(e) => onBuscaInput(e.target.value)}
            placeholder="Buscar por pessoa, obra, função ou natureza…"
            aria-label="Buscar vínculos por pessoa, obra, função ou natureza"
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
                onValueChange={(v) => onOrdenacaoChange(v as OrdenacaoVinculos)}
              >
                {(Object.keys(ROTULO_ORDENACAO) as OrdenacaoVinculos[]).map((key) => (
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
              <DropdownMenuLabel className="text-xs">Situação</DropdownMenuLabel>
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

              <DropdownMenuLabel className="mt-1 text-xs">Obra</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={filtros.obra ?? 'todas'}
                onValueChange={(v) => aplicarFiltro('obra', v === 'todas' ? undefined : v)}
              >
                <DropdownMenuRadioItem value="todas">Todas as obras</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="sem_obra">Sem obra</DropdownMenuRadioItem>
                {opcoes?.obras.map((o) => (
                  <DropdownMenuRadioItem key={o.id} value={o.id}>
                    {o.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>

              <DropdownMenuLabel className="mt-1 text-xs">Pessoa</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={filtros.pessoa ?? 'todas'}
                onValueChange={(v) => aplicarFiltro('pessoa', v === 'todas' ? undefined : v)}
              >
                <DropdownMenuRadioItem value="todas">Todas as pessoas</DropdownMenuRadioItem>
                {opcoes?.pessoas.map((p) => (
                  <DropdownMenuRadioItem key={p.id} value={p.id}>
                    {p.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>

              <DropdownMenuLabel className="mt-1 text-xs">Vínculo primário</DropdownMenuLabel>
              <DropdownMenuRadioGroup
                value={filtros.primario ?? 'todos'}
                onValueChange={(v) => aplicarFiltro('primario', v === 'todos' ? undefined : v)}
              >
                <DropdownMenuRadioItem value="todos">Todos</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="sim">Somente primários</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="nao">Somente não primários</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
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
