import pb from '@/lib/pocketbase/client'

/** Uma obra na listagem cadastral do Universo de Obras. */
export interface ObraUniverso {
  id: string
  name: string
  razao_social: string
  contact: string
  cuidador_id: string
  cuidador_nome: string
  pessoas_vinculadas: number
  situacao: SituacaoObra
  situacao_rotulo: string
  created: string
}

/** Situação da obra — derivada no backend do cadastro de vínculos (person_companies). */
export type SituacaoObra = 'ativa' | 'historica' | 'sem_vinculos'

/** Indicadores calculados no backend sobre o universo integral (sem filtros). */
export interface IndicadoresObras {
  total: number
  ativas: number
  historicas: number
  sem_vinculos: number
  sem_cuidador: number
}

export interface RespostaObras {
  indicadores: IndicadoresObras
  items: ObraUniverso[]
  page: number
  perPage: number
  totalItems: number
  totalPages: number
}

export type OrdenacaoObras = 'nome_asc' | 'nome_desc' | 'pessoas_desc' | 'recentes' | 'antigos'

export interface OpcaoSituacao {
  valor: string
  rotulo: string
}

export interface OpcoesObras {
  situacoes: OpcaoSituacao[]
}

/** Filtros combináveis — resolvidos SERVER-SIDE sobre o universo integral. */
export interface FiltrosObras {
  busca?: string
  situacao?: string
  cuidador?: string
  pessoas?: string
  sort?: OrdenacaoObras
  page?: number
  perPage?: number
}

/**
 * Listagem cadastral de obras — obtida EXCLUSIVAMENTE pelas rotas protegidas
 * no backend (GET /backend/v1/obras/listagem e /obras/opcoes, hook
 * universo_obras.js), que só respondem ao papel Master e resolvem
 * busca/filtro/ordenação/paginação SERVER-SIDE sobre o universo integral.
 * Indicadores também vêm do backend, calculados sobre o universo inteiro.
 */
export async function getListagemObras(params: FiltrosObras): Promise<RespostaObras> {
  const query: Record<string, string> = {}
  if (params.busca) query.search = params.busca
  if (params.situacao) query.situacao = params.situacao
  if (params.cuidador) query.cuidador = params.cuidador
  if (params.pessoas) query.pessoas = params.pessoas
  if (params.sort) query.sort = params.sort
  if (params.page) query.page = String(params.page)
  if (params.perPage) query.perPage = String(params.perPage)
  const qs = Object.keys(query)
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(query[k]))
    .join('&')
  return pb.send('/backend/v1/obras/listagem' + (qs ? '?' + qs : ''), {
    method: 'GET',
  }) as Promise<RespostaObras>
}

/** Opções de filtro: situações derivadas do cadastro de vínculos — rota protegida. */
export async function getOpcoesObras(): Promise<OpcoesObras> {
  return pb.send('/backend/v1/obras/opcoes', {
    method: 'GET',
  }) as Promise<OpcoesObras>
}
