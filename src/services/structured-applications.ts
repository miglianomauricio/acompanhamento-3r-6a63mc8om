import pb from '@/lib/pocketbase/client'
import { extractFieldErrors } from '@/lib/pocketbase/errors'
import type { StructuredInstrumentMeta } from '@/services/structured-surveys'

// Bloco 2 — Aplicações por Obra (Pesquisas Estruturadas).
// Distintas do instrumento: Obra + instrumento + versão congelada + ciclo/período.

export type StructuredApplicationStatus = 'rascunho' | 'coleta_aberta' | 'encerrada'

export const APPLICATION_STATUS_LABELS: Record<StructuredApplicationStatus, string> = {
  rascunho: 'Rascunho',
  coleta_aberta: 'Coleta aberta',
  encerrada: 'Encerrada',
}

export interface StructuredApplicationRecord {
  id: string
  instrument_id: string
  instrument_version: number
  company_id: string
  title: string
  ciclo_periodo: string
  status: StructuredApplicationStatus
  access_token: string
  invite_message: string
  opened_at: string
  closed_at: string
  created: string
  updated: string
  // Enriquecido no frontend (não vem do banco)
  company_name?: string
  instrument_title?: string
  participations_count?: number
  answers_count?: number
}

export interface PublicApplicationState {
  application_id: string
  title: string
  ciclo_periodo: string
  company_name: string
  instrument_title: string
  welcome_text: string
  sections: Array<{
    title: string
    order: number
    questions: Array<{
      text: string
      complementary_text: string
      answer_type: string
      required: boolean
      order: number
      options: Array<{ text: string; order: number }>
    }>
  }>
}

const PUBLIC_BASE = '/backend/v1/structured'

function toApplication(r: any): StructuredApplicationRecord {
  return {
    id: r.id,
    instrument_id: r.instrument_id ?? '',
    instrument_version: r.instrument_version ?? 0,
    company_id: r.company_id ?? '',
    title: r.title ?? '',
    ciclo_periodo: r.ciclo_periodo ?? '',
    status: r.status ?? 'rascunho',
    access_token: r.access_token ?? '',
    invite_message: r.invite_message ?? '',
    opened_at: r.opened_at ?? '',
    closed_at: r.closed_at ?? '',
    created: r.created,
    updated: r.updated,
  }
}

/** Lista aplicações (educador) com nome da Obra e do instrumento enriquecidos. */
export async function listApplications(): Promise<StructuredApplicationRecord[]> {
  const list = await pb.collection('structured_applications').getFullList({
    sort: '-updated',
    expand: 'company_id,instrument_id',
  })
  const apps = list.map(toApplication)
  for (const app of apps) {
    const exp: any = list.find((r: any) => r.id === app.id)
    app.company_name = exp?.expand?.company_id?.name ?? ''
    app.instrument_title = exp?.expand?.instrument_id?.title ?? ''
  }
  // Contagens para o cartão (Bloco 2: painel detalhado fica no Bloco 3)
  try {
    const participations = await pb.collection('structured_participations').getFullList()
    const answers = await pb.collection('structured_answers').getFullList()
    for (const app of apps) {
      app.participations_count = participations.filter(
        (p: any) => p.application_id === app.id,
      ).length
      const partIds = new Set(
        participations.filter((p: any) => p.application_id === app.id).map((p: any) => p.id),
      )
      app.answers_count = answers.filter((a: any) => partIds.has(a.participation_id)).length
    }
  } catch {
    // contagens são decorativas
  }
  return apps
}

export async function listApplicationsByCompany(
  companyId: string,
): Promise<StructuredApplicationRecord[]> {
  const all = await listApplications()
  return all.filter((a) => a.company_id === companyId)
}

export interface CreateApplicationPayload {
  instrument_id: string
  company_id: string
  title: string
  ciclo_periodo: string
}

export async function createApplication(
  payload: CreateApplicationPayload,
): Promise<{ id: string }> {
  const rec = await pb.collection('structured_applications').create({
    ...payload,
    status: 'rascunho',
    instrument_version: 0,
    created_by: pb.authStore.model?.id ?? '',
  })
  return { id: rec.id }
}

export async function updateApplication(
  id: string,
  patch: Partial<Pick<StructuredApplicationRecord, 'title' | 'ciclo_periodo' | 'invite_message'>>,
): Promise<void> {
  await pb.collection('structured_applications').update(id, patch)
}

/**
 * Inicia a coleta: gera token/link público e congela a versão do instrumento.
 * A versão usada passa a ser a publicada no momento da ativação.
 */
export async function openApplicationForCollection(id: string): Promise<{
  access_token: string
  instrument_version: number
}> {
  const appRec = (await pb.collection('structured_applications').getOne(id, {
    expand: 'instrument_id',
  })) as any
  const instrument = appRec?.expand?.instrument_id
  const version = instrument?.current_version ?? 0
  if (version < 1) {
    throw new Error('O instrumento precisa estar publicado (versão >= 1) antes de ativar a coleta.')
  }
  const updated = await pb.collection('structured_applications').update(id, {
    status: 'coleta_aberta',
    instrument_version: version,
    access_token: 'sap_' + generateRandomHex(24),
    opened_at: new Date().toISOString(),
    invite_message:
      appRec.invite_message ||
      defaultInviteMessage(instrument.title ?? '', appRec.company_name ?? ''),
  })
  return { access_token: updated.access_token, instrument_version: updated.instrument_version }
}

export async function closeApplication(id: string): Promise<void> {
  await pb.collection('structured_applications').update(id, {
    status: 'encerrada',
    closed_at: new Date().toISOString(),
  })
}

export async function reopenApplication(id: string): Promise<void> {
  await pb.collection('structured_applications').update(id, {
    status: 'coleta_aberta',
    closed_at: '',
  })
}

/** Reabrir com novo token: link anterior deixa de valer (segurança). */
export async function regenerateAccessToken(id: string): Promise<string> {
  const updated = await pb.collection('structured_applications').update(id, {
    access_token: 'sap_' + generateRandomHex(24),
  })
  return updated.access_token
}

/**
 * Exclusão segura: aplicações com participações NÃO são excluídas (histórico
 * preservado); somente encerramento é permitido nesse caso.
 */
export async function deleteApplication(id: string): Promise<void> {
  const parts = await pb
    .collection('structured_participations')
    .getFullList({ filter: `application_id = "${id}"` })
  if (parts.length > 0) {
    throw new Error(
      'Esta aplicação possui participações com respostas. Encerre a coleta em vez de excluir — o histórico fica preservado.',
    )
  }
  await pb.collection('structured_applications').delete(id)
}

/** Mensagem de convite padrão (editável pelo educador). */
export function defaultInviteMessage(instrumentTitle: string, companyName: string): string {
  return (
    `Olá!\n\n` +
    `Convidamos você a participar da pesquisa "${instrumentTitle}" da Obra ${companyName || '—'}.\n` +
    `São poucos minutos, respondendo por texto ou áudio, no momento que preferir.\n\n` +
    `Acesse pelo link: {link}\n\n` +
    `Abraço,\nEquipe Metanoia`
  )
}

export function buildPublicLink(accessToken: string): string {
  const base = `${window.location.origin}/p/pesquisa/${accessToken}`
  return base
}

export function buildInviteWithLink(inviteMessage: string, link: string): string {
  return inviteMessage.replace('{link}', link)
}

// ------------------------------------------------------ API pública (sem login)

export interface StartSessionResult {
  participation_id: string
  session_token: string
  completed: boolean
  resumed: boolean
}

export async function fetchPublicApplication(token: string): Promise<PublicApplicationState> {
  const res = await fetch(`${PUBLIC_BASE}/apply/${token}`)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error((body as any)?.error || 'Não foi possível abrir esta pesquisa.')
  }
  return res.json()
}

export async function startPublicSession(
  token: string,
  sessionToken?: string,
): Promise<StartSessionResult> {
  const res = await fetch(`${PUBLIC_BASE}/apply/${token}/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_token: sessionToken ?? '' }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error((body as any)?.error || 'Não foi possível iniciar a participação.')
  }
  return res.json()
}

export interface PublicAnswerView {
  id: string
  question_id: string
  question_order?: number
  value_text: string
  value_json: unknown
  has_audio: boolean
  audio_url: string | null
}

export async function fetchPublicSessionState(
  token: string,
  sessionToken: string,
): Promise<{ exists: boolean; completed?: boolean; answers: PublicAnswerView[] }> {
  const res = await fetch(
    `${PUBLIC_BASE}/apply/${token}/state?session_token=${encodeURIComponent(sessionToken)}`,
  )
  if (!res.ok) return { exists: false, answers: [] }
  return res.json()
}

export interface SaveAnswerPayload {
  session_token: string
  /** Ordem GLOBAL 1-based da pergunta na versão congelada (mesma da página pública). */
  question_order: number
  value_text?: string
  value_json?: unknown
  audio_file?: Blob
}

export async function savePublicAnswer(
  token: string,
  payload: SaveAnswerPayload,
): Promise<{ ok: boolean; answer_id: string }> {
  const form = new FormData()
  form.append('session_token', payload.session_token)
  form.append('question_order', String(payload.question_order))
  form.append('value_text', payload.value_text ?? '')
  if (payload.value_json != null) {
    form.append('value_json', JSON.stringify(payload.value_json))
  }
  if (payload.audio_file) {
    form.append('audio_file', payload.audio_file, 'resposta.webm')
  }
  const res = await fetch(`${PUBLIC_BASE}/apply/${token}/answers`, {
    method: 'POST',
    body: form,
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error((body as any)?.error || 'Não foi possível salvar a resposta.')
  }
  return res.json()
}

export async function completePublicSession(
  token: string,
  sessionToken: string,
): Promise<{ ok: boolean }> {
  const res = await fetch(`${PUBLIC_BASE}/apply/${token}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_token: sessionToken }),
  })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error((body as any)?.error || 'Não foi possível concluir a participação.')
  }
  return res.json()
}

/** URL do player de áudio da própria resposta (protegida pelo session_token). */
export function publicAnswerAudioUrl(
  answer: PublicAnswerView,
  sessionToken: string,
): string | null {
  if (!answer.has_audio || !answer.audio_url || !sessionToken) return null
  return `${pb.baseUrl}${answer.audio_url}?session_token=${encodeURIComponent(sessionToken)}`
}

export function generateRandomHex(bytes = 24): string {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export { extractFieldErrors }
export type { StructuredInstrumentMeta }
