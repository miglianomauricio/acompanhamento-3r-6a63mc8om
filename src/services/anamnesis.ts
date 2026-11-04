import pb from '@/lib/pocketbase/client'

export interface SourceRef {
  type: 'message' | 'anexo' | 'audio'
  id: string
  autor?: string
  timestamp?: string
  trecho?: string
  arquivo?: string
  origem?: string
}

export interface SynthesisSection {
  title: string
  texto: string
  source_refs: SourceRef[]
}

export interface SynthesisVersion {
  version_number: number
  generated_at: string
  adjustment_notes?: string | null
  sections: {
    meu_negocio: SynthesisSection
    quando_funciona_bem: SynthesisSection
    desafio_atual: SynthesisSection
    quero_construir: SynthesisSection
    valeu_a_pena: SynthesisSection
    desejo_construir?: SynthesisSection
    espero_da_metanoia?: SynthesisSection
  }
}

export interface AnamnesisSession {
  id: string
  participant_id: string
  program_id: string
  user_id?: string
  status: 'em_andamento' | 'aguardando_validacao' | 'validada' | 'cancelada'
  coverage_internal?: any
  /** Estados das 7 perguntas do Raio-X guiado (migration 188). */
  question_states?: any[]
  /** Marca se o percurso das 7 perguntas do modo guiado foi concluído (migration 0189). */
  completed_guided?: boolean
  synthesis_versions?: SynthesisVersion[]
  confirmed_version?: number
  validated_at?: string
  audio_consent_at?: string
  created: string
  updated: string
  expand?: {
    participant_id?: any
    program_id?: any
  }
}

export interface AnamnesisMessage {
  id: string
  session_id: string
  participant_id: string
  author: 'participante' | 'inteligencia'
  text?: string
  origin: 'digitado' | 'ditado' | 'transcrito' | 'sistema'
  corrected_text?: string
  audio_file?: string
  audio_duration?: number
  transcription_status: 'nao_aplica' | 'pendente' | 'concluida' | 'falha'
  transcription_raw?: string
  transcription_error?: string
  attachments?: string[]
  metadata?: any
  created: string
  updated: string
}

export interface PointAContent {
  sections: {
    meu_momento: {
      title: string
      texto: string
      source_refs: SourceRef[]
    }
    atencao: {
      title: string
      texto: string
      source_refs: SourceRef[]
    }
    quero_construir: {
      title: string
      texto: string
      source_refs: SourceRef[]
    }
    valeu_a_pena: {
      title: string
      texto: string
      source_refs: SourceRef[]
    }
  }
}

export interface PointARecord {
  id: string
  participant_id: string
  program_id: string
  session_id?: string
  content: PointAContent
  versao: number
  vigente: boolean
  origem: 'inicial' | 'correcao'
  correcao_de?: string
  registrado_em: string
  created: string
  updated: string
}

// Ponto B: fotografia temporal do momento futuro imaginado
// (visão de 2 anos + transformações prioritárias + conquistas desejadas)
// e expectativas da metanoia. Registro datado próprio, separado do Ponto A.
export interface PointBContent {
  sections: {
    visao_futuro: SynthesisSection
    transformacoes_prioritarias: SynthesisSection
    expectativas_metanoia: SynthesisSection
    conquistas_desejadas: SynthesisSection
  }
}

export interface PointBRecord {
  id: string
  participant_id: string
  program_id: string
  session_id?: string
  content: PointBContent
  versao: number
  vigente: boolean
  origem: 'inicial' | 'correcao'
  correcao_de?: string
  registrado_em: string
  created: string
  updated: string
}

// Chaves dos 4 territórios de cobertura da Porta 6 ampliada
export type DonoPorta6Territorio =
  | 'visao_futuro'
  | 'transformacoes_prioritarias'
  | 'expectativas_metanoia'
  | 'conquistas_desejadas'

export const PORTA6_TERRITORIOS: DonoPorta6Territorio[] = [
  'visao_futuro',
  'transformacoes_prioritarias',
  'expectativas_metanoia',
  'conquistas_desejadas',
]

/**
 * Busca a sessão de anamnese ativa ou mais recente de um participante e programa
 */
export async function getActiveAnamnesisSession(
  participantId: string,
  programId: string,
): Promise<AnamnesisSession | null> {
  try {
    const list = await pb.collection('anamnesis_sessions').getList<AnamnesisSession>(1, 1, {
      filter: `participant_id = "${participantId}" && program_id = "${programId}" && status != "cancelada"`,
      sort: '-created',
    })
    return list.items[0] || null
  } catch (err) {
    console.error('[getActiveAnamnesisSession]', err)
    return null
  }
}

/**
 * Cria ou recupera uma sessão de anamnese em andamento
 */
export async function resetAnamnesisForParticipant(
  participantId: string,
  programId?: string,
): Promise<{
  success: boolean
  participant_id: string
  cancelled_sessions: number
  point_a_deactivated: number
  point_b_deactivated: number
}> {
  return await pb.send('/backend/v1/anamnesis/reset', {
    method: 'POST',
    body: JSON.stringify({
      participant_id: participantId,
      program_id: programId,
    }),
  })
}

export async function getOrCreateAnamnesisSession(
  participantId: string,
  programId: string,
  userId?: string,
): Promise<AnamnesisSession> {
  const existing = await getActiveAnamnesisSession(participantId, programId)
  if (existing && existing.status !== 'cancelada') {
    return existing
  }

  const created = await pb.collection('anamnesis_sessions').create<AnamnesisSession>({
    participant_id: participantId,
    program_id: programId,
    user_id: userId || null,
    status: 'em_andamento',
    coverage_internal: {
      porta1: { nivel: 'essencial', estado: 'ausente', notas: '' },
      porta2: { nivel: 'essencial', estado: 'ausente', notas: '' },
      porta3: { nivel: 'relevante', estado: 'ausente', notas: '' },
      porta4: { nivel: 'relevante', estado: 'ausente', notas: '' },
      porta5: { nivel: 'essencial', estado: 'ausente', notas: '' },
      porta6: { nivel: 'essencial', estado: 'ausente', notas: '' },
    },
    synthesis_versions: [],
  })

  // Mensagem inicial de acolhimento do Conversador (Porta 1)
  await pb.collection('anamnesis_messages').create({
    session_id: created.id,
    participant_id: participantId,
    author: 'inteligencia',
    text: 'Para começar, me conte sobre o seu negócio. O que seria importante eu saber para começar a conhecê-lo?',
    origin: 'sistema',
    transcription_status: 'nao_aplica',
  })

  return created
}

/**
 * Registra consentimento para gravação e transcrição de áudio
 */
export async function saveAudioConsent(sessionId: string): Promise<void> {
  try {
    await pb.collection('anamnesis_sessions').update(sessionId, {
      audio_consent_at: new Date().toISOString(),
    })
  } catch (err) {
    console.error('[saveAudioConsent]', err)
  }
}

/**
 * Lista as mensagens de uma sessão de anamnese em ordem cronológica
 */
export async function getAnamnesisMessages(sessionId: string): Promise<AnamnesisMessage[]> {
  try {
    return await pb.collection('anamnesis_messages').getFullList<AnamnesisMessage>({
      filter: `session_id = "${sessionId}"`,
      sort: 'created',
    })
  } catch (err) {
    console.error('[getAnamnesisMessages]', err)
    return []
  }
}

/**
 * Envia mensagem do participante (texto, áudio ou anexos)
 */
export async function sendParticipantMessage(params: {
  sessionId: string
  participantId: string
  text?: string
  origin: 'digitado' | 'ditado' | 'transcrito'
  audioFile?: File | Blob
  audioDuration?: number
  attachments?: File[]
}): Promise<AnamnesisMessage> {
  const formData = new FormData()
  formData.append('session_id', params.sessionId)
  formData.append('participant_id', params.participantId)
  formData.append('author', 'participante')
  formData.append('origin', params.origin)
  if (params.text) formData.append('text', params.text)
  if (params.audioDuration) formData.append('audio_duration', String(params.audioDuration))

  if (params.audioFile) {
    formData.append('transcription_status', 'pendente')
    const filename = `audio_${Date.now()}.${params.audioFile.type.includes('mp4') ? 'mp4' : 'webm'}`
    formData.append('audio_file', params.audioFile, filename)
  } else {
    formData.append('transcription_status', 'nao_aplica')
  }

  if (params.attachments && params.attachments.length > 0) {
    params.attachments.forEach((file) => {
      formData.append('attachments', file)
    })
  }

  const record = await pb.collection('anamnesis_messages').create<AnamnesisMessage>(formData)
  return record
}

/**
 * Atualiza o texto corrigido pelo participante para uma mensagem transcrita
 */
export async function updateMessageCorrection(
  messageId: string,
  correctedText: string,
): Promise<AnamnesisMessage> {
  return await pb.collection('anamnesis_messages').update<AnamnesisMessage>(messageId, {
    corrected_text: correctedText,
  })
}

/**
 * Dispara transcrição STT para um áudio pendente
 */
export async function transcribeAudioMessage(messageId: string): Promise<{
  status: 'concluida' | 'falha'
  text?: string
  error?: string
  is_configured?: boolean
}> {
  try {
    const res = await pb.send<{
      status: 'concluida' | 'falha'
      text?: string
      error?: string
      is_configured?: boolean
    }>('/backend/v1/anamnesis/transcribe', {
      method: 'POST',
      body: JSON.stringify({ message_id: messageId }),
    })
    return res
  } catch (err: any) {
    console.error('[transcribeAudioMessage]', err)
    return {
      status: 'falha',
      error: err.message || 'Falha ao solicitar transcrição',
    }
  }
}

/**
 * Dispara a interação do Conversador (avaliação e próxima fala da IA)
 */
export async function requestConversadorSpeech(
  sessionId: string,
  messageId?: string,
  options?: {
    guided?: boolean
    skip?: boolean
    defer?: boolean
  },
): Promise<{
  message_id: string
  speech: string
  is_ready_for_synthesis: boolean
  created: string
  guided?: boolean
  question_states?: any[]
  all_traversed?: boolean
}> {
  return await pb.send('/backend/v1/anamnesis/interact', {
    method: 'POST',
    body: JSON.stringify({
      session_id: sessionId,
      message_id: messageId,
      guided: options?.guided !== false, // default true
      skip: options?.skip,
      defer: options?.defer,
    }),
  })
}

/**
 * Registra a conclusão do Raio-X guiado (encerramento alcançado) — a conclusão
 * NÃO exige síntese; a síntese passa a ser opcional e desacoplada. A sessão
 * permanece em_andamento: a síntese opcional pode ser gerada depois.
 */
export async function completeAnamnesisSession(sessionId: string): Promise<void> {
  try {
    await pb.collection('anamnesis_sessions').update(sessionId, {
      completed_guided: true,
    })
  } catch (err) {
    console.warn('[completeAnamnesisSession]', err)
  }
}

/**
 * Solicita a geração da síntese da conversa (7 seções — inclui as seções do Ponto B)
 */
export async function requestSynthesis(
  sessionId: string,
  adjustmentNotes?: string,
): Promise<{
  version: SynthesisVersion
  total_versions: number
  status: string
}> {
  return await pb.send('/backend/v1/anamnesis/synthesize', {
    method: 'POST',
    body: JSON.stringify({ session_id: sessionId, adjustment_notes: adjustmentNotes }),
  })
}

/**
 * Valida a síntese e cria/atualiza o Ponto A e o Ponto B (registros datados próprios,
 * independentes: o Ponto A nunca é alterado pelo Ponto B)
 */
export async function validateSynthesisAndCreatePointA(params: {
  sessionId: string
  versionNumber: number
  confirmedContent?: any
}): Promise<{
  success: boolean
  point_a_id: string
  point_b_id: string
  versao: number
  ponto_b_versao: number
  origem: string
  registrado_em: string
  vigente: boolean
  content: PointAContent
  ponto_b_content: PointBContent
}> {
  return await pb.send('/backend/v1/anamnesis/validate', {
    method: 'POST',
    body: JSON.stringify({
      session_id: params.sessionId,
      version_number: params.versionNumber,
      confirmed_content: params.confirmedContent,
    }),
  })
}

/**
 * Busca o Ponto A vigente de um participante para um programa
 */
export async function getVigentePointA(
  participantId: string,
  programId: string,
): Promise<PointARecord | null> {
  try {
    const list = await pb.collection('point_a').getList<PointARecord>(1, 1, {
      filter: `participant_id = "${participantId}" && program_id = "${programId}" && vigente = true`,
      sort: '-versao',
    })
    return list.items[0] || null
  } catch (err) {
    console.error('[getVigentePointA]', err)
    return null
  }
}

/**
 * Busca o Ponto B vigente de um participante para um programa
 */
export async function getVigentePointB(
  participantId: string,
  programId: string,
): Promise<PointBRecord | null> {
  try {
    const list = await pb.collection('point_b').getList<PointBRecord>(1, 1, {
      filter: `participant_id = "${participantId}" && program_id = "${programId}" && vigente = true`,
      sort: '-versao',
    })
    return list.items[0] || null
  } catch (err) {
    console.error('[getVigentePointB]', err)
    return null
  }
}

/**
 * Retorna todos os Point B (histórico de versões) de um participante
 */
export async function getPointBHistory(
  participantId: string,
  programId: string,
): Promise<PointBRecord[]> {
  try {
    return await pb.collection('point_b').getFullList<PointBRecord>({
      filter: `participant_id = "${participantId}" && program_id = "${programId}"`,
      sort: '-versao',
    })
  } catch (err) {
    console.error('[getPointBHistory]', err)
    return []
  }
}

/**
 * Retorna todos os Point A (histórico de versões) de um participante
 */
export async function getPointAHistory(
  participantId: string,
  programId: string,
): Promise<PointARecord[]> {
  try {
    return await pb.collection('point_a').getFullList<PointARecord>({
      filter: `participant_id = "${participantId}" && program_id = "${programId}"`,
      sort: '-versao',
    })
  } catch (err) {
    console.error('[getPointAHistory]', err)
    return []
  }
}
