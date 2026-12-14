/**
 * CompanhIA MVP 0.1 — serviço do Universo de Relações simplificado.
 * Reutiliza os cadastros existentes (35 pessoas = participants, 35 obras =
 * companies; vínculos = person_companies). Toda leitura e toda gravação passam
 * pela ÚNICA rota protegida no backend (POST /backend/v1/universo/acao, hook
 * universo_relacoes.js), que só responde ao papel Master. Campos vazios chegam
 * como "" e são renderizados como "—" nas páginas — nunca inventados.
 */

import pb from '@/lib/pocketbase/client'

/** Uma pessoa na Mesa Pessoas (listagem) — participants. */
export interface PessoaLista {
  id: string
  name: string
  email: string
  celular: string
  situacao: 'ativo' | 'inativo'
  /** Obra do vínculo ativo (primeira, com "+N" quando houver mais). */
  obra_id: string
  obra_nome: string
  obras_extras: number
  papel: string
}

/** Uma obra na Mesa Obras (listagem) — companies. */
export interface ObraLista {
  id: string
  name: string
  responsavel: string
  /** Qtde de vínculos ativos (person_companies com fim_em vazio). */
  pessoas_ativas: number
  situacao: 'ativa' | 'inativa'
}

export type ResultadoAcao = { ok: boolean; erro?: string } | Record<string, unknown>

/** Resposta genérica da rota única. */
interface RespostaUnica {
  ok: boolean
  erro?: string
  [k: string]: unknown
}

/** Chama a rota única do backend com uma ação e seu payload. */
async function acao(tipo: string, dados: Record<string, unknown> = {}): Promise<RespostaUnica> {
  return (await pb.send('/backend/v1/universo/acao', {
    method: 'POST',
    body: JSON.stringify({ tipo, ...dados }),
  })) as RespostaUnica
}

export interface ParamsPessoas {
  busca?: string
  page?: number
  perPage?: number
}

/** Mesa Pessoas: listagem alfabética, busca por nome/e-mail/celular (parcial, sem acento, server-side). */
export async function listarPessoasMvp(
  params: ParamsPessoas,
): Promise<{
  items: PessoaLista[]
  totalItems: number
  totalPages: number
  page: number
  ok: boolean
}> {
  const r = await acao('listar_pessoas', {
    busca: params.busca || '',
    page: params.page || 1,
    perPage: params.perPage || 25,
  })
  if (!r.ok) throw new Error(r.erro || 'Erro ao listar pessoas')
  return {
    items: (r.items as PessoaLista[]) || [],
    totalItems: (r.totalItems as number) || 0,
    totalPages: (r.totalPages as number) || 1,
    page: (r.page as number) || 1,
    ok: true,
  }
}

export interface ParamsObras {
  busca?: string
  page?: number
  perPage?: number
}

/** Mesa Obras: listagem alfabética, busca por nome, contagem de vínculos ativos. */
export async function listarObrasMvp(
  params: ParamsObras,
): Promise<{
  items: ObraLista[]
  totalItems: number
  totalPages: number
  page: number
  ok: boolean
}> {
  const r = await acao('listar_obras', {
    busca: params.busca || '',
    page: params.page || 1,
    perPage: params.perPage || 25,
  })
  if (!r.ok) throw new Error(r.erro || 'Erro ao listar obras')
  return {
    items: (r.items as ObraLista[]) || [],
    totalItems: (r.totalItems as number) || 0,
    totalPages: (r.totalPages as number) || 1,
    page: (r.page as number) || 1,
    ok: true,
  }
}

/** Visão geral: os dois números (totais de pessoas e de obras). */
export async function totaisVisaoGeral(): Promise<{ pessoas: number; obras: number }> {
  const r = await acao('totais')
  if (!r.ok) throw new Error(r.erro || 'Erro ao obter totais')
  return { pessoas: (r.pessoas as number) || 0, obras: (r.obras as number) || 0 }
}

/** Cadastro de pessoa (participants): apenas o modelo de dados do MVP. */
export interface DadosPessoa {
  nome: string
  email?: string
  celular?: string
  papel?: string
  processo?: string
  educador?: string
  situacao?: 'ativo' | 'inativo'
  anotacoes?: string
}

/** Cadastra uma pessoa. Retorna { id } quando a gravação persistiu. */
export async function criarPessoa(d: DadosPessoa): Promise<{ id: string }> {
  const r = await acao('criar_pessoa', d as unknown as Record<string, unknown>)
  if (!r.ok) throw new Error(r.erro || 'Erro ao cadastrar pessoa')
  return { id: (r.id as string) || '' }
}

/** Cadastro de obra (companies): apenas o modelo de dados do MVP. */
export interface DadosObra {
  nome: string
  segmento?: string
  cidade?: string
  responsavel?: string
  situacao?: 'ativa' | 'inativa'
  anotacoes?: string
}

/** Cadastra uma obra. Retorna { id } quando a gravação persistiu. */
export async function criarObra(d: DadosObra): Promise<{ id: string }> {
  const r = await acao('criar_obra', d as unknown as Record<string, unknown>)
  if (!r.ok) throw new Error(r.erro || 'Erro ao cadastrar obra')
  return { id: (r.id as string) || '' }
}

/** Ficha da Pessoa: a pessoa + seus vínculos ativos com obras. */
export interface VinculoPessoa {
  id: string
  obra_id: string
  obra_nome: string
  papel: string
  inicio_em: string
}

export interface FichaPessoa {
  id: string
  nome: string
  email: string
  celular: string
  processo: string
  educador: string
  situacao: 'ativo' | 'inativo'
  anotacoes: string
  vinculos: VinculoPessoa[]
}

/** Ficha da Pessoa — rota única, ação 'obter_pessoa'. */
export async function obterPessoa(id: string): Promise<FichaPessoa> {
  const r = await acao('obter_pessoa', { id })
  if (!r.ok) throw new Error(r.erro || 'Erro ao carregar a pessoa')
  const ficha = r.ficha as FichaPessoa | undefined
  if (!ficha) throw new Error('Pessoa não encontrada')
  return ficha
}

/** Ficha da Obra: a obra + pessoas com vínculo ativo. */
export interface PessoaVinculada {
  vinculo_id: string
  pessoa_id: string
  nome: string
  papel: string
  inicio_em: string
}

export interface FichaObra {
  id: string
  nome: string
  segmento: string
  cidade: string
  responsavel: string
  situacao: 'ativa' | 'inativa'
  anotacoes: string
  pessoas: PessoaVinculada[]
}

/** Ficha da Obra — rota única, ação 'obter_obra'. */
export async function obterObra(id: string): Promise<FichaObra> {
  const r = await acao('obter_obra', { id })
  if (!r.ok) throw new Error(r.erro || 'Erro ao carregar a obra')
  const ficha = r.ficha as FichaObra | undefined
  if (!ficha) throw new Error('Obra não encontrada')
  return ficha
}

/** Resultado da busca de pessoas para o fluxo "Adicionar pessoas". */
export interface PessoaCandidata {
  id: string
  name: string
  email: string
  celular: string
  situacao: 'ativo' | 'inativo'
  /** Vínculo ATIVO nesta obra — presente quando já vinculada (caixa desabilitada). */
  vinculo_ativo: { vinculo_id: string; papel: string } | null
}

/** Busca pessoas para vincular a uma obra (Aba 1 do fluxo), marcando as já vinculadas. */
export async function buscarPessoasParaObra(
  obraId: string,
  busca: string,
): Promise<PessoaCandidata[]> {
  const r = await acao('buscar_pessoas_obra', { obra_id: obraId, busca: busca || '' })
  if (!r.ok) throw new Error(r.erro || 'Erro ao buscar pessoas')
  return (r.items as PessoaCandidata[]) || []
}

/** Vincula pessoas existentes a uma obra (papel e início por pessoa). */
export async function vincularPessoas(
  obraId: string,
  vinculos: { pessoa_id: string; papel: string; inicio_em: string }[],
): Promise<void> {
  const r = await acao('vincular_pessoas', { obra_id: obraId, vinculos })
  if (!r.ok) throw new Error(r.erro || 'Erro ao vincular pessoas')
}

/** Cadastra pessoa E vínculo na MESMA operação (Aba 2 do fluxo). */
export async function criarPessoaEVincular(
  obraId: string,
  pessoa: { nome: string; email?: string; celular?: string; papel?: string; inicio_em: string },
): Promise<void> {
  const r = await acao('criar_pessoa_vinculo', { obra_id: obraId, ...pessoa })
  if (!r.ok) throw new Error(r.erro || 'Erro ao cadastrar e vincular pessoa')
}

/** Desvincula: preenche fim_em e NUNCA apaga físico. */
export async function desvincularVinculo(vinculoId: string): Promise<void> {
  const r = await acao('desvincular', { vinculo_id: vinculoId })
  if (!r.ok) throw new Error(r.erro || 'Erro ao desvincular')
}

/** Atualiza as anotações (texto longo único) da pessoa ou da obra. */
export async function atualizarAnotacoes(
  tipo: 'pessoa' | 'obra',
  id: string,
  anotacoes: string,
): Promise<void> {
  const r = await acao('atualizar_anotacoes', { tipo, id, anotacoes })
  if (!r.ok) throw new Error(r.erro || 'Erro ao salvar anotações')
}
