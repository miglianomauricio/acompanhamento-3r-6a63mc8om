import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Filter, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import type {
  FiltrosMemoria,
  ModoMemoria,
  OpcoesMemoria,
  OrdenacaoMemoria,
} from '@/services/memoria'
import { NATUREZAS_MEMORIA, TERRITORIOS_MEMORIA } from '@/services/memoria'
import { cn } from '@/lib/utils'

interface MemoriaFiltrosBarraProps {
  filtros: FiltrosMemoria
  opcoes: OpcoesMemoria | null
  modo: ModoMemoria
  ordenacao: OrdenacaoMemoria
  onFiltrosChange: (filtros: FiltrosMemoria) => void
  onModoChange: (modo: ModoMemoria) => void
  onOrdenacaoChange: (ordenacao: OrdenacaoMemoria) => void
}

/**
 * Barra de busca, filtros recolhíveis e alternância de modo da Memória —
 * mesmo padrão compacto fechado por padrão com chips de filtros ativos das
 * demais páginas (Vínculos, Pessoas, Obras). Ordenação sempre pela DATA REAL
 * do acontecimento (event_date).
 */
export function MemoriaFiltrosBarra({
  filtros,
  opcoes,
  modo,
  ordenacao,
  onFiltrosChange,
  onModoChange,
  onOrdenacaoChange,
}: MemoriaFiltrosBarraProps) {
  const [aberto, setAberto] = useState(false)
  const [buscaLocal, setBuscaLocal] = useState(filtros.busca ?? '')
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Sincroniza o campo local quando os filtros voltam do histórico (retorno
  // da Mesa com filtros preservados).
  useEffect(() => {
    setBuscaLocal(filtros.busca ?? '')
  }, [filtros.busca])

  const aplicar = (parciais: Partial<FiltrosMemoria>) => {
    onFiltrosChange({ ...filtros, ...parciais })
  }

  const onBuscaChange = (valor: string) => {
    setBuscaLocal(valor)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => {
      onFiltrosChange({ ...filtros, busca: valor || undefined })
    }, 400)
  }

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  const chips: { rotulo: string; limpar: () => void }[] = []
  if (filtros.territorio) {
    chips.push({
      rotulo: `Território: ${filtros.territorio}`,
      limpar: () => aplicar({ territorio: undefined }),
    })
  }
  if (filtros.natureza) {
    chips.push({
      rotulo: `Natureza: ${filtros.natureza}`,
      limpar: () => aplicar({ natureza: undefined }),
    })
  }
  if (filtros.de || filtros.ate) {
    chips.push({
      rotulo: `Período: ${filtros.de || 'início'} → ${filtros.ate || 'hoje'}`,
      limpar: () => aplicar({ de: undefined, ate: undefined }),
    })
  }
  const pessoaOpcao = opcoes?.pessoas.find((p) => p.id === filtros.pessoa)
  if (pessoaOpcao) {
    chips.push({
      rotulo: `Pessoa: ${pessoaOpcao.name}`,
      limpar: () => aplicar({ pessoa: undefined }),
    })
  }
  const obraOpcao = opcoes?.obras.find((o) => o.id === filtros.obra)
  if (obraOpcao) {
    chips.push({
      rotulo: `Obra: ${obraOpcao.name}`,
      limpar: () => aplicar({ obra: undefined }),
    })
  }
  const temChips = chips.length > 0

  return (
    <div className="rounded-xl border border-emerald-900/10 bg-white shadow-sm">
      {/* Linha principal: busca + alternância de modo + filtros + ordenação */}
      <div className="flex flex-col gap-2 px-3 py-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input
            type="search"
            value={buscaLocal}
            onChange={(e) => onBuscaChange(e.target.value)}
            placeholder="Buscar por título ou descrição…"
            aria-label="Buscar eventos da Memória por título ou descrição"
            className="h-9 border-stone-200 pl-9"
          />
        </div>
        {/* Alternância: dois modos da mesma linha do tempo */}
        <div
          className="flex shrink-0 rounded-lg border border-emerald-900/10 bg-stone-50 p-0.5"
          role="group"
          aria-label="Modo de visualização da linha do tempo"
        >
          <button
            type="button"
            onClick={() => onModoChange('historia')}
            aria-pressed={modo === 'historia'}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              modo === 'historia'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-stone-600 hover:text-primary',
            )}
          >
            História completa
          </button>
          <button
            type="button"
            onClick={() => onModoChange('marcos')}
            aria-pressed={modo === 'marcos'}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              modo === 'marcos'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-stone-600 hover:text-primary',
            )}
          >
            Principais marcos
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="h-9 border-stone-200"
            onClick={() => setAberto((v) => !v)}
            aria-expanded={aberto}
            aria-controls="memoria-filtros-painel"
          >
            <Filter className="h-4 w-4" />
            Filtros
            <ChevronDown className={cn('h-4 w-4 transition-transform', aberto && 'rotate-180')} />
          </Button>
          <Select value={ordenacao} onValueChange={(v) => onOrdenacaoChange(v as OrdenacaoMemoria)}>
            <SelectTrigger className="h-9 w-[10.5rem] shrink-0 border-stone-200 text-xs">
              <span className="sr-only">Ordenação pela data real do acontecimento</span>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="recentes">Data real (recentes)</SelectItem>
              <SelectItem value="antigos">Data real (antigos)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Painel recolhível de filtros — fechado por padrão */}
      {aberto && (
        <div
          id="memoria-filtros-painel"
          className="grid grid-cols-1 gap-3 border-t border-emerald-900/10 px-3 py-3 md:grid-cols-3 lg:grid-cols-5"
        >
          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="memoria-filtro-territorio"
              className="text-xs font-medium text-stone-600"
            >
              Território
            </Label>
            <Select
              value={filtros.territorio ?? 'todos'}
              onValueChange={(v) => aplicar({ territorio: v === 'todos' ? undefined : v })}
            >
              <SelectTrigger
                id="memoria-filtro-territorio"
                className="h-9 border-stone-200 text-xs"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {TERRITORIOS_MEMORIA.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="memoria-filtro-natureza" className="text-xs font-medium text-stone-600">
              Natureza
            </Label>
            <Select
              value={filtros.natureza ?? 'todas'}
              onValueChange={(v) => aplicar({ natureza: v === 'todas' ? undefined : v })}
            >
              <SelectTrigger id="memoria-filtro-natureza" className="h-9 border-stone-200 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas</SelectItem>
                {NATUREZAS_MEMORIA.map((n) => (
                  <SelectItem key={n} value={n}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label
              htmlFor="memoria-filtro-periodo-de"
              className="text-xs font-medium text-stone-600"
            >
              Período (data real)
            </Label>
            <div className="flex items-center gap-1.5">
              <Input
                id="memoria-filtro-periodo-de"
                type="date"
                value={filtros.de ?? ''}
                onChange={(e) => aplicar({ de: e.target.value || undefined })}
                className="h-9 border-stone-200 text-xs"
                aria-label="Data real inicial do período"
              />
              <span className="text-xs text-stone-400" aria-hidden="true">
                →
              </span>
              <Input
                type="date"
                value={filtros.ate ?? ''}
                onChange={(e) => aplicar({ ate: e.target.value || undefined })}
                className="h-9 border-stone-200 text-xs"
                aria-label="Data real final do período"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="memoria-filtro-pessoa" className="text-xs font-medium text-stone-600">
              Pessoa
            </Label>
            <Select
              value={filtros.pessoa ?? 'todas'}
              onValueChange={(v) => aplicar({ pessoa: v === 'todas' ? undefined : v })}
              disabled={!opcoes || opcoes.pessoas.length === 0}
            >
              <SelectTrigger id="memoria-filtro-pessoa" className="h-9 border-stone-200 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas</SelectItem>
                {opcoes?.pessoas.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="memoria-filtro-obra" className="text-xs font-medium text-stone-600">
              Obra
            </Label>
            <Select
              value={filtros.obra ?? 'todas'}
              onValueChange={(v) => aplicar({ obra: v === 'todas' ? undefined : v })}
              disabled={!opcoes || opcoes.obras.length === 0}
            >
              <SelectTrigger id="memoria-filtro-obra" className="h-9 border-stone-200 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas</SelectItem>
                {opcoes?.obras.map((o) => (
                  <SelectItem key={o.id} value={o.id}>
                    {o.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Chips de filtros ativos — mesmo padrão das demais listagens */}
      {temChips && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-emerald-900/10 px-3 py-2">
          {chips.map((chip) => (
            <button
              key={chip.rotulo}
              type="button"
              onClick={chip.limpar}
              className="group inline-flex max-w-full items-center gap-1 rounded-full border border-emerald-900/15 bg-stone-50 py-0.5 pl-2.5 pr-1.5 text-[11px] font-medium text-stone-700 transition-colors hover:bg-stone-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="truncate">{chip.rotulo}</span>
              <X
                className="h-3 w-3 shrink-0 text-stone-400 group-hover:text-stone-700"
                aria-hidden="true"
              />
              <span className="sr-only">Remover filtro {chip.rotulo}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              onFiltrosChange({
                busca: filtros.busca,
                territorio: undefined,
                natureza: undefined,
                de: undefined,
                ate: undefined,
                pessoa: undefined,
                obra: undefined,
              })
            }
            className="text-[11px] font-medium text-accent underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Limpar filtros
          </button>
        </div>
      )}
    </div>
  )
}
