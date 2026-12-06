import pb from '@/lib/pocketbase/client'

/**
 * Universo de Vínculos (Bloco 3.5a) — obtido EXCLUSIVAMENTE pela rota
 * protegida no backend (GET /backend/v1/vinculos/listagem, hook
 * universo_vinculos.js): a coleção person_companies NÃO é lida direto pelo
 * cliente. O hook só responde ao papel Master e resolve busca/filtro/
 * ordenação/paginação SERVER-SIDE sobre o universo integral; indicadores
 * também vêm do backend, calculados sobre o universo inteiro.
 */

/** Um vínculo = um registro de person_companies; campo vazio = "". */
export interface VinculoUniverso {
  id: string
  pessoa_id: string
  pessoa_nome: string
  obra_id: string
  obra_nome: string
  funcao: string
  /** relationship_type bruto: 'atual' | 'historico' | '' (não determinada)… */
  natureza: string
  /** Sinônimo de natureza — mesmo vocabulário atual/histórico/não determinado. */
  situacao: string
  primario: boolean
  start_date: string
  end_date: string
  created: string
}

/** Indicadores calculados no backend sobre o universo integral (sem filtros). */
export interface IndicadoresVinculos {
  total: number
  atuais: number
  historicos: number
  nao_determinados: number
  primarios: number
}

export interface RespostaVinculos {
  indicadores: IndicadoresVinculos
  items: VinculoUniverso[]
  page: number
  perPage: number
  totalItems: number
  totalPages: number
}

/** Filtros combináveis — resolvidos SERVER-SIDE sobre o universo integral. */
export interface FiltrosVinculos {
  busca?: string
  situacao?: string
  obra?: string
  pessoa?: string
  primario?: string
  sort?: OrdenacaoVinculos
  page?: number
  perPage?: number
}

export type OrdenacaoVinculos = 'pessoa_asc' | 'pessoa_desc' | 'obra_asc' | 'recentes' | 'antigos'

export interface OpcoesVinculos {
  pessoas: { id: string; name: string }[]
  obras: { id: string; name: string }[]
}

export async function getListagemVinculos(params: FiltrosVinculos): Promise<RespostaVinculos> {
  const query: Record<string, string> = {}
  if (params.busca) query.search = params.busca
  if (params.situacao) query.situacao = params.situacao
  if (params.obra) query.obra = params.obra
  if (params.pessoa) query.pessoa = params.pessoa
  if (params.primario) query.primario = params.primario
  if (params.sort) query.sort = params.sort
  if (params.page) query.page = String(params.page)
  if (params.perPage) query.perPage = String(params.perPage)
  const qs = Object.keys(query)
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(query[k]))
    .join('&')
  return pb.send('/backend/v1/vinculos/listagem' + (qs ? '?' + qs : ''), {
    method: 'GET',
  }) as Promise<RespostaVinculos>
}

/** Opções de filtro (pessoas e obras) — rota protegida no backend. */
export async function getOpcoesVinculos(): Promise<OpcoesVinculos> {
  return pb.send('/backend/v1/vinculos/opcoes', {
    method: 'GET',
  }) as Promise<OpcoesVinculos>
}
