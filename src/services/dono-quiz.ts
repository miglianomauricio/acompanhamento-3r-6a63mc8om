import pb from '@/lib/pocketbase/client'

/**
 * Quiz público Donodependência — instrumento fechado (9 afirmativas).
 *
 * As afirmativas e as dimensões são fixas no código (instrumento fechado).
 * A pontuação é calculada SOMENTE no backend (fonte autoritativa).
 * A página pública NUNCA fala com o banco: tudo via /backend/v1/dono-quiz*.
 */

export interface DonoQuizItem {
  n: number
  afirmativa: string
  dimensao: 'desatencao' | 'desalinhamento' | 'desesperanca'
}

// Ordem e conteúdo VERBATIM do instrumento (decisão do usuário: todas as
// afirmativas DIRETAS — concordar = mais donodependência).
export const DONO_QUIZ_ITEMS: DonoQuizItem[] = [
  {
    n: 1,
    afirmativa: 'Decido de bate-pronto tão logo surjam os problemas.',
    dimensao: 'desatencao',
  },
  {
    n: 2,
    afirmativa: 'Para obter resultados, os fins justificam os meios.',
    dimensao: 'desalinhamento',
  },
  {
    n: 3,
    afirmativa: 'Tenho sempre muito mais a fazer do que tempo disponível.',
    dimensao: 'desesperanca',
  },
  {
    n: 4,
    afirmativa:
      'Faço o que precisa ser feito, sem me preocupar com possíveis incômodos que isso possa gerar.',
    dimensao: 'desatencao',
  },
  {
    n: 5,
    afirmativa: 'Nem todas as queixas e reclamações eu costumo levar em consideração.',
    dimensao: 'desalinhamento',
  },
  {
    n: 6,
    afirmativa: 'Perco a motivação quando os resultados ficam abaixo das previsões.',
    dimensao: 'desesperanca',
  },
  {
    n: 7,
    afirmativa: 'Mantenho atenção ao cliente até que o negócio seja fechado.',
    dimensao: 'desatencao',
  },
  {
    n: 8,
    afirmativa:
      'Faço uso de canais informais de comunicação para saber o que realmente se passa na empresa.',
    dimensao: 'desalinhamento',
  },
  {
    n: 9,
    afirmativa: 'Eu me sinto impotente diante de um mercado altamente competitivo e predatório.',
    dimensao: 'desesperanca',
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

// Título e parágrafos de abertura da tela de encerramento — texto EXATO
// aprovado pelo usuário (mantidos WhatsApp, e-mail e consentimento como estão).
export const DONO_QUIZ_CONTACT_TITLE = 'O próximo passo é desenvolver a autonomia do seu time.'
export const DONO_QUIZ_CONTACT_INTRO_PARAGRAPHS = [
  'Suas respostas revelam pistas sobre comportamentos que podem estar tornando seu negócio dependente de você.',
  'Que tal aprofundar essa descoberta?',
  'Converse com nossos educadores e descubra caminhos para construir uma liderança de alta potência.',
]
export const DONO_QUIZ_CONTACT_QUESTION =
  'Quer conhecer mais sobre a Donodependência e o diagnóstico da metanoia?'

// Texto EXATO definido pelo usuário para a solicitação de e-mail (apenas cadastro)
export const DONO_QUIZ_EMAIL_LABEL =
  'Forneça seu e-mail para receber a conclusão do seu Índice de Donodependência'

// Texto EXATO do campo de celular (mantido como o usuário definiu)
export const DONO_QUIZ_WHATSAPP_HINT =
  'Caso queira que nossa equipe entre em contato com você para aprofundar essa conversa.'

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
  canal_contato: 'whatsapp'
  contato: string
  email: string
  status_relacionamento: DonoQuizRelationshipStatus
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

/** Envia as 9 respostas; o BACKEND calcula e devolve a pontuação (fonte autoritativa). */
export function finishDonoQuiz(
  sessionToken: string,
  respostas: number[],
): Promise<DonoQuizFinishResult> {
  return pb.send('/backend/v1/dono-quiz/finish', {
    method: 'POST',
    body: JSON.stringify({ session_token: sessionToken, respostas }),
    headers: { 'Content-Type': 'application/json' },
  }) as Promise<DonoQuizFinishResult>
}

/**
 * Registra contato + consentimento (idempotente por sessão).
 * WhatsApp é o canal de contato; o e-mail é apenas cadastro (o envio da
 * devolutiva por e-mail fica para depois — por ora só coleta e armazena).
 */
export function submitDonoQuizContact(
  sessionToken: string,
  whatsapp: string,
  email: string,
): Promise<DonoQuizContactResult> {
  return pb.send('/backend/v1/dono-quiz/contact', {
    method: 'POST',
    body: JSON.stringify({
      session_token: sessionToken,
      canal: 'whatsapp',
      contato: whatsapp,
      email,
      consentimento: true,
    }),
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
