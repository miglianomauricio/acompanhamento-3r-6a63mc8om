import { useCallback, useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getListagemPessoas,
  getOpcoesPessoas,
  type FiltrosPessoas,
  type IndicadoresPessoas,
  type OrdenacaoPessoas,
  type PessoaUniverso,
} from '@/services/universo-pessoas'
import {
  CabecalhoLista,
  Indicadores,
  Paginacao,
  PessoaCard,
  PessoaLinha,
} from '@/components/universo/PessoasListagem'
import { PessoasFiltrosBarra, type ViewPessoas } from '@/components/universo/PessoasFiltrosBarra'

const POR_PAGINA = 20

/** Estado da listagem persistido em sessionStorage: ao voltar da Mesa da
    Pessoa, busca, filtros, ordenação, página e modo de visualização voltam
    exatamente como estavam (diretriz: preservar posição de navegação). */
const CHAVE_ESTADO = 'universo-pessoas:listagem'

export interface EstadoListagemPessoas {
  filtros: FiltrosPessoas
  ordenacao: OrdenacaoPessoas
  pagina: number
  view: ViewPessoas
}

export function salvarEstadoListagem(estado: EstadoListagemPessoas): void {
  try {
    sessionStorage.setItem(CHAVE_ESTADO, JSON.stringify(estado))
  } catch {
    // Armazenamento indisponível (modo privado etc.) — a página funciona igual.
  }
}

export function lerEstadoListagem(): Partial<EstadoListagemPessoas> | null {
  try {
    const bruto = sessionStorage.getItem(CHAVE_ESTADO)
    return bruto ? (JSON.parse(bruto) as Partial<EstadoListagemPessoas>) : null
  } catch {
    return null
  }
}

export default function UniversoPessoas() {
  const { user } = useAuth()
  const ehMaster = user?.role === 'admin'
  const navigate = useNavigate()

  const [indicadores, setIndicadores] = useState<IndicadoresPessoas | null>(null)
  const [opcoes, setOpcoes] = useState<Awaited<ReturnType<typeof getOpcoesPessoas>> | null>(null)
  const [items, setItems] = useState<PessoaUniverso[]>([])
  const [carregando, setCarregando] = useState(true)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [view, setView] = useState<ViewPessoas>(() => {
    const salvo = lerEstadoListagem()
    return salvo?.view === 'lista' || salvo?.view === 'cartoes' ? salvo.view : 'lista'
  })

  const estadoSalvo = lerEstadoListagem()
  const [filtros, setFiltros] = useState<FiltrosPessoas>(() => estadoSalvo?.filtros ?? {})
  const [ordenacao, setOrdenacao] = useState<OrdenacaoPessoas>(
    () => estadoSalvo?.ordenacao ?? 'nome_asc',
  )
  const [pagina, setPagina] = useState(() => {
    const p = estadoSalvo?.pagina
    return typeof p === 'number' && p >= 1 ? p : 1
  })

  // Persiste a cada mudança para que o retorno da Mesa restitua a posição.
  useEffect(() => {
    salvarEstadoListagem({ filtros, ordenacao, pagina, view })
  }, [filtros, ordenacao, pagina, view])

  // Toda mudança de filtros reinicia a paginação para a 1ª página.
  const handleFiltrosChange = useCallback((proximos: FiltrosPessoas) => {
    setFiltros((atual) => {
      // Evita recriar o objeto (e disparar nova consulta) se nada mudou.
      const chavesFiltradas = Object.keys(proximos).filter((k) => k !== 'page' && k !== 'perPage')
      const semMudanca =
        chavesFiltradas.length ===
          Object.keys(atual).filter((k) => k !== 'page' && k !== 'perPage').length &&
        chavesFiltradas.every(
          (k) => (atual as Record<string, unknown>)[k] === (proximos as Record<string, unknown>)[k],
        )
      return semMudanca ? atual : proximos
    })
    setPagina(1)
  }, [])

  useEffect(() => {
    document.title = 'Universo de Pessoas | Metanoia'
  }, [])

  // Opções de filtro (perfis Metanoia, obras) — rota protegida no backend.
  useEffect(() => {
    if (!ehMaster) return
    let active = true
    getOpcoesPessoas()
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

  // Listagem server-side: cada mudança de filtro/ordenação/página reconsulta
  // o backend, que aplica busca/filtros sobre o universo INTEGRAL.
  useEffect(() => {
    if (!ehMaster) return
    let active = true
    setCarregando(true)
    getListagemPessoas({ ...filtros, sort: ordenacao, page: pagina, perPage: POR_PAGINA })
      .then((res) => {
        if (!active) return
        setItems(res.items)
        setTotalItems(res.totalItems)
        setTotalPages(res.totalPages)
        setIndicadores(res.indicadores)
      })
      .catch(() => {
        if (!active) return
        setItems([])
        setTotalItems(0)
        setTotalPages(1)
        setIndicadores(null)
      })
      .finally(() => {
        if (active) setCarregando(false)
      })
    return () => {
      active = false
    }
  }, [ehMaster, filtros, ordenacao, pagina])

  if (!user) return <Navigate to="/login" replace />
  if (!ehMaster) return <Navigate to="/" replace />

  // Nada de seleção intermediária: o clique em nome/cartão abre a Mesa direto.

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50">
      {/* O logotipo e a identificação institucional (sidebar desktop / barra
          superior mobile) ficam exclusivamente no MasterLayout — sem header
          próprio nesta página, evitando logo duplicado no desktop. */}
      <main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-6 md:px-6">
        {/* ── Abertura compacta ────────────────────────────────────── */}
        <section aria-labelledby="universo-pessoas-titulo">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
                Patrimônio · Pessoas
              </p>
              <h1
                id="universo-pessoas-titulo"
                className="mt-1 font-serif text-2xl font-bold text-emerald-950 md:text-3xl"
              >
                Universo de Pessoas
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-stone-600">
                Conheça quem faz parte das relações da Metanoia — registro cadastral, sem conteúdos
                educativos confidenciais.
              </p>
            </div>
          </div>
        </section>

        {/* ── Indicadores em faixa horizontal compacta ─────────────── */}
        <section aria-label="Indicadores cadastrais" className="mt-4">
          <Indicadores dados={indicadores} />
        </section>

        {/* ── Faixa funcional: busca, filtros, ordenação, visualização ── */}
        <section aria-label="Listagem de pessoas" className="mt-4">
          <PessoasFiltrosBarra
            filtros={filtros}
            opcoes={opcoes}
            view={view}
            ordenacao={ordenacao}
            onFiltrosChange={handleFiltrosChange}
            onOrdenacaoChange={(v) => {
              setPagina(1)
              setOrdenacao(v)
            }}
            onViewChange={setView}
          />

          <div className="mt-4">
            {carregando ? (
              <div className="rounded-xl border border-emerald-900/10 bg-white p-2 shadow-sm">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="mb-2 h-12 w-full rounded-lg" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-8 text-center">
                <p className="font-serif text-lg text-emerald-950">Nenhuma pessoa encontrada</p>
                <p className="mt-1 text-sm text-stone-600">
                  Ajuste a pesquisa ou os filtros para encontrar quem procura.
                </p>
              </div>
            ) : view === 'lista' ? (
              <div className="overflow-hidden rounded-xl border border-emerald-900/10 bg-white shadow-sm">
                <CabecalhoLista />
                {items.map((p) => (
                  <div key={p.id} className="border-t border-emerald-900/5 first:border-t-0">
                    <PessoaLinha
                      pessoa={p}
                      onAbrir={() => navigate(`/universo-de-pessoas/${p.id}`)}
                    />
                  </div>
                ))}
                <Paginacao
                  page={pagina}
                  totalPages={totalPages}
                  totalItems={totalItems}
                  onPage={setPagina}
                />
              </div>
            ) : (
              <div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {items.map((p) => (
                    <PessoaCard
                      key={p.id}
                      pessoa={p}
                      onAbrir={() => navigate(`/universo-de-pessoas/${p.id}`)}
                    />
                  ))}
                </div>
                <div className="mt-3 overflow-hidden rounded-xl border border-emerald-900/10 bg-white shadow-sm">
                  <Paginacao
                    page={pagina}
                    totalPages={totalPages}
                    totalItems={totalItems}
                    onPage={setPagina}
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* ── Rodapé institucional ─────────────────────────────────────── */}
      <footer className="mt-auto border-t border-emerald-900/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-6 text-sm text-stone-600 md:flex-row md:items-center md:justify-between md:px-6">
          <p className="font-serif text-base font-semibold text-emerald-950">Metanoia</p>
          <p className="text-xs">Jornadas de Desenvolvimento · Universo de Relações</p>
        </div>
      </footer>
    </div>
  )
}
