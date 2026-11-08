import pb from '@/lib/pocketbase/client'

// ---------------------------------------------------------------------------
// Balanço do Desafio — tipos e chamadas (ciclo educativo completo)
// ---------------------------------------------------------------------------

export type BalancoStatus =
  | 'rascunho'
  | 'coleta_em_andamento'
  | 'coleta_encerrada'
  | 'consolidacao_disponivel'
  | 'curadoria_em_andamento'
  | 'devolutiva_publicada'
  | 'cancelado'
  | 'arquivado'

export interface BalancoRecord {
  id: string
  company_id: string
  challenge_text: string
  transformation_pretendida: string
  ciclo: string
  period_start: string
  period_end: string
  status: BalancoStatus
  link_token: string
  instrument_version: number
  expand?: { company_id?: { name: string } }
  created?: string
}

export interface BalancoDimension {
  id: string
  title: string
  intention?: string
  order: number
}

export interface BalancoQuestion {
  id: string
  dimension_id: string
  audience: 'lider' | 'colaborador'
  kind: 'estruturada' | 'aberta'
  text: string
  order: number
}

export interface BalancoAnswer {
  id: string
  question_id: string
  text: string
  origin: string
  skipped: boolean
  followups: { text: string; origin: string; created: string }[]
  // enriquecido no backend / frontend
  question_text?: string
  dimension?: string
  audience?: string
  order?: number
}

export interface BalancoConsolidationPoint {
  texto: string
  tipo:
    | 'percepcao_relatada'
    | 'evidencia_apresentada'
    | 'interpretacao_sugerida'
    | 'informacao_desconhecida'
  refs: string[]
}

export interface BalancoConsolidation {
  resumo_participantes?: string
  distribuicao: {
    dimension_id: string
    dimension: string
    percepcao_lideres: string
    percepcao_colaboradores: string
    refs: string[]
  }[]
  secoes: {
    id: string
    titulo: string
    pontos: BalancoConsolidationPoint[]
  }[]
}

export type DevolutivaBlock =
  | { type: 'titulo'; text: string }
  | { type: 'subtitulo'; text: string }
  | { type: 'paragrafo'; text: string }
  | { type: 'negrito'; text: string }
  | { type: 'imagem'; url: string; caption?: string }
  | { type: 'grafico'; key: string; caption?: string }

export interface DevolutivaRecord {
  id: string
  balance_id: string
  blocks: DevolutivaBlock[]
  status: 'rascunho' | 'publicado'
  published_at: string
}

// --------------------------- API pública / líder ---------------------------

export async function balancoStart(params: {
  token?: string
  session_token?: string
  balance_id?: string
  display_name?: string
  celular?: string
}): Promise<{
  id: string
  status: string
  instrument_version: number
  progress: BalancoProgress | null
  closed?: boolean
}> {
  return pb.send('/backend/v1/balanco/start', {
    method: 'POST',
    body: params,
  }) as Promise<{
    id: string
    status: string
    instrument_version: number
    progress: BalancoProgress | null
    closed?: boolean
  }>
}
export interface BalancoProgress {
  items: { question_id: string; status: string; awaiting_followup: boolean; followups: number }[]
  done?: boolean
}

export interface BalancoPublicStateResponse {
  company_name?: string
  challenge_text?: string
  balance_status?: string
  colaborador_identificacao?: string
  participacao?: {
    id: string
    status: string
    progress: BalancoProgress | null
    instrument_version: number
    answers: BalancoAnswer[]
  } | null
  balances?: Array<{
    id: string
    challenge_text: string
    transformation_pretendida: string
    ciclo: string
    status: string
    instrument_version: number
    link_token: string
    counts: { total: number; concluidas: number }
    minha_participacao: {
      id: string
      status: string
      progress: BalancoProgress | null
      instrument_version: number
      answers: BalancoAnswer[]
    } | null
    devolutiva: any
  }>
}

export async function balancoState(params: {
  token?: string
  session_token?: string
  balance_id?: string
}): Promise<BalancoPublicStateResponse> {
  return pb.send('/backend/v1/balanco/state', {
    method: 'POST',
    body: params,
  }) as Promise<BalancoPublicStateResponse>
}

export async function balancoInteract(params: {
  token?: string
  session_token?: string
  balance_id?: string
  question_id?: string
  text: string
  skip?: boolean
  origin?: 'digitado' | 'ditado'
}) {
  return pb.send('/backend/v1/balanco/interact', { method: 'POST', body: params }) as Promise<{
    speech: string
    progress: BalancoProgress
    done: boolean
    status: string
  }>
}

export async function balancoFinish(params: {
  token?: string
  session_token?: string
  balance_id?: string
}) {
  return pb.send('/backend/v1/balanco/finish', { method: 'POST', body: params })
}

// --------------------------- API do educador ---------------------------

export async function balancoDraft(balanceId: string) {
  return pb.send('/backend/v1/balanco/draft', { method: 'POST', body: { balance_id: balanceId } })
}

export async function balancoActivate(balanceId: string) {
  return pb.send('/backend/v1/balanco/activate', {
    method: 'POST',
    body: { balance_id: balanceId },
  }) as Promise<{
    ok: boolean
    link_token: string
    instrument_version: number
  }>
}

export async function balancoConsolidate(balanceId: string) {
  return pb.send('/backend/v1/balanco/consolidate', {
    method: 'POST',
    body: { balance_id: balanceId },
  })
}

export async function balancoChat(
  balanceId: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
) {
  return pb.send('/backend/v1/balanco/chat', {
    method: 'POST',
    body: { balance_id: balanceId, messages },
  }) as Promise<{
    speech: string
  }>
}

export async function balancoPublish(balanceId: string) {
  return pb.send('/backend/v1/balanco/publish', { method: 'POST', body: { balance_id: balanceId } })
}

// --------------------------- CRUD direto (regras de API) ---------------------------

export async function getBalancos() {
  return pb
    .collection('challenge_balances')
    .getFullList({ sort: '-created', expand: 'company_id' }) as Promise<BalancoRecord[]>
}

export async function getBalanco(id: string) {
  return pb
    .collection('challenge_balances')
    .getOne(id, { expand: 'company_id' }) as Promise<BalancoRecord>
}

export async function createBalanco(data: {
  company_id: string
  challenge_text: string
  ciclo: string
  period_start?: string
  period_end?: string
  status?: string
}) {
  return pb.collection('challenge_balances').create({
    status: 'rascunho',
    ...data,
  }) as Promise<BalancoRecord>
}

export async function updateBalanco(id: string, data: Partial<BalancoRecord>) {
  return pb.collection('challenge_balances').update(id, data) as Promise<BalancoRecord>
}

export async function getBalancoDimensions(balanceId: string) {
  return pb.collection('challenge_dimensions').getFullList({
    filter: `balance_id = "${balanceId}"`,
    sort: 'order',
  }) as Promise<BalancoDimension[]>
}

export async function getBalancoQuestions(balanceId: string) {
  return pb.collection('challenge_questions').getFullList({
    filter: `balance_id = "${balanceId}"`,
    sort: 'order',
  }) as Promise<BalancoQuestion[]>
}

export async function createBalancoDimension(balanceId: string, title: string, order: number) {
  return pb.collection('challenge_dimensions').create({ balance_id: balanceId, title, order })
}

export async function updateBalancoDimension(id: string, data: { title?: string; order?: number }) {
  return pb.collection('challenge_dimensions').update(id, data)
}

export async function deleteBalancoDimension(id: string) {
  return pb.collection('challenge_dimensions').delete(id)
}

export async function createBalancoQuestion(data: {
  balance_id: string
  dimension_id: string
  audience: 'lider' | 'colaborador'
  kind: 'estruturada' | 'aberta'
  text: string
  order: number
}) {
  return pb.collection('challenge_questions').create(data)
}

export async function updateBalancoQuestion(
  id: string,
  data: { text?: string; kind?: string; order?: number },
) {
  return pb.collection('challenge_questions').update(id, data)
}

export async function deleteBalancoQuestion(id: string) {
  return pb.collection('challenge_questions').delete(id)
}

export interface BalancoParticipationRecord {
  id: string
  balance_id: string
  perspective: 'lider' | 'colaborador'
  display_name: string
  session_token: string
  leader_participant_id: string
  status: string
  instrument_version: number
  progress: string
  created: string
}

export async function getBalancoParticipations(balanceId: string) {
  return pb.collection('challenge_participations').getFullList({
    filter: `balance_id = "${balanceId}"`,
    sort: 'created',
  }) as Promise<BalancoParticipationRecord[]>
}

export async function getBalancoAnswers(balanceId: string) {
  // respostas através das participações do balanço (rastreabilidade na curadoria)
  const participations = await getBalancoParticipations(balanceId)
  if (participations.length === 0) return [] as BalancoAnswer[]
  const filter = participations.map((p) => `participation_id = "${p.id}"`).join(' || ')
  const answers = (await pb.collection('challenge_answers').getFullList({
    filter,
    sort: 'created',
  })) as unknown as (BalancoAnswer & { participation_id: string })[]
  const questions = await getBalancoQuestions(balanceId)
  const dims = await getBalancoDimensions(balanceId)
  const qMap = new Map(questions.map((q) => [q.id, q]))
  const dimMap = new Map(dims.map((d) => [d.id, d.title]))
  return answers.map((a) => {
    const q = qMap.get(a.question_id)
    return {
      ...a,
      question_text: q?.text || '',
      audience: q?.audience || '',
      dimension: q ? dimMap.get(q.dimension_id) || '' : '',
    }
  })
}

export async function getBalancoConsolidations(balanceId: string) {
  return pb.collection('challenge_consolidations').getFullList({
    filter: `balance_id = "${balanceId}"`,
    sort: '-version',
  }) as Promise<{ id: string; version: number; data: string; content: string; created: string }[]>
}

export async function getBalancoDevolutiva(balanceId: string) {
  const list = (await pb.collection('challenge_devolutivas').getFullList({
    filter: `balance_id = "${balanceId}"`,
  })) as unknown as DevolutivaRecord[]
  if (list.length === 0) return null
  const first = list[0]
  return { ...first, blocks: parseBlocks(first.blocks) }
}

function parseBlocks(raw: unknown): DevolutivaBlock[] {
  if (Array.isArray(raw)) return raw as DevolutivaBlock[]
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export async function saveBalancoDevolutiva(
  balanceId: string,
  blocks: DevolutivaBlock[],
  current: DevolutivaRecord | null,
) {
  if (current) {
    return pb.collection('challenge_devolutivas').update(current.id, { blocks })
  }
  return pb
    .collection('challenge_devolutivas')
    .create({ balance_id: balanceId, blocks, status: 'rascunho' })
}

// --------------------------- notas privadas do educador ---------------------------

export interface BalancoNote {
  id: string
  balance_id: string
  content: string
  updated: string
}

export async function getBalancoNote(balanceId: string): Promise<BalancoNote | null> {
  const list = (await pb.collection('challenge_notes').getFullList({
    filter: `balance_id = "${balanceId}"`,
  })) as unknown as BalancoNote[]
  return list[0] || null
}

export async function saveBalancoNote(
  balanceId: string,
  content: string,
  current: BalancoNote | null,
) {
  if (current) return pb.collection('challenge_notes').update(current.id, { content })
  return pb.collection('challenge_notes').create({ balance_id: balanceId, content })
}

// --------------------------- utilidades ---------------------------

export const BALANCO_STATUS_LABEL: Record<BalancoStatus, string> = {
  rascunho: 'Rascunho',
  coleta_em_andamento: 'Coleta em andamento',
  coleta_encerrada: 'Coleta encerrada',
  consolidacao_disponivel: 'Consolidação disponível',
  curadoria_em_andamento: 'Curadoria em andamento',
  devolutiva_publicada: 'Devolutiva publicada',
  cancelado: 'Cancelado',
  arquivado: 'Arquivado',
}

export async function deleteBalanco(balanceId: string): Promise<{ ok: boolean }> {
  return pb.send('/backend/v1/balanco/delete', {
    method: 'POST',
    body: { balance_id: balanceId },
  })
}

export async function duplicateBalanco(
  balanceId: string,
): Promise<{ ok: boolean; new_balance_id: string }> {
  return pb.send('/backend/v1/balanco/duplicate', {
    method: 'POST',
    body: { balance_id: balanceId },
  })
}

export async function archiveBalanco(
  balanceId: string,
  unarchive = false,
): Promise<{ ok: boolean; status: string }> {
  return pb.send('/backend/v1/balanco/archive', {
    method: 'POST',
    body: { balance_id: balanceId, unarchive },
  })
}

export async function unarchiveBalanco(
  balanceId: string,
): Promise<{ ok: boolean; status: string }> {
  return archiveBalanco(balanceId, true)
}

export async function cancelBalanco(balanceId: string): Promise<{ ok: boolean; status: string }> {
  return pb.send('/backend/v1/balanco/cancel', {
    method: 'POST',
    body: { balance_id: balanceId },
  })
}

export interface BalancoInviteItem {
  id?: string
  name: string
  celular?: string
  status?: 'aguardando' | 'em_andamento' | 'concluido' | 'correspondencia_pendente'
  matched_participation_id?: string
  match_confirmed?: boolean
  notes?: string
  created?: string
  updated?: string
}

export async function saveBalancoInvites(
  balanceId: string,
  invites: BalancoInviteItem[],
  deleteMissing = false,
) {
  return pb.send('/backend/v1/balanco/save-invites', {
    method: 'POST',
    body: {
      balance_id: balanceId,
      invites,
      delete_missing: deleteMissing,
    },
  })
}

export async function matchBalancoInvite(
  inviteId: string,
  participationId?: string,
  action: 'confirm' | 'unmatch' = 'confirm',
) {
  return pb.send('/backend/v1/balanco/match-invite', {
    method: 'POST',
    body: {
      invite_id: inviteId,
      participation_id: participationId,
      action,
    },
  })
}

export function balancoPublicLink(linkToken: string): string {
  const base = typeof window !== 'undefined' ? window.location.origin : ''
  return `${base}/balanco/${linkToken}`
}
