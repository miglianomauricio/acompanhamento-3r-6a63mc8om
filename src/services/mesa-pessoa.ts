import pb from '@/lib/pocketbase/client'

/**
 * Mesa da Pessoa (Bloco 3.3c) — dados obtidos EXCLUSIVAMENTE pela rota
 * protegida no backend (GET /backend/v1/pessoas/mesa/{id}, hook
 * mesa_pessoa.js), que só responde ao papel Master. Somente consulta: campos
 * vazios chegam como "" e são renderizados como "—", nunca inventados.
 * Conteúdos educativos confidenciais não são lidos nesta rodada.
 */

export interface MesaFicha {
  id: string
  name: string
  cargo: string
  team: string
  email: string
  celular: string
  status: string
  registry_status: string
  cuidador_id: string
  metanoia_profile_id: string
  company_id: string
  birth_date: string
  cadastro_origem: string
  external_id: string
  source_system: string
  avatar: string
  user_id: string
  created: string
  updated: string
}

export interface MesaPerfil {
  id: string
  name: string
  description: string
}

export interface MesaCuidador {
  id: string
  name: string
}

export interface MesaVinculo {
  id: string
  company_id: string
  obra_nome: string
  obra: { id: string; name: string } | null
  role: string
  relationship_type: string
  start_date: string
  end_date: string
  is_primary: boolean
  notes: string
}

export interface MesaProcesso {
  id: string
  program_id: string
  programa_nome: string
  educador_id: string
  educador_nome: string
  status: string
  data_inicio: string
  created: string
}

export interface MesaPessoaDados {
  ficha: MesaFicha
  perfil: MesaPerfil | null
  cuidador: MesaCuidador | null
  vinculos: MesaVinculo[]
  processos: MesaProcesso[]
  /** Sem coleção de pegadas — sempre [] nesta rodada (estado vazio na página). */
  historia: unknown[]
}

export type MesaPessoaEstado =
  | { kind: 'carregando' }
  | { kind: 'nao_encontrada' }
  | { kind: 'indisponivel' }
  | { kind: 'dados'; dados: MesaPessoaDados }

/** Lê a Mesa da Pessoa pela rota Master-only do backend. */
export async function getMesaPessoa(id: string): Promise<MesaPessoaDados> {
  const res = (await pb.send('/backend/v1/pessoas/mesa/' + encodeURIComponent(id), {
    method: 'GET',
  })) as { mesa: MesaPessoaDados }
  return res.mesa
}

/** Mapeia o resultado da consulta para o estado que a página renderiza. */
export async function loadMesaPessoa(id: string): Promise<MesaPessoaEstado> {
  try {
    const dados = await getMesaPessoa(id)
    return { kind: 'dados', dados }
  } catch (err: unknown) {
    const status = (err as { status?: number } | null)?.status
    if (status === 404) return { kind: 'nao_encontrada' }
    return { kind: 'indisponivel' }
  }
}
