import pb from '@/lib/pocketbase/client'

/**
 * Mesa da Obra (Bloco 3.4, Entrega 2) — dados obtidos EXCLUSIVAMENTE pela rota
 * protegida no backend (GET /backend/v1/obras/mesa/{id}, hook mesa_obra.js),
 * que só responde ao papel Master. Somente consulta: campos vazios chegam como
 * "" e são renderizados como "—", nunca inventados. Conteúdos educativos
 * confidenciais não são lidos nesta rodada.
 */

export interface MesaObraFicha {
  id: string
  name: string
  razao_social: string
  cnpj: string
  contact: string
  notes: string
  billing_address: string
  financial_contact_name: string
  financial_contact_email: string
  financial_contact_phone: string
  payment_terms: string
  cuidador_id: string
  cadastro_origem: string
  external_id: string
  source_system: string
  created: string
  updated: string
}

export interface MesaObraCuidador {
  id: string
  name: string
}

/** Vínculo de pessoa com a obra (person_companies). */
export interface MesaObraVinculo {
  id: string
  pessoa_id: string
  pessoa_nome: string
  cargo: string
  status_pessoa: string
  situacao_vinculo: 'atual' | 'historica'
  role: string
  relationship_type: string
  start_date: string
  end_date: string
  is_primary: boolean
  notes: string
  /** Perfil Metanoia EFETIVAMENTE conquistado e REGISTRADO (participants.
   *  metanoia_profile_id → metanoia_profiles.name) — vazio quando não há
   *  atribuição oficial; NUNCA presumido a partir do programa cursado. */
  perfil_id: string
  perfil_nome: string
}

/** Processo educativo de uma pessoa vinculada (participant_programs). */
export interface MesaObraProcesso {
  id: string
  pessoa_id: string
  pessoa_nome: string
  programa_id: string
  programa_nome: string
  educador_id: string
  educador_nome: string
  status: string
  data_inicio: string
  created: string
}

/** Um registro de alicerce da obra (educational_artifacts, Bloco 3.4c).
 *  O histórico completo de versões chega do mais recente para o mais antigo. */
export interface MesaObraAlicerceRegistro {
  id: string
  /** Ano de referência — campo numérico reference_year (migração 0234),
   *  independente de created e version; "" quando não registrado. */
  ano: string
  titulo: string
  /** Texto puro do conteúdo (o HTML do editor nunca é renderizado). */
  conteudo: string
  versao: number
  vigente: boolean
  changelog: string
  created: string
}

/** Alicerces da obra — somente consulta; coleção vazia = tudo vazio/[]/null. */
export interface MesaObraAlicerces {
  /** Propósito vigente: type 'proposito' (valor já migrado no select, 0234)
   *  e is_current=true — um único vigente por obra (índice único + hook).
   *  null quando a obra ainda não tem propósito registrado. */
  proposito: MesaObraAlicerceRegistro | null
  desafio: MesaObraAlicerceRegistro[]
  codigo_nobreza: MesaObraAlicerceRegistro[]
  trama: MesaObraAlicerceRegistro[]
}

export interface MesaObraDados {
  ficha: MesaObraFicha
  cuidador: MesaObraCuidador | null
  vinculos: MesaObraVinculo[]
  processos: MesaObraProcesso[]
  /** Alicerces da obra (educational_artifacts por company_id; Bloco 3.4c). */
  alicerces: MesaObraAlicerces
  /** Sem coleção de pegadas da obra — sempre [] nesta rodada (estado vazio na página). */
  historia: unknown[]
}

/** Situação cadastral da obra — a MESMA derivação da listagem (universo_obras.js). */
export type SituacaoCadastroObra = 'ativa' | 'historica' | 'sem_vinculos'

export interface MesaObraSituacao {
  cadastro: SituacaoCadastroObra
  cadastro_rotulo: string
  /** Vínculos "atual" e "historico" no cadastro (person_companies). */
  vinculos_atuais: number
  vinculos_historicos: number
  /** Processos educativos por status (participant_programs das pessoas vinculadas). */
  processos_ativos: number
  processos_concluidos: number
}

export type MesaObraEstado =
  | { kind: 'carregando' }
  | { kind: 'nao_encontrada' }
  | { kind: 'indisponivel' }
  | { kind: 'dados'; dados: MesaObraDados; situacao: MesaObraSituacao }

/** Lê a Mesa da Obra pela rota Master-only do backend. */
export async function getMesaObra(id: string): Promise<{
  mesa: MesaObraDados
  situacao: MesaObraSituacao
}> {
  const res = (await pb.send('/backend/v1/obras/mesa/' + encodeURIComponent(id), {
    method: 'GET',
  })) as { mesa: MesaObraDados; situacao: MesaObraSituacao }
  return res
}

/** Mapeia o resultado da consulta para o estado que a página renderiza. */
export async function loadMesaObra(id: string): Promise<MesaObraEstado> {
  try {
    const { mesa, situacao } = await getMesaObra(id)
    return { kind: 'dados', dados: mesa, situacao }
  } catch (err: unknown) {
    const status = (err as { status?: number } | null)?.status
    if (status === 404) return { kind: 'nao_encontrada' }
    return { kind: 'indisponivel' }
  }
}
