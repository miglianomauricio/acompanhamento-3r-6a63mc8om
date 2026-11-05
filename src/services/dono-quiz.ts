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

export const DONO_QUIZ_RESULT_TITLE = 'O Índice de Donodependência é:'
export const DONO_QUIZ_RESULT_INTRO = ''
export const DONO_QUIZ_RESULT_DISCLAIMER =
  'Esta é uma experiência inicial de autopercepção, não um diagnóstico conclusivo.'

// Rótulo do único número exibido ao participante (decisão: os nomes das 3
// dimensões/sabotadores NUNCA aparecem para o participante — nem na tela
// final, nem no e-mail; as pontuações por dimensão ficam só no painel).
export const DONO_QUIZ_INDICE_LABEL = 'Índice de Donodependência'

// Faixas do Índice (cortes fixos em terços) com os textos EXATOS aprovados
// pelo usuário — usados verbatim na tela final e no e-mail da devolutiva.
export interface DonoQuizIndiceFaixa {
  min: number
  max: number
  texto: string[]
  /** Rótulo do botão WhatsApp da faixa (abre https://wa.me/551138731953). */
  cta: string
}

// Textos EXATOS aprovados pelo usuário — usar VERBATIM. Cada faixa tem o
// rótulo do próprio botão WhatsApp; o número é o mesmo para as três.
export const DONO_QUIZ_WHATSAPP_NUMBER = '551138731953'
export const DONO_QUIZ_WHATSAPP_URL = 'https://wa.me/551138731953'

export const DONO_QUIZ_INDICE_FAIXAS: DonoQuizIndiceFaixa[] = [
  {
    min: 0,
    max: 33,
    texto: [
      'Suas respostas revelam um negócio que respira com autonomia — decisões que fluem, operações que sustentam o dia a dia sem depender da presença constante do dono.',
      'Autonomia, porém, não é estado permanente: se cultiva todos os dias. E o próximo degrau é transformá-la em alta potência.',
      'Você se sente realmente livre? A metanoia pode ajudá-lo a conquistar a liberdade verdadeira na vida e nos negócios.',
    ],
    cta: 'conquiste a liberdade',
  },
  {
    min: 34,
    max: 66,
    texto: [
      'Suas respostas revelam um negócio que ainda carrega dependência — e isso tem um custo que aparece no dia a dia: decisões que esperam autorização, crescimento que não acontece.',
      'A dependência é um estado, precisa continuar assim?',
      'Se você deseja alcançar uma liberdade verdadeira na vida e nos negócios a metanoia tem um caminho consistente para essa transformação.',
    ],
    cta: 'caminho para liberdade',
  },
  {
    min: 67,
    max: 100,
    texto: [
      'Suas respostas revelam um negócio que depende do dono para quase tudo — e isso cobra um preço alto: liberdade, descanso e crescimento que avança apenas com a presença constante de quem lidera. Mas, não precisa continuar assim.',
      'Reconhecer esse quadro já é o primeiro passo da transformação.',
      'Para conquistar a liberdade na vida e nos negócios a metanoia propõe um caminho concreto de transformação.',
    ],
    cta: 'sua liberdade',
  },
]

/** Faixa do Índice de Donodependência: 0–33 baixo, 34–66 médio, 67–100 alto. */
export function getDonoQuizIndiceFaixa(indice: number): DonoQuizIndiceFaixa {
  const faixa = DONO_QUIZ_INDICE_FAIXAS.find((f) => indice >= f.min && indice <= f.max)
  return faixa || DONO_QUIZ_INDICE_FAIXAS[DONO_QUIZ_INDICE_FAIXAS.length - 1]
}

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

// Texto EXATO definido pelo usuário para a solicitação do nome (tela de contato)
export const DONO_QUIZ_NOME_LABEL = 'Seu nome'

export const DONO_QUIZ_PRIVACY_URL = '/politica-de-privacidade'

export interface DonoQuizStartResult {
  id: string
  status: string
}

export interface DonoQuizFinishResult {
  id: string
  /** Índice de Donodependência (0–100): média das 3 dimensões — ÚNICO número
   * exibido ao participante; por decisão, dimensões ficam só no painel. */
  indice: number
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
  canal_contato: 'whatsapp' | 'email' | string
  nome?: string
  contato: string
  email: string
  status_relacionamento: DonoQuizRelationshipStatus
  status_quiz: string
  desatencao: number
  desalinhamento: number
  desesperanca: number
  dimensoes_destaque: DonoQuizDimensao[]
  indice: number
  emails_enviados?: string[]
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
  nome?: string,
): Promise<DonoQuizContactResult> {
  return pb.send('/backend/v1/dono-quiz/contact', {
    method: 'POST',
    body: JSON.stringify({
      session_token: sessionToken,
      canal: whatsapp.trim() ? 'whatsapp' : 'email',
      nome: nome ? nome.trim() : '',
      contato: whatsapp.trim(),
      email: email.trim(),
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
