import pb from '@/lib/pocketbase/client'

/**
 * Memória da Metanoia (Bloco 3.5c) — obtida EXCLUSIVAMENTE pela rota
 * protegida no backend (GET /backend/v1/memoria/listagem, hook
 * memoria_listagem.js): a coleção memoria_eventos NÃO é lida direto pelo
 * cliente. O hook só responde ao papel Master, expõe SOMENTE registros
 * estado="publicado" e resolve busca/filtro/ordenação (pela DATA REAL,
 * event_date)/paginação server-side. Indicadores também vêm do backend,
 * calculados sobre o universo publicável (publicado).
 */

/** Uma pessoa relacionada a um evento (relation multi → participants). */
export interface PessoaEvento {
  id: string
  nome: string
}

/** Uma obra relacionada a um evento (relation multi → companies). */
export interface ObraEvento {
  id: string
  nome: string
}

/** Um evento da Memória; campo vazio = "" (a página mostra "—"). */
export interface EventoMemoria {
  id: string
  title: string
  description: string
  /** Data real do acontecimento — ordenação da linha do tempo. */
  event_date: string
  /** 'Oportunidades' | 'Construção' | 'Consolidação' | 'Cultivo' | '' */
  territorio: string
  /** Uma das 8 naturezas do select | '' */
  natureza: string
  is_marco: boolean
  pessoas: PessoaEvento[]
  obras: ObraEvento[]
}

/** Indicadores calculados no backend sobre o universo publicável. */
export interface IndicadoresMemoria {
  publicados: number
  marcos: number
}

export interface RespostaMemoria {
  indicadores: IndicadoresMemoria
  items: EventoMemoria[]
  page: number
  perPage: number
  totalItems: number
  totalPages: number
}

/** Modos de visualização da mesma linha do tempo. */
export type ModoMemoria = 'historia' | 'marcos'

export type OrdenacaoMemoria = 'recentes' | 'antigos'

/** Filtros combináveis — resolvidos SERVER-SIDE sobre o universo publicável. */
export interface FiltrosMemoria {
  busca?: string
  territorio?: string
  natureza?: string
  /** Data inicial do período (ISO yyyy-mm-dd) da data real. */
  de?: string
  /** Data final do período (ISO yyyy-mm-dd, inclusivo) da data real. */
  ate?: string
  pessoa?: string
  obra?: string
  sort?: OrdenacaoMemoria
  page?: number
  perPage?: number
}

export interface OpcoesMemoria {
  pessoas: { id: string; name: string }[]
  obras: { id: string; name: string }[]
}

export async function getListagemMemoria(
  params: FiltrosMemoria & { modo?: ModoMemoria },
): Promise<RespostaMemoria> {
  const query: Record<string, string> = {}
  if (params.busca) query.search = params.busca
  if (params.territorio) query.territorio = params.territorio
  if (params.natureza) query.natureza = params.natureza
  if (params.de) query.de = params.de
  if (params.ate) query.ate = params.ate
  if (params.pessoa) query.pessoa = params.pessoa
  if (params.obra) query.obra = params.obra
  if (params.sort) query.sort = params.sort
  if (params.modo) query.modo = params.modo
  if (params.page) query.page = String(params.page)
  if (params.perPage) query.perPage = String(params.perPage)
  const qs = Object.keys(query)
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(query[k]))
    .join('&')
  return pb.send('/backend/v1/memoria/listagem' + (qs ? '?' + qs : ''), {
    method: 'GET',
  }) as Promise<RespostaMemoria>
}

/**
 * Opções de filtro (pessoas e obras relacionadas a eventos publicados) —
 * rota protegida no backend; sem eventos publicados, vêm vazias.
 */
export async function getOpcoesMemoria(): Promise<OpcoesMemoria> {
  return pb.send('/backend/v1/memoria/opcoes', {
    method: 'GET',
  }) as Promise<OpcoesMemoria>
}

/** Vocabulário fixo da Memória (selects da migração 0235). */
export const TERRITORIOS_MEMORIA = [
  'Oportunidades',
  'Construção',
  'Consolidação',
  'Cultivo',
] as const

export const NATUREZAS_MEMORIA = [
  'Conexão',
  'Encontro',
  'Construção',
  'Desenvolvimento',
  'Conquista',
  'Reconhecimento',
  'Balanço',
  'Relacionamento',
] as const
