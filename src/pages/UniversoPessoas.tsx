import { useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Armchair } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import { MetanoiaLogo } from '@/components/MetanoiaLogo'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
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
import { PessoasBarraView, PessoasFiltrosBarra } from '@/components/universo/PessoasFiltrosBarra'

const POR_PAGINA = 20

export default function UniversoPessoas() {
  const { user } = useAuth()
  const ehMaster = user?.role === 'admin'

  const [indicadores, setIndicadores] = useState<IndicadoresPessoas | null>(null)
  const [opcoes, setOpcoes] = useState<Awaited<ReturnType<typeof getOpcoesPessoas>> | null>(null)
  const [items, setItems] = useState<PessoaUniverso[]>([])
  const [carregando, setCarregando] = useState(true)
  const [totalItems, setTotalItems] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [view, setView] = useState<'lista' | 'cartoes'>('lista')
  const [selecionadaId, setSelecionadaId] = useState<string | null>(null)

  const [busca, setBusca] = useState('')
  const [filtros, setFiltros] = useState<FiltrosPessoas>({})
  const [ordenacao, setOrdenacao] = useState<OrdenacaoPessoas>('nome_asc')
  const [pagina, setPagina] = useState(1)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    document.title = 'Universo de Pessoas | Metanoia'
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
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

  const temFiltro = Object.keys(filtros).length > 0

  const aplicaBusca = (valor: string) => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
    const termo = valor.trim()
    setPagina(1)
    setFiltros((f) => ({ ...f, busca: termo || undefined }))
  }

  const onBuscaChange = (valor: string) => {
    setBusca(valor)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => aplicaBusca(valor), 350)
  }

  const limparFiltros = () => {
    setBusca('')
    setFiltros({})
    setPagina(1)
  }

  const setFiltro = (chave: keyof FiltrosPessoas, valor: string | undefined) => {
    setPagina(1)
    setFiltros((f) => ({ ...f, [chave]: valor }))
  }

  const selecionada = items.find((p) => p.id === selecionadaId) ?? null

  return (
    <div className="min-h-dvh bg-stone-50">
      {/* ── Cabeçalho institucional ─────────────────────────────────── */}
      <header className="app-header border-b border-emerald-900/10 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 md:px-6">
          <Link
            to="/universo-de-relacoes"
            className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label="Voltar para o Universo de Relações"
          >
            <MetanoiaLogo />
          </Link>
          <p className="hidden text-right text-xs uppercase tracking-[0.22em] text-emerald-900/70 sm:block">
            Universo de Relações · Patrimônio
          </p>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 md:px-6">
        {/* ── Abertura ─────────────────────────────────────────────── */}
        <section aria-labelledby="universo-pessoas-titulo">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            Patrimônio · Pessoas
          </p>
          <h1
            id="universo-pessoas-titulo"
            className="mt-2 font-serif text-3xl font-bold text-emerald-950 md:text-4xl"
          >
            Universo de Pessoas
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-stone-600">
            Conheça quem faz parte das relações da Metanoia.
          </p>
        </section>

        {/* ── Indicadores cadastrais ───────────────────────────────── */}
        <section aria-labelledby="indicadores-titulo" className="mt-10">
          <h2 id="indicadores-titulo" className="font-serif text-xl font-semibold text-emerald-950">
            Indicadores cadastrais
          </h2>
          <p className="mb-3 text-sm text-stone-600">
            Calculados no backend sobre o universo integral — não variam com os filtros.
          </p>
          <Indicadores dados={indicadores} />
        </section>

        {/* ── Listagem ─────────────────────────────────────────────── */}
        <section aria-labelledby="listagem-titulo" className="mt-10">
          <h2 id="listagem-titulo" className="font-serif text-xl font-semibold text-emerald-950">
            Pessoas cadastradas
          </h2>
          <p className="mb-3 text-sm text-stone-600">
            Registro cadastral — sem conteúdos educativos confidenciais.
          </p>

          <PessoasFiltrosBarra
            busca={busca}
            onBuscaChange={onBuscaChange}
            onBuscaAplicar={() => aplicaBusca(busca)}
            filtros={filtros}
            onFiltroChange={setFiltro}
            ordenacao={ordenacao}
            onOrdenacaoChange={(v) => {
              setPagina(1)
              setOrdenacao(v)
            }}
            opcoes={opcoes}
            temFiltro={temFiltro}
            onLimpar={limparFiltros}
          />

          <div className="mt-4">
            <PessoasBarraView
              view={view}
              onViewChange={setView}
              totalItems={totalItems}
              carregando={carregando}
            />
          </div>

          {carregando ? (
            <div className="mt-2 rounded-xl border border-emerald-900/10 bg-white p-2 shadow-sm">
              {[0, 1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="mb-2 h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="mt-2 rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-8 text-center">
              <p className="font-serif text-lg text-emerald-950">Nenhuma pessoa encontrada</p>
              <p className="mt-1 text-sm text-stone-600">
                Ajuste a pesquisa ou os filtros para encontrar quem procura.
              </p>
            </div>
          ) : view === 'lista' ? (
            <div className="mt-2 overflow-hidden rounded-xl border border-emerald-900/10 bg-white shadow-sm">
              <CabecalhoLista />
              {items.map((p) => (
                <div key={p.id} className="border-t border-emerald-900/5 first:border-t-0">
                  <PessoaLinha
                    pessoa={p}
                    selecionada={selecionadaId === p.id}
                    onSelecionar={() => setSelecionadaId(selecionadaId === p.id ? null : p.id)}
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
              <div className="mt-2 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {items.map((p) => (
                  <PessoaCard
                    key={p.id}
                    pessoa={p}
                    selecionada={selecionadaId === p.id}
                    onSelecionar={() => setSelecionadaId(selecionadaId === p.id ? null : p.id)}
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

          {/* CTA futuro: Mesa da Pessoa — apenas seleção, sem navegação */}
          {selecionada && (
            <div className="mt-4 rounded-xl border border-emerald-900/10 bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <Armchair className="h-5 w-5 text-primary" />
                  <div>
                    <p className="font-serif text-base font-semibold text-emerald-950">
                      {selecionada.name}
                    </p>
                    <p className="text-sm text-stone-600">
                      A Mesa da Pessoa abrirá o espaço de trabalho individual desta relação.
                    </p>
                  </div>
                </div>
                <Button
                  disabled
                  aria-disabled="true"
                  title="Espaço em construção — disponível em breve"
                >
                  Mesa da Pessoa — Em breve
                </Button>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* ── Rodapé institucional ─────────────────────────────────────── */}
      <footer className="border-t border-emerald-900/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-6 text-sm text-stone-600 md:flex-row md:items-center md:justify-between md:px-6">
          <p className="font-serif text-base font-semibold text-emerald-950">Metanoia</p>
          <p className="text-xs">Jornadas de Desenvolvimento · Universo de Relações</p>
        </div>
      </footer>
    </div>
  )
}
