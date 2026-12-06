import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ChevronDown,
  List,
  LayoutGrid,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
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
import { getListagemObras, getOpcoesObras } from '@/services/universo-obras'
import type {
  FiltrosObras,
  OpcoesObras,
  OrdenacaoObras,
  RespostaObras,
} from '@/services/universo-obras'
import {
  Indicadores,
  ObraCard,
  ObraLinha,
  CabecalhoLista,
  Paginacao,
  ROTULO_ORDENACAO,
} from '@/components/universo/ObrasListagem'
import { cn } from '@/lib/utils'

const PER_PAGE = 20

const ORDENACOES: OrdenacaoObras[] = [
  'nome_asc',
  'nome_desc',
  'pessoas_desc',
  'recentes',
  'antigos',
]

interface EstadoObras {
  busca: string
  situacao: string
  cuidador: string
  pessoas: string
  sort: OrdenacaoObras
  page: number
  view: 'lista' | 'cartoes'
}

const ESTADO_INICIAL: EstadoObras = {
  busca: '',
  situacao: '',
  cuidador: '',
  pessoas: '',
  sort: 'nome_asc',
  page: 1,
  view: 'lista',
}

/** Persistência em sessionStorage — filtros preservados ao voltar das listagens. */
function chaveEstado() {
  return 'universo-obras:listagem'
}

function salvarEstado(e: EstadoObras) {
  try {
    sessionStorage.setItem(chaveEstado(), JSON.stringify(e))
  } catch {
    /* storage indisponível — estado apenas em memória */
  }
}

function lerEstado(): EstadoObras {
  try {
    const raw = sessionStorage.getItem(chaveEstado())
    if (!raw) return ESTADO_INICIAL
    const parsed = JSON.parse(raw) as Partial<EstadoObras>
    return { ...ESTADO_INICIAL, ...parsed }
  } catch {
    return ESTADO_INICIAL
  }
}

function rotulosFiltrosAtivos(
  e: EstadoObras,
  rotulosSituacao: Record<string, string>,
): { chave: keyof EstadoObras; rotulo: string }[] {
  const chips: { chave: keyof EstadoObras; rotulo: string }[] = []
  if (e.busca) chips.push({ chave: 'busca', rotulo: `Busca: ${e.busca}` })
  if (e.situacao) {
    chips.push({
      chave: 'situacao',
      rotulo: `Situação: ${rotulosSituacao[e.situacao] || e.situacao}`,
    })
  }
  if (e.cuidador) {
    chips.push({
      chave: 'cuidador',
      rotulo: e.cuidador === 'com' ? 'Com cuidador' : 'Sem cuidador',
    })
  }
  if (e.pessoas) {
    chips.push({
      chave: 'pessoas',
      rotulo: e.pessoas === 'com' ? 'Com pessoas vinculadas' : 'Sem pessoas vinculadas',
    })
  }
  return chips
}

export default function UniversoObras() {
  const location = useLocation()
  const navigate = useNavigate()
  const [estado, setEstado] = useState<EstadoObras>(() => lerEstado())
  const [dados, setDados] = useState<RespostaObras | null>(null)
  const [opcoes, setOpcoes] = useState<OpcoesObras>({ situacoes: [] })
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)
  const [filtrosAbertos, setFiltrosAbertos] = useState(false)
  const primeiraRenderizacao = useRef(true)

  // Volta à posição/filtros anteriores ao navegar de volta (popstate).
  useEffect(() => {
    if (primeiraRenderizacao.current) {
      primeiraRenderizacao.current = false
      return
    }
    setEstado(lerEstado())
  }, [location.key])

  // Carregamento: busca com debounce; demais mudanças carregam imediatamente.
  useEffect(() => {
    const t = window.setTimeout(() => {
      carregar(estado)
    }, 300)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado.busca, estado.situacao, estado.cuidador, estado.pessoas, estado.sort, estado.page])

  useEffect(() => {
    getOpcoesObras()
      .then(setOpcoes)
      .catch(() => setOpcoes({ situacoes: [] }))
  }, [])

  const rotulosSituacao = useMemo(
    () => Object.fromEntries(opcoes.situacoes.map((s) => [s.valor, s.rotulo])),
    [opcoes],
  )
  const chips = useMemo(
    () => rotulosFiltrosAtivos(estado, rotulosSituacao),
    [estado, rotulosSituacao],
  )

  async function carregar(e: EstadoObras) {
    setCarregando(true)
    setErro(null)
    try {
      const params: FiltrosObras = {
        busca: e.busca || undefined,
        situacao: e.situacao || undefined,
        cuidador: e.cuidador || undefined,
        pessoas: e.pessoas || undefined,
        sort: e.sort,
        page: e.page,
        perPage: PER_PAGE,
      }
      const r = await getListagemObras(params)
      setDados(r)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Não foi possível carregar as obras.'
      setErro(msg)
      setDados(null)
    } finally {
      setCarregando(false)
    }
  }

  function atualizar(patch: Partial<EstadoObras>) {
    setEstado((prev) => {
      const next = { ...prev, ...patch, page: patch.page ?? 1 }
      salvarEstado(next)
      return next
    })
  }

  function limparTodos() {
    atualizar({ busca: '', situacao: '', cuidador: '', pessoas: '', page: 1 })
  }

  const temFiltros = chips.length > 0

  return (
    <div
      className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 md:px-6"
      data-testid="universo-obras"
    >
      {/* Cabeçalho compacto — identidade Metanoia */}
      <header className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-primary/70">
          Patrimônio
        </p>
        <h1 className="font-serif text-2xl font-semibold text-emerald-950 md:text-3xl">
          Universo de Obras
        </h1>
        <p className="max-w-2xl text-sm text-stone-600">
          Panorama cadastral das obras acompanhadas pelo Metanoia. O clique na obra abre a Mesa da
          Obra dela.
        </p>
      </header>

      {/* Indicadores reais, em faixa horizontal compacta */}
      <Indicadores dados={dados ? dados.indicadores : null} />

      {/* Faixa funcional: busca + filtros + ordenação + alternância lista/cartões */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[14rem] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <Input
              value={estado.busca}
              onChange={(ev) => atualizar({ busca: ev.target.value })}
              placeholder="Buscar por obra, razão social, contato ou cuidador…"
              aria-label="Buscar obras"
              className="pl-9"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFiltrosAbertos((v) => !v)}
            aria-expanded={filtrosAbertos}
            aria-controls="filtros-obras"
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filtros
            {temFiltros ? (
              <span className="ml-1 rounded-full bg-primary px-1.5 text-[11px] font-semibold text-white">
                {chips.length}
              </span>
            ) : null}
            <ChevronDown
              className={cn('h-4 w-4 transition-transform', filtrosAbertos && 'rotate-180')}
            />
          </Button>

          <div className="flex items-center gap-1.5">
            <Label htmlFor="ordenacao-obras" className="sr-only">
              Ordenação
            </Label>
            <Select
              value={estado.sort}
              onValueChange={(v) => atualizar({ sort: v as OrdenacaoObras })}
            >
              <SelectTrigger id="ordenacao-obras" className="w-[13.5rem]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ORDENACOES.map((o) => (
                  <SelectItem key={o} value={o}>
                    {ROTULO_ORDENACAO[o]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Alternância lista/cartões */}
          <div
            role="group"
            aria-label="Alternar entre lista e cartões"
            className="flex overflow-hidden rounded-md border border-emerald-900/15"
          >
            <button
              type="button"
              onClick={() => atualizar({ view: 'lista' })}
              aria-pressed={estado.view === 'lista'}
              aria-label="Ver em lista"
              className={cn(
                'flex h-9 w-9 items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                estado.view === 'lista'
                  ? 'bg-primary text-white'
                  : 'bg-white text-stone-600 hover:bg-stone-50',
              )}
            >
              <List className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => atualizar({ view: 'cartoes' })}
              aria-pressed={estado.view === 'cartoes'}
              aria-label="Ver em cartões"
              className={cn(
                'flex h-9 w-9 items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                estado.view === 'cartoes'
                  ? 'bg-primary text-white'
                  : 'bg-white text-stone-600 hover:bg-stone-50',
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Filtros combináveis — seção recolhível fechada por padrão */}
        {filtrosAbertos && (
          <div
            id="filtros-obras"
            className="rounded-lg border border-emerald-900/10 bg-white p-3 shadow-sm"
          >
            <div className="grid gap-3 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="filtro-situacao">Situação</Label>
                <Select
                  value={estado.situacao || 'todos'}
                  onValueChange={(v) => atualizar({ situacao: v === 'todos' ? '' : v })}
                >
                  <SelectTrigger id="filtro-situacao">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todas</SelectItem>
                    {opcoes.situacoes.map((s) => (
                      <SelectItem key={s.valor} value={s.valor}>
                        {s.rotulo}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="filtro-cuidador">Cuidador</Label>
                <Select
                  value={estado.cuidador || 'todos'}
                  onValueChange={(v) => atualizar({ cuidador: v === 'todos' ? '' : v })}
                >
                  <SelectTrigger id="filtro-cuidador">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="com">Com cuidador</SelectItem>
                    <SelectItem value="sem">Sem cuidador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="filtro-pessoas">Pessoas vinculadas</Label>
                <Select
                  value={estado.pessoas || 'todos'}
                  onValueChange={(v) => atualizar({ pessoas: v === 'todos' ? '' : v })}
                >
                  <SelectTrigger id="filtro-pessoas">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="com">Com pessoas vinculadas</SelectItem>
                    <SelectItem value="sem">Sem pessoas vinculadas</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="mt-3 flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={limparTodos}
                disabled={!temFiltros}
              >
                <X className="h-4 w-4" />
                Limpar todos
              </Button>
            </div>
          </div>
        )}

        {/* Chips de filtros ativos — remoção individual + limpar todos */}
        {temFiltros && (
          <div className="flex flex-wrap items-center gap-1.5">
            {chips.map((c) => (
              <button
                key={c.chave}
                type="button"
                onClick={() => atualizar({ [c.chave]: '' } as Partial<EstadoObras>)}
                className="inline-flex items-center gap-1 rounded-full border border-emerald-900/15 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-900 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Remover filtro ${c.rotulo}`}
              >
                {c.rotulo}
                <X className="h-3 w-3" />
              </button>
            ))}
            <button
              type="button"
              onClick={limparTodos}
              className="text-xs font-medium text-stone-500 underline underline-offset-2 hover:text-stone-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              limpar todos
            </button>
          </div>
        )}
      </div>

      {/* Estados de carregamento e erro */}
      {carregando && (
        <div className="rounded-xl border border-emerald-900/10 bg-white p-8 text-center text-sm text-stone-500 shadow-sm">
          Carregando obras…
        </div>
      )}
      {erro && !carregando && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{erro}</span>
        </div>
      )}

      {/* Listagem */}
      {!carregando && !erro && dados && (
        <div className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white shadow-sm">
          {dados.items.length === 0 ? (
            <div className="p-8 text-center text-sm text-stone-500">
              Nenhuma obra encontrada com os filtros atuais.
            </div>
          ) : estado.view === 'lista' ? (
            <>
              <CabecalhoLista />
              <div className="divide-y divide-emerald-900/10">
                {dados.items.map((obra) => (
                  <ObraLinha
                    key={obra.id}
                    obra={obra}
                    onAbrir={() => navigate(`/universo-de-obras/${obra.id}`)}
                  />
                ))}
              </div>
            </>
          ) : (
            <div className="grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-3">
              {dados.items.map((obra) => (
                <ObraCard
                  key={obra.id}
                  obra={obra}
                  onAbrir={() => navigate(`/universo-de-obras/${obra.id}`)}
                />
              ))}
            </div>
          )}
          <Paginacao
            page={dados.page}
            totalPages={dados.totalPages}
            totalItems={dados.totalItems}
            onPage={(p) => atualizar({ page: p })}
          />
        </div>
      )}
    </div>
  )
}
