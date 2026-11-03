import pb from '@/lib/pocketbase/client'

/**
 * Quiz público Donodependência — instrumento fechado (9 afirmativas).
 *
 * As afirmativas e as dimensões são fixas no código (instrumento fechado).
 * A pontuação é calculada SOMENTE no backend (fonte autoritativa).
 * A página pública NUNCA fala com o banco: tudo via /backend/v1/dono-quiz*.
 */

export const DONO_QUIZ_VERSION = 'v2'

export interface DonoQuizItem {
  n: number
  afirmativa: string
  dimensao: 'desatencao' | 'desalinhamento' | 'desesperanca'
  invertida: boolean
}

// Ordem e conteúdo VERBATIM do instrumento v2 (decisão do usuário: todas as
// afirmativas DIRETAS — concordar = mais donodependência). O campo `invertida`
// permanece na interface para leitura de participações legadas da v1.
// A tabela completa da v1 (com polaridades) vive no hook backend dono_quiz.js.
export const DONO_QUIZ_ITEMS: DonoQuizItem[] = [
  {
    n: 1,
    afirmativa: 'Decido de bate-pronto tão logo surjam os problemas.',
    dimensao: 'desatencao',
    invertida: false,
  },
  {
    n: 2,
    afirmativa: 'Para obter resultados, os fins justificam os meios.',
    dimensao: 'desalinhamento',
    invertida: false,
  },
  {
    n: 3,
    afirmativa: 'Tenho sempre muito mais a fazer do que tempo disponível.',
    dimensao: 'desesperanca',
    invertida: false,
  },
  {
    n: 4,
    afirmativa:
      'Faço o que precisa ser feito, sem me preocupar com possíveis incômodos que isso possa gerar.',
    dimensao: 'desatencao',
    invertida: false,
  },
  {
    n: 5,
    afirmativa: 'Nem todas as queixas e reclamações eu costumo levar em consideração.',
    dimensao: 'desalinhamento',
    invertida: false,
  },
  {
    n: 6,
    afirmativa: 'Perco a motivação quando os resultados ficam abaixo das previsões.',
    dimensao: 'desesperanca',
    invertida: false,
  },
  {
    n: 7,
    afirmativa: 'Mantenho atenção ao cliente até que o negócio seja fechado.',
    dimensao: 'desatencao',
    invertida: false,
  },
  {
    n: 8,
    afirmativa:
      'Faço uso de canais informais de comunicação para saber o que realmente se passa na empresa.',
    dimensao: 'desalinhamento',
    invertida: false,
  },
  {
    n: 9,
    afirmativa: 'Eu me sinto impotente diante de um mercado altamente competitivo e predatório.',
    dimensao: 'desesperanca',
    invertida: false,
  },
]

// Seis alternativas, EXATAMENTE nesta ordem (pontuação interna 1–6)
export const DONO_QUIZ_OPTIONS = [
  'Discordo plenamente',
  'Discordo muito',
  'Discordo um pouco',
  'Concordo um pouco',
  'Concordo muito',
  'Concordo plenamente',
] as const

export type DonoQuizDimensao = 'desatencao' | 'desalinhamento' | 'desesperanca'

export interface DonoQuizDimensionResult {
  key: DonoQuizDimensao
  label: string
  pontuacao: number
  normalizado: number
  devolutiva: string
  pergunta: string
}

export const DONO_QUIZ_DEVOLUTIVAS: Record<
  DonoQuizDimensao,
  { label: string; devolutiva: string; pergunta: string }
> = {
  desatencao: {
    label: 'Desatenção',
    devolutiva:
      'Talvez existam sinais importantes dos clientes, da equipe ou do próprio negócio que não estejam recebendo a atenção necessária.',
    pergunta: 'O que você pode estar deixando de perceber enquanto está ocupado resolvendo tudo?',
  },
  desalinhamento: {
    label: 'Desalinhamento',
    devolutiva:
      'Talvez decisões, informações e responsabilidades estejam concentradas demais em você, dificultando a autonomia da equipe.',
    pergunta:
      'Quantas decisões ainda precisam passar por você para que o negócio continue funcionando?',
  },
  desesperanca: {
    label: 'Desesperança',
    devolutiva:
      'Talvez as dificuldades estejam reduzindo sua confiança na capacidade de outras pessoas encontrarem soluções e sustentarem resultados.',
    pergunta:
      'O que sua equipe poderia aprender a resolver se você não precisasse intervir tão rapidamente?',
  },
}

export const DONO_QUIZ_RESULT_TITLE = 'O que pode estar alimentando a Donodependência?'
export const DONO_QUIZ_RESULT_INTRO =
  'Suas respostas oferecem algumas pistas sobre comportamentos que podem estar influenciando a autonomia da sua equipe e o desenvolvimento do seu negócio.'
export const DONO_QUIZ_RESULT_DISCLAIMER =
  'Esta é uma experiência inicial de autopercepção, não um diagnóstico conclusivo.'

export const DONO_QUIZ_CONTACT_TITLE = 'Quanto da sua empresa depende exclusivamente de você?'
export const DONO_QUIZ_CONTACT_INTRO =
  'Essas nove respostas são apenas o começo de uma descoberta. A Visão da Liderança pode ajudar você a aprofundar a compreensão dos comportamentos que favorecem ou dificultam o desenvolvimento do negócio e das pessoas.'
export const DONO_QUIZ_CONTACT_QUESTION =
  'Quer conhecer mais sobre a Donodependência e o diagnóstico da metanoia?'

export const DONO_QUIZ_PRIVACY_URL = '/politica-de-privacidade'

export interface DonoQuizStartResult {
  id: string
  status: string
}

export interface DonoQuizFinishResult {
  id: string
  desatencao: number
  desalinhamento: number
  desesperanca: number
  dimensoes_destaque: DonoQuizDimensao[]
  normalizado: Record<DonoQuizDimensao, number>
}

export interface DonoQuizContactResult {
  ok: boolean
  id: string
  ja_enviado?: boolean
}

export interface DonoQuizLead {
  id: string
  created: string
  data_consentimento: string
  canal_contato: 'whatsapp' | 'email'
  contato: string
  status_relacionamento: DonoQuizRelationshipStatus
  quiz_version: string
  status_quiz: string
  desatencao: number
  desalinhamento: number
  desesperanca: number
  dimensoes_destaque: DonoQuizDimensao[]
  utm_source: string
  utm_medium: string
  utm_campaign: string
}

export type DonoQuizRelationshipStatus =
  | 'novo_contato'
  | 'contato_iniciado'
  | 'conversa_realizada'
  | 'interesse_diagnostico'
  | 'sem_interesse'

export const DONO_RELATIONSHIP_STATUS_ORDER: DonoQuizRelationshipStatus[] = [
  'novo_contato',
  'contato_iniciado',
  'conversa_realizada',
  'interesse_diagnostico',
  'sem_interesse',
]

export const DONO_RELATIONSHIP_STATUS_LABEL: Record<DonoQuizRelationshipStatus, string> = {
  novo_contato: 'Novo contato',
  contato_iniciado: 'Contato iniciado',
  conversa_realizada: 'Conversa realizada',
  interesse_diagnostico: 'Interesse no diagnóstico',
  sem_interesse: 'Sem interesse',
}

export interface DonoQuizStats {
  total_participacoes: number
  iniciadas: number
  concluidas: number
  taxa_conclusao: number
  contatos_consentidos: number
  dimensoes_destaque: Record<DonoQuizDimensao, number>
  medias_dimensoes: Record<DonoQuizDimensao, number | null>
  utm: { source: string; participacoes: number; concluidas: number }[]
  evolucao: { mes: string; participacoes: number; concluidas: number; contatos: number }[]
}

export interface DonoQuizLeadsResponse {
  leads: DonoQuizLead[]
  stats: DonoQuizStats
}

/** Captura utm_source/utm_medium/utm_campaign da URL atual (uma vez, na entrada). */
export function captureDonoQuizUtm(): {
  utm_source: string
  utm_medium: string
  utm_campaign: string
} {
  if (typeof window === 'undefined') return { utm_source: '', utm_medium: '', utm_campaign: '' }
  const params = new URLSearchParams(window.location.search)
  const clamp = (v: string | null, max: number) => (v ? v.slice(0, max) : '')
  return {
    utm_source: clamp(params.get('utm_source'), 100),
    utm_medium: clamp(params.get('utm_medium'), 100),
    utm_campaign: clamp(params.get('utm_campaign'), 120),
  }
}

/** Cria (ou reusa, idempotente) a participação da sessão — status 'iniciada'. */
export function startDonoQuizSession(
  sessionToken: string,
  utm: { utm_source: string; utm_medium: string; utm_campaign: string },
): Promise<DonoQuizStartResult> {
  return pb.send('/backend/v1/dono-quiz/start', {
    method: 'POST',
    body: JSON.stringify({ session_token: sessionToken, ...utm }),
    headers: { 'Content-Type': 'application/json' },
  }) as Promise<DonoQuizStartResult>
}

/** Envia as 9 respostas + a versão do instrumento; o BACKEND calcula e devolve a pontuação (fonte autoritativa). */
export function finishDonoQuiz(
  sessionToken: string,
  respostas: number[],
  quizVersion: string = DONO_QUIZ_VERSION,
): Promise<DonoQuizFinishResult> {
  return pb.send('/backend/v1/dono-quiz/finish', {
    method: 'POST',
    body: JSON.stringify({ session_token: sessionToken, respostas, quiz_version: quizVersion }),
    headers: { 'Content-Type': 'application/json' },
  }) as Promise<DonoQuizFinishResult>
}

/** Registra contato + consentimento (idempotente por sessão). */
export function submitDonoQuizContact(
  sessionToken: string,
  canal: 'whatsapp' | 'email',
  contato: string,
): Promise<DonoQuizContactResult> {
  return pb.send('/backend/v1/dono-quiz/contact', {
    method: 'POST',
    body: JSON.stringify({ session_token: sessionToken, canal, contato, consentimento: true }),
    headers: { 'Content-Type': 'application/json' },
  }) as Promise<DonoQuizContactResult>
}

/** Painel: leads (só quem consentiu) + estatísticas de TODAS as participações. */
export function getDonoQuizLeads(): Promise<DonoQuizLeadsResponse> {
  return pb.send('/backend/v1/dono-quiz/leads', { method: 'GET' }) as Promise<DonoQuizLeadsResponse>
}

/** Painel: atualiza o status de relacionamento de um lead. */
export function updateDonoQuizLeadStatus(
  id: string,
  status_relacionamento: DonoQuizRelationshipStatus,
): Promise<{ ok: boolean; id: string; status_relacionamento: DonoQuizRelationshipStatus }> {
  return pb.send(`/backend/v1/dono-quiz/leads/${id}/status`, {
    method: 'POST',
    body: JSON.stringify({ status_relacionamento }),
    headers: { 'Content-Type': 'application/json' },
  }) as Promise<{ ok: boolean; id: string; status_relacionamento: DonoQuizRelationshipStatus }>
}
