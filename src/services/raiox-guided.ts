// Constantes e textos verbatim do Raio-X guiado (documento de especificação aprovado).
// Núcleo metodológico: 7 perguntas, liberdade de expressão, possibilidade de pular.
import pb from '@/lib/pocketbase/client'
import { AnamnesisSession, AnamnesisMessage } from '@/services/anamnesis'

export type RaioXQuestionStatus = 'nao_iniciada' | 'respondida' | 'pulada' | 'adiada'

export interface RaioXQuestionState {
  questionId: string
  status: RaioXQuestionStatus
  answeredAt?: string
  /** Resposta original declarada pelo participante (texto ou transcrição). */
  texto?: string
  /** Verdadeiro enquanto a IA aguarda a resposta à única pergunta complementar. */
  awaitingComplemento?: boolean
}

export interface RaioXQuestion {
  id: string
  parte: 1 | 2 | 3
  parteTitulo: string
  texto: string
}

export const RAIOX_QUESTIONS: RaioXQuestion[] = [
  {
    id: 'q1',
    parte: 1,
    parteTitulo: 'Reconhecendo o momento atual — Ponto A',
    texto:
      'Como você reconhece que seu negócio está indo bem? Quais são os indicadores mais importantes do seu negócio?',
  },
  {
    id: 'q2',
    parte: 1,
    parteTitulo: 'Reconhecendo o momento atual — Ponto A',
    texto: 'Qual é o principal problema que seu negócio resolve para seus clientes?',
  },
  {
    id: 'q3',
    parte: 1,
    parteTitulo: 'Reconhecendo o momento atual — Ponto A',
    texto: 'Quais são os principais desafios ou gargalos do seu negócio atualmente?',
  },
  {
    id: 'q4',
    parte: 2,
    parteTitulo: 'O futuro que queremos construir — Ponto B',
    texto:
      'Imagine seu negócio vivendo um momento extraordinário daqui a dois anos. O que estará diferente?',
  },
  {
    id: 'q5',
    parte: 2,
    parteTitulo: 'O futuro que queremos construir — Ponto B',
    texto: 'O que você mais gostaria de transformar na realidade atual do seu negócio?',
  },
  {
    id: 'q6',
    parte: 3,
    parteTitulo: 'Expectativas sobre a jornada metanoia',
    texto: 'O que você espera construir com o apoio da metanoia ao longo do Alta Potência?',
  },
  {
    id: 'q7',
    parte: 3,
    parteTitulo: 'Expectativas sobre a jornada metanoia',
    texto: 'Ao final desta jornada, quais conquistas você gostaria de celebrar?',
  },
]

export const RAIOX_SKIP_BUTTON_LABEL = 'Prefiro responder depois'

export function raioxOpeningText(name: string): string {
  return `Olá, ${name}!
Que bom ter você conosco no metanoia Alta Potência!
Antes de começarmos nossa jornada, queremos conhecer um pouco mais sobre você, seu negócio e aquilo que deseja construir.
Preparamos algumas perguntas para essa primeira conversa.
Você pode responder escrevendo, ditando ou enviando áudios, como preferir.
Não existem respostas certas ou erradas. E, se alguma pergunta não fizer sentido agora, você pode deixá-la para depois.
Vamos começar?`
}

export const RAIOX_CLOSING_TEXT = `Obrigado por compartilhar um pouco sobre você e seu negócio!
Essa primeira conversa nos ajuda a conhecer seu momento atual e aquilo que você deseja construir.
Vamos guardar essas percepções como um ponto de partida.
Ao longo da jornada, teremos oportunidades de olhar novamente para elas e reconhecer o que está mudando.
Nos vemos em breve no Alta Potência!`

// Acolhimentos curtos, sem elogios automáticos nem interpretações (diretriz da seção 8).
const RAIOX_ACKNOWLEDGMENTS = [
  'Obrigado por compartilhar! Vamos à próxima.',
  'Registrado. Obrigado! Vamos à próxima.',
  'Anotado, obrigado. Vamos à próxima.',
]

export function raioxAcknowledgment(index: number): string {
  return RAIOX_ACKNOWLEDGMENTS[index % RAIOX_ACKNOWLEDGMENTS.length]
}

export const RAIOX_DEFERRED_ACK = 'Sem problema! Podemos deixar essa para depois. Vamos seguir.'

// Expressões naturais de adiamento/pulo reconhecidas como "prefiro responder depois".
const RAIOX_SKIP_PHRASES =
  /(não sei|nao sei|não pensei|nao pensei|prefiro não|prefiro nao|prefiro responder depois|vamos para a próxima|vamos para a proxima|depois eu respondo|deixa pra depois|deixa para depois)/i

export function isRaioXSkipPhrase(text: string): boolean {
  const t = (text || '').trim()
  return t.length > 0 && t.length <= 120 && RAIOX_SKIP_PHRASES.test(t)
}

export function initRaioXStates(): RaioXQuestionState[] {
  return RAIOX_QUESTIONS.map((q) => ({ questionId: q.id, status: 'nao_iniciada' as const }))
}

const STORAGE_PREFIX = 'raiox_states_'

function statesKey(sessionId: string) {
  return `${STORAGE_PREFIX}${sessionId}`
}

export function loadRaioXStates(sessionId: string): RaioXQuestionState[] | null {
  try {
    const raw = localStorage.getItem(statesKey(sessionId))
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length === RAIOX_QUESTIONS.length) return parsed
    }
  } catch {
    /* ignora e tenta o banco */
  }

  // Retomada pelo banco é feita em ensureRaioXStates (leitura assíncrona do SDK).
  return null
}

export function saveRaioXStatesLocal(sessionId: string, states: RaioXQuestionState[]) {
  try {
    localStorage.setItem(statesKey(sessionId), JSON.stringify(states))
  } catch {
    /* noop */
  }
}

/**
 * Persiste os estados das perguntas na sessão (campo question_states, adicionado por migration)
 * e localmente como garantia. Nunca lança: estados são andamento, nunca cobrança.
 */
export async function persistRaioXStates(
  session: AnamnesisSession,
  states: RaioXQuestionState[],
): Promise<void> {
  saveRaioXStatesLocal(session.id, states)
  try {
    await pb.collection('anamnesis_sessions').update(session.id, { question_states: states })
  } catch (err) {
    // Campo pode não existir em instâncias antigas; o localStorage cobre a retomada.
    console.warn('[raiox] não foi possível persistir estados na sessão', err)
  }
}

/**
 * Garante estados atuais: banco (retomada em outro dispositivo) > localStorage > zerado.
 */
export async function ensureRaioXStates(session: AnamnesisSession): Promise<RaioXQuestionState[]> {
  try {
    const fresh = await pb.collection('anamnesis_sessions').getOne(session.id)
    const fromSession = (fresh as any)?.question_states
    if (Array.isArray(fromSession) && fromSession.length === RAIOX_QUESTIONS.length) {
      saveRaioXStatesLocal(session.id, fromSession as RaioXQuestionState[])
      return fromSession as RaioXQuestionState[]
    }
  } catch {
    /* sessão indisponível; segue para local */
  }
  const local = loadRaioXStates(session.id)
  if (local) return local
  return initRaioXStates()
}

/**
 * Registra a fala do anfitrião (pergunta/acolhimento/encerramento) no histórico.
 * Best-effort: se as regras não permitirem criar mensagem de IA pelo cliente,
 * a fala permanece visível apenas localmente e o fluxo segue.
 */
export async function saveRaioXHostMessage(
  sessionId: string,
  participantId: string,
  text: string,
): Promise<AnamnesisMessage> {
  const local: AnamnesisMessage = {
    id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    session_id: sessionId,
    participant_id: participantId,
    author: 'inteligencia',
    text,
    origin: 'sistema',
    transcription_status: 'nao_aplica',
    created: new Date().toISOString(),
    updated: new Date().toISOString(),
  }
  try {
    const rec = await pb.collection('anamnesis_messages').create({
      session_id: sessionId,
      participant_id: participantId,
      author: 'inteligencia',
      text,
      origin: 'sistema',
      transcription_status: 'nao_aplica',
      metadata: { guided: true },
    })
    return {
      ...local,
      id: (rec as any).id,
      created: (rec as any).created || local.created,
      updated: (rec as any).updated || local.updated,
    }
  } catch (err) {
    console.warn('[raiox] fala do anfitrião mantida apenas localmente', err)
    return local
  }
}

export function raioxProgress(states: RaioXQuestionState[]): number {
  return states.filter((s) => s.status !== 'nao_iniciada').length
}

export function raioxFirstPendingIndex(states: RaioXQuestionState[]): number {
  const idx = states.findIndex((s) => s.status === 'nao_iniciada')
  return idx === -1 ? RAIOX_QUESTIONS.length : idx
}

export function raioxAllTraversed(states: RaioXQuestionState[]): boolean {
  return states.every((s) => s.status !== 'nao_iniciada')
}
