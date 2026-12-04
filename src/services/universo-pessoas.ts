import pb from '@/lib/pocketbase/client'

/** Uma pessoa na listagem cadastral do Universo de Pessoas. */
export interface PessoaUniverso {
  id: string
  name: string
  email: string
  cargo: string
  status: string
  registry_status: string
  tem_conta: boolean
  perfil_id: string
  perfil_nome: string
  cuidador_id: string
  cuidador_nome: string
  obra_id: string
  obra_nome: string
  created: string
}

/** Indicadores calculados no backend sobre o universo integral (sem filtros). */
export interface IndicadoresPessoas {
  total: number
  com_conta: number
  sem_conta: number
  com_obra: number
  com_perfil: number
}

export interface RespostaPessoas {
  indicadores: IndicadoresPessoas
  items: PessoaUniverso[]
  page: number
  perPage: number
  totalItems: number
  totalPages: number
}

/** Filtros combináveis — resolvidos SERVER-SIDE sobre o universo integral. */
export interface FiltrosPessoas {
  busca?: string
  perfil?: string
  situacao?: string
  conta?: string
  obra?: string
  sort?: OrdenacaoPessoas
  page?: number
  perPage?: number
}

export type OrdenacaoPessoas = 'nome_asc' | 'nome_desc' | 'recentes' | 'antigos'

export interface OpcoesFiltro {
  perfis: { id: string; name: string }[]
  obras: { id: string; name: string }[]
}

/**
 * Listagem cadastral de pessoas — obtida EXCLUSIVAMENTE pela rota protegida
 * no backend (GET /backend/v1/pessoas/listagem, hook universo_pessoas.js),
 * que só responde ao papel Master e resolve busca/filtro/ordenação/paginação
 * SERVER-SIDE sobre o universo integral. Indicadores também vêm do backend,
 * calculados sobre o universo inteiro (ignoram os filtros da página).
 */
export async function getListagemPessoas(params: FiltrosPessoas): Promise<RespostaPessoas> {
  const query: Record<string, string> = {}
  if (params.busca) query.search = params.busca
  if (params.perfil) query.perfil = params.perfil
  if (params.situacao) query.situacao = params.situacao
  if (params.conta) query.conta = params.conta
  if (params.obra) query.obra = params.obra
  if (params.sort) query.sort = params.sort
  if (params.page) query.page = String(params.page)
  if (params.perPage) query.perPage = String(params.perPage)
  const qs = Object.keys(query)
    .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(query[k]))
    .join('&')
  return pb.send('/backend/v1/pessoas/listagem' + (qs ? '?' + qs : ''), {
    method: 'GET',
  }) as Promise<RespostaPessoas>
}

/** Opções de filtro (perfis Metanoia e obras) — rota protegida no backend. */
export async function getOpcoesPessoas(): Promise<OpcoesFiltro> {
  return pb.send('/backend/v1/pessoas/opcoes', {
    method: 'GET',
  }) as Promise<OpcoesFiltro>
}
