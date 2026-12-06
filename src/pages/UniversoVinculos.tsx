import { useCallback, useEffect, useState } from 'react'
import { Handshake, Loader2 } from 'lucide-react'
import { useAuth } from '@/hooks/use-auth'
import {
  getListagemVinculos,
  getOpcoesVinculos,
  type FiltrosVinculos,
  type OpcoesVinculos,
  type OrdenacaoVinculos,
  type RespostaVinculos,
  type VinculoUniverso,
} from '@/services/universo-vinculos'
import {
  CabecalhoLista,
  Indicadores,
  LinkObra,
  LinkPessoa,
  Paginacao,
  VinculoLinha,
} from '@/components/universo/VinculosListagem'
import { VinculosFiltrosBarra } from '@/components/universo/VinculosFiltrosBarra'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'

/** Estado da busca/filtros/ordenacao/página — consulta 100% server-side. */
interface EstadoVinculos {
  filtros: FiltrosVinculos
  ordenacao: OrdenacaoVinculos
  page: number
}

const PER_PAGE = 20

function CarregandoListagem() {
  return (
    <div className="rounded-xl border border-emerald-900/10 bg-white shadow-sm">
      <CabecalhoLista />
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="border-b border-emerald-900/5 px-4 py-3.5 last:border-0">
          <Skeleton className="h-5 w-full" />
        </div>
      ))}
    </div>
  )
}

function VinculoVazio() {
  return (
    <div className="flex flex-col items-center gap-2 border-t border-emerald-900/10 px-6 py-14 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-stone-100 text-stone-400">
        <Handshake className="h-5 w-5" />
      </span>
      <p className="font-serif text-lg font-semibold text-emerald-950">Nenhum vínculo encontrado</p>
      <p className="max-w-sm text-sm text-stone-600">
        Não há registros de vínculos para a busca e filtros atuais. Ajuste a busca ou limpe os
        filtros para ver o universo completo.
      </p>
    </div>
  )
}

/** Cartão de vínculo — empilhado no mobile, com os mesmos dados da linha. */
function VinculoCartao({ vinculo }: { vinculo: VinculoUniverso }) {
  return (
    <div className="flex flex-col gap-2 border-b border-emerald-900/10 px-4 py-3 last:border-0">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm">
          <LinkPessoa id={vinculo.pessoa_id} nome={vinculo.pessoa_nome} />
        </span>
        <VinculoLinhaBadge situacao={vinculo.natureza} />
      </div>
      <span className="text-sm">
        <LinkObra id={vinculo.obra_id} nome={vinculo.obra_nome} />
      </span>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-stone-600">
        <span>
          Função: {vinculo.funcao ? vinculo.funcao : <span className="text-stone-400">—</span>}
        </span>
        <span>
          Natureza:{' '}
          {vinculo.natureza ? vinculo.natureza : <span className="text-stone-400">—</span>}
        </span>
        <span>
          Primário: {vinculo.primario ? 'Sim' : <span className="text-stone-400">—</span>}
        </span>
        <span>
          Período:{' '}
          {vinculo.start_date || vinculo.end_date ? (
            `${vinculo.start_date || '—'} → ${vinculo.end_date || '—'}`
          ) : (
            <span className="text-stone-400">—</span>
          )}
        </span>
      </div>
    </div>
  )
}

function VinculoLinhaBadge({ situacao }: { situacao: string }) {
  // Badge de situação compacto, reusando o mesmo vocabulário.
  if (situacao === 'atual') return <BadgeAtual />
  if (situacao === 'historico') return <BadgeHistorico />
  return <BadgeNaoDeterminada />
}

function BadgeAtual() {
  return (
    <span className="rounded-full border border-emerald-700/30 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900">
      Atual
    </span>
  )
}

function BadgeHistorico() {
  return (
    <span className="rounded-full border border-stone-300 bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
      Histórico
    </span>
  )
}

function BadgeNaoDeterminada() {
  return (
    <span className="rounded-full border border-dashed border-stone-300 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-500">
      Não determinada
    </span>
  )
}

export default function UniversoVinculos() {
  const { user } = useAuth()
  const ehMaster = user?.role === 'admin'

  const [estado, setEstado] = useState<EstadoVinculos>({
    filtros: {},
    ordenacao: 'pessoa_asc',
    page: 1,
  })
  const [resposta, setResposta] = useState<RespostaVinculos | null>(null)
  const [opcoes, setOpcoes] = useState<OpcoesVinculos | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'Universo de Vínculos | Metanoia'
  }, [])

  // Opções de filtro (pessoas e obras) — rota protegida, carregada uma vez.
  useEffect(() => {
    if (!ehMaster) return
    getOpcoesVinculos()
      .then(setOpcoes)
      .catch(() => setOpcoes(null))
  }, [ehMaster])

  const carregar = useCallback(async (atual: EstadoVinculos) => {
    setCarregando(true)
    setErro(null)
    try {
      const dados = await getListagemVinculos({
        ...atual.filtros,
        sort: atual.ordenacao,
        page: atual.page,
        perPage: PER_PAGE,
      })
      setResposta(dados)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar a listagem de vínculos.')
    } finally {
      setCarregando(false)
    }
  }, [])

  const aplicarFiltros = useCallback((proximos: FiltrosVinculos) => {
    setEstado((atual) => ({ ...atual, filtros: proximos, page: 1 }))
  }, [])

  const aplicarOrdenacao = useCallback((ordenacao: OrdenacaoVinculos) => {
    setEstado((atual) => ({ ...atual, ordenacao, page: 1 }))
  }, [])

  const irParaPagina = useCallback((page: number) => {
    setEstado((atual) => ({ ...atual, page }))
  }, [])

  useEffect(() => {
    if (!ehMaster) return
    carregar(estado)
  }, [ehMaster, estado, carregar])

  if (!user) return null // MasterRoute já resolve redirecionamento

  const items = resposta?.items ?? []

  return (
    <div className="flex min-h-dvh flex-col bg-stone-50">
      <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-8 md:px-6">
        {/* ── Abertura ─────────────────────────────────────────────── */}
        <section aria-labelledby="vinculos-titulo">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">
            Patrimônio relacional
          </p>
          <h1
            id="vinculos-titulo"
            className="mt-2 font-serif text-3xl font-bold text-emerald-950 md:text-4xl"
          >
            Universo de Vínculos
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-stone-600">
            Os vínculos registrados entre pessoas e obras — cada vínculo é um registro existente,
            com sua função, natureza, situação e período. Nada é inferido: o que não está registrado
            aparece como “—”.
          </p>
        </section>

        {/* ── Indicadores (faixa horizontal compacta) ───────────────── */}
        <section aria-labelledby="vinculos-indicadores" className="mt-8">
          <span id="vinculos-indicadores" className="sr-only">
            Indicadores do universo de vínculos
          </span>
          <Indicadores dados={resposta ? resposta.indicadores : null} />
        </section>

        {/* ── Busca + filtros + ordenação ─────────────────────────── */}
        <section aria-label="Busca, filtros e ordenação" className="mt-4">
          <VinculosFiltrosBarra
            filtros={estado.filtros}
            opcoes={opcoes}
            ordenacao={estado.ordenacao}
            onFiltrosChange={aplicarFiltros}
            onOrdenacaoChange={aplicarOrdenacao}
          />
        </section>

        {/* ── Listagem (lista/cartões) ─────────────────────────────── */}
        <section aria-labelledby="vinculos-listagem-titulo" className="mt-4">
          <span id="vinculos-listagem-titulo" className="sr-only">
            Listagem de vínculos
          </span>

          {erro ? (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center text-sm text-destructive">
              {erro}
            </div>
          ) : carregando && !resposta ? (
            <CarregandoListagem />
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-emerald-900/10 bg-white shadow-sm">
              <CabecalhoLista />
              <VinculoVazio />
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-900/10 bg-white shadow-sm">
              {/* Lista (desktop) */}
              <div className="hidden md:block">
                <CabecalhoLista />
                {items.map((v) => (
                  <VinculoLinha key={v.id} vinculo={v} />
                ))}
              </div>
              {/* Cartões (mobile) */}
              <div className="md:hidden">
                {items.map((v) => (
                  <VinculoCartao key={v.id} vinculo={v} />
                ))}
              </div>
              {resposta && (
                <Paginacao
                  page={resposta.page}
                  totalPages={resposta.totalPages}
                  totalItems={resposta.totalItems}
                  onPage={irParaPagina}
                />
              )}
            </div>
          )}

          {carregando && resposta && (
            <p className="mt-2 flex items-center justify-center gap-2 text-xs text-stone-500">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Atualizando…
            </p>
          )}
        </section>
      </main>

      {/* ── Rodapé institucional ─────────────────────────────────────── */}
      <footer className="mt-auto border-t border-emerald-900/10 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-6 text-sm text-stone-600 md:flex-row md:items-center md:justify-between md:px-6">
          <p className="font-serif text-base font-semibold text-emerald-950">Metanoia</p>
          <p className="text-xs">Jornadas de Desenvolvimento · Universo de Vínculos</p>
        </div>
      </footer>
    </div>
  )
}
