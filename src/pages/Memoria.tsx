import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Landmark } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import {
  getListagemMemoria,
  getOpcoesMemoria,
  type FiltrosMemoria,
  type ModoMemoria,
  type OpcoesMemoria,
  type OrdenacaoMemoria,
} from '@/services/memoria'
import {
  Indicadores,
  MemoriaTimeline,
  PaginacaoMemoria,
} from '@/components/universo/MemoriaListagem'
import { MemoriaFiltrosBarra } from '@/components/universo/MemoriaFiltrosBarra'
import { Skeleton } from '@/components/ui/skeleton'

const POR_PAGINA = 20

/** Estado da listagem persistido em sessionStorage: ao voltar da Mesa da
    Pessoa ou da Obra, busca, filtros, modo, ordenação e página voltam
    exatamente como estavam (diretriz: preservar posição de navegação). */
const CHAVE_ESTADO = 'memoria:listagem'

interface EstadoListagemMemoria {
  filtros: FiltrosMemoria
  modo: ModoMemoria
  ordenacao: OrdenacaoMemoria
  pagina: number
}

function salvarEstadoMemoria(estado: EstadoListagemMemoria): void {
  try {
    sessionStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado))
  } catch {
    // Armazenamento indisponível (modo privado etc.) — a página funciona igual.
  }
}

function lerEstadoMemoria(): Partial<EstadoListagemMemoria> | null {
  try {
    const bruto = sessionStorage.getItem(CHAVE_ESTADO)
    return bruto ? (JSON.parse(bruto) as Partial<EstadoListagemMemoria>) : null
  } catch {
    return null
  }
}

function CarregandoTimeline() {
  return (
    <div className="rounded-xl border border-emerald-900/10 bg-white p-4 shadow-sm">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="mb-3 h-20 w-full rounded-lg" />
      ))}
    </div>
  )
}

/** Estado vazio institucional — a coleção memoria_eventos está vazia: nada
    inventado, os indicadores ficam em zero e os filtros de pessoa/obra sem
    opções até haver registros publicados. */
function MemoriaVazia({ comFiltros }: { comFiltros: boolean }) {
  return (
    <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 px-6 py-12 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-stone-400 shadow-sm">
        <Landmark className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="mt-3 font-serif text-lg text-emerald-950">
        {comFiltros
          ? 'Nenhum evento publicado encontrado'
          : 'A Memória começa com o primeiro registro'}
      </p>
      <p className="mx-auto mt-1 max-w-md text-sm leading-relaxed text-stone-600">
        {comFiltros
          ? 'Não há eventos publicados para a busca e filtros atuais. Ajuste a busca ou limpe os filtros para ver a linha do tempo completa.'
          : 'Nenhum evento foi publicado na Memória ainda. Quando um evento for registrado e publicado, ele aparece aqui na linha do tempo.'}
      </p>
    </div>
  )
}

export default function Memoria() {
  const { user } = useAuth()
  const ehMaster = user?.role === 'admin'

  const estadoSalvo = lerEstadoMemoria()
  const [filtros, setFiltros] = useState<FiltrosMemoria>(() => estadoSalvo?.filtros ?? {})
  const [modo, setModo] = useState<ModoMemoria>(() =>
    estadoSalvo?.modo === 'marcos' ? 'marcos' : 'historia',
  )
  const [ordenacao, setOrdenacao] = useState<OrdenacaoMemoria>(
    () => estadoSalvo?.ordenacao ?? 'recentes',
  )
  const [pagina, setPagina] = useState(() => {
    const p = estadoSalvo?.pagina
    return typeof p === 'number' && p >= 1 ? p : 1
  })

  const [resposta, setResposta] = useState<Awaited<ReturnType<typeof getListagemMemoria>> | null>(
    null,
  )
  const [opcoes, setOpcoes] = useState<OpcoesMemoria | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  // Persiste a cada mudança para que o retorno da Mesa restitua a posição.
  useEffect(() => {
    salvarEstadoMemoria({ filtros, modo, ordenacao, pagina })
  }, [filtros, modo, ordenacao, pagina])

  useEffect(() => {
    document.title = 'Memória | Metanoia'
  }, [])

  const handleFiltrosChange = useCallback((proximos: FiltrosMemoria) => {
    setFiltros((atual) => {
      const chaves = Object.keys(proximos).filter((k) => k !== 'page' && k !== 'perPage')
      const semMudanca =
        chaves.length ===
          Object.keys(atual).filter((k) => k !== 'page' && k !== 'perPage').length &&
        chaves.every(
          (k) => (atual as Record<string, unknown>)[k] === (proximos as Record<string, unknown>)[k],
        )
      return semMudanca ? atual : proximos
    })
    setPagina(1)
  }, [])

  const handleModoChange = useCallback((novo: ModoMemoria) => {
    setModo((atual) => (atual === novo ? atual : novo))
    setPagina(1)
  }, [])

  const handleOrdenacaoChange = useCallback((nova: OrdenacaoMemoria) => {
    setOrdenacao((atual) => (atual === nova ? atual : nova))
    setPagina(1)
  }, [])

  // Opções de filtro — rota protegida no backend, carregada uma vez.
  useEffect(() => {
    if (!ehMaster) return
    let active = true
    getOpcoesMemoria()
      .then((res) => {
        if (active) setOpcoes(res)
      })
      .catch(() => {
        if (active) setOpcoes(null)
      })
    return () => {
      active = false
    }
  }, [ehMaster])

  // Listagem server-side: cada mudança reconsulta o backend, que aplica
  // busca/filtros/ordenação (pela data real) sobre o universo publicável.
  useEffect(() => {
    if (!ehMaster) return
    let active = true
    setCarregando(true)
    getListagemMemoria({ ...filtros, modo, sort: ordenacao, page: pagina, perPage: POR_PAGINA })
      .then((res) => {
        if (!active) return
        setResposta(res)
        setErro(null)
      })
      .catch(() => {
        if (!active) return
        setResposta(null)
        setErro('Não foi possível carregar a Memória.')
      })
      .finally(() => {
        if (active) setCarregando(false)
      })
    return () => {
      active = false
    }
  }, [ehMaster, filtros, modo, ordenacao, pagina])

  if (!user) return <Navigate to="/login" replace />
  if (!ehMaster) return <Navigate to="/" replace />

  const items = resposta?.items ?? []
  const temFiltrosAtivos =
    Object.keys(filtros).some(
      (k) => k !== 'page' && k !== 'perPage' && filtros[k as keyof FiltrosMemoria],
    ) || false

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50">
      {/* O logotipo e a identificação institucional (sidebar desktop / barra
          superior mobile) ficam exclusivamente no MasterLayout — sem header
          próprio nesta página, evitando logo duplicado no desktop. */}
      <main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-6 md:px-6">
        {/* ── Abertura compacta ────────────────────────────────────── */}
        <section aria-labelledby="memoria-titulo">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            Patrimônio · Memória
          </p>
          <h1
            id="memoria-titulo"
            className="mt-1 font-serif text-2xl font-bold text-emerald-950 md:text-3xl"
          >
            Memória
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-stone-600">
            A linha do tempo dos acontecimentos registrados entre pessoas e obras — somente eventos
            publicados, ordenados pela data real de cada acontecimento. Nada é inferido: o que não
            está registrado aparece como “—”.
          </p>
        </section>

        {/* ── Indicadores em faixa horizontal compacta ─────────────── */}
        <section aria-label="Indicadores da Memória" className="mt-4">
          <Indicadores dados={resposta ? resposta.indicadores : null} />
        </section>

        {/* ── Faixa funcional: busca, filtros, modo e ordenação ─────── */}
        <section aria-label="Busca, filtros e ordenação da Memória" className="mt-4">
          <MemoriaFiltrosBarra
            filtros={filtros}
            opcoes={opcoes}
            modo={modo}
            ordenacao={ordenacao}
            onFiltrosChange={handleFiltrosChange}
            onModoChange={handleModoChange}
            onOrdenacaoChange={handleOrdenacaoChange}
          />
        </section>

        {/* ── Linha do tempo ────────────────────────────────────────── */}
        <section aria-label="Linha do tempo da Memória" className="mt-4">
          {erro ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center text-sm text-destructive">
              {erro}
            </div>
          ) : carregando && !resposta ? (
            <CarregandoTimeline />
          ) : items.length === 0 ? (
            <MemoriaVazia comFiltros={temFiltrosAtivos} />
          ) : (
            <div className="rounded-xl border border-emerald-900/10 bg-white px-4 py-4 shadow-sm">
              <MemoriaTimeline eventos={items} />
              {resposta && (
                <PaginacaoMemoria
                  page={resposta.page}
                  totalPages={resposta.totalPages}
                  totalItems={resposta.totalItems}
                  onPage={setPagina}
                  modo={modo}
                />
              )}
            </div>
          )}
          {carregando && resposta && (
            <p className="mt-2 text-center text-xs text-stone-500">Atualizando…</p>
          )}
        </section>
      </main>

      {/* ── Rodapé institucional ─────────────────────────────────────── */}
      <footer className="mt-auto border-t border-emerald-900/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-6 text-sm text-stone-600 md:flex-row md:items-center md:justify-between md:px-6">
          <p className="font-serif text-base font-semibold text-emerald-950">Metanoia</p>
          <p className="text-xs">Jornadas de Desenvolvimento · Memória</p>
        </div>
      </footer>
    </div>
  )
}
