import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Compass,
  Telescope,
  Calendar,
  Loader2,
  MessageSquare,
  FileText,
  Volume2,
  Bot,
  User,
  Radio,
  CheckCircle2,
  Hourglass,
  PenLine,
  CircleDashed,
} from 'lucide-react'
import { PointSectionBox } from '@/components/journey/PointADialog'
import {
  AnamnesisSession,
  AnamnesisMessage,
  PointARecord,
  PointBRecord,
  getActiveAnamnesisSession,
  getAnamnesisMessages,
  getVigentePointA,
  getVigentePointB,
  getPointAHistory,
  getPointBHistory,
} from '@/services/anamnesis'
import { findActiveAltaPotenciaLink, AltaPotenciaLinkInfo } from '@/services/alta-potencia-gate'
import { getParticipantPrograms } from '@/services/participant-programs'

export type RaioXStatus = 'nao_iniciado' | 'em_andamento' | 'aguardando_validacao' | 'concluido'

export interface RaioXData {
  loading: boolean
  eligible: AltaPotenciaLinkInfo | null
  status: RaioXStatus
  lastActivityAt: string | null
  session: AnamnesisSession | null
  messages: AnamnesisMessage[]
  pointA: PointARecord | null
  pointAHistory: PointARecord[]
  pointB: PointBRecord | null
  pointBHistory: PointBRecord[]
}

const EMPTY: RaioXData = {
  loading: true,
  eligible: null,
  status: 'nao_iniciado',
  lastActivityAt: null,
  session: null,
  messages: [],
  pointA: null,
  pointAHistory: [],
  pointB: null,
  pointBHistory: [],
}

/**
 * Carrega os dados do Raio-X (anamnese Alta Potência) de um participante:
 * vínculo ativo com o programa, sessão, mensagens, Ponto A e Ponto B.
 * Nada de coverage_internal é exposto — indicador interno nunca chega à UI.
 */
export function useRaioXData(participantId?: string): RaioXData {
  const [data, setData] = useState<RaioXData>(EMPTY)

  useEffect(() => {
    let cancelled = false
    if (!participantId) return

    const load = async () => {
      setData(EMPTY)
      try {
        const programs = await getParticipantPrograms(participantId)
        const link = findActiveAltaPotenciaLink(programs)
        if (!link.isEligible || !link.programId) {
          if (!cancelled) setData({ ...EMPTY, loading: false, eligible: null })
          return
        }

        const [session, pointA, pointAHistory, pointB, pointBHistory] = await Promise.all([
          getActiveAnamnesisSession(participantId, link.programId),
          getVigentePointA(participantId, link.programId),
          getPointAHistory(participantId, link.programId),
          getVigentePointB(participantId, link.programId),
          getPointBHistory(participantId, link.programId),
        ])

        const messages = session ? await getAnamnesisMessages(session.id) : []

        // Status do Raio-X a partir de evidências (sem camada interpretativa)
        let status: RaioXStatus = 'nao_iniciado'
        if (pointA?.vigente || session?.status === 'validada') {
          status = 'concluido'
        } else if (session?.status === 'aguardando_validacao') {
          status = 'aguardando_validacao'
        } else if (session && session.status === 'em_andamento') {
          status = 'em_andamento'
        }

        // Última atividade: maior entre sessão, última mensagem e registros datados
        const stamps = [
          session?.updated,
          messages.length ? messages[messages.length - 1].created : null,
          pointA?.registrado_em,
          pointB?.registrado_em,
        ].filter(Boolean) as string[]
        const lastActivityAt = stamps.length
          ? stamps.sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0]
          : null

        if (!cancelled) {
          setData({
            loading: false,
            eligible: link,
            status,
            lastActivityAt,
            session: session || null,
            messages,
            pointA: pointA || null,
            pointAHistory: pointAHistory || [],
            pointB: pointB || null,
            pointBHistory: pointBHistory || [],
          })
        }
      } catch (err) {
        console.error('[useRaioXData]', err)
        if (!cancelled) setData({ ...EMPTY, loading: false })
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [participantId])

  return data
}

const STATUS_CONFIG: Record<
  RaioXStatus,
  { label: string; badge: string; icon: React.ReactNode; hint: string }
> = {
  nao_iniciado: {
    label: 'Não iniciado',
    badge: 'bg-stone-100 text-stone-600 border-stone-300',
    icon: <CircleDashed className="w-4 h-4 text-stone-400" />,
    hint: 'Este cliente nunca abriu o Raio-X.',
  },
  em_andamento: {
    label: 'Em andamento',
    badge: 'bg-metanoia-orange-50 text-metanoia-orange-800 border-metanoia-orange-300',
    icon: <PenLine className="w-4 h-4 text-metanoia-orange-600" />,
    hint: 'A conversa com o Conversador está em curso.',
  },
  aguardando_validacao: {
    label: 'Aguardando validação',
    badge: 'bg-amber-50 text-amber-900 border-amber-300',
    icon: <Hourglass className="w-4 h-4 text-amber-600" />,
    hint: 'A síntese foi gerada e aguarda a validação do cliente.',
  },
  concluido: {
    label: 'Concluído',
    badge: 'bg-metanoia-green-50 text-metanoia-green-800 border-metanoia-green-300',
    icon: <CheckCircle2 className="w-4 h-4 text-metanoia-green-600" />,
    hint: 'Síntese validada pelo cliente e registros datados criados.',
  },
}

function formatDateBR(iso?: string | null): string {
  if (!iso) return 'Data não informada'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? 'Data não informada' : format(d, 'dd/MM/yyyy')
}

function VersionBadge({ versao }: { versao: number }) {
  if (!versao || versao <= 1) return null
  return (
    <Badge variant="outline" className="text-[10px] border-stone-300 text-stone-600 shrink-0">
      Versão {versao} (Correção)
    </Badge>
  )
}

/** Ordem canônica das 7 seções da síntese (renderização condicional p/ sínteses antigas). */
const SYNTHESIS_ORDER = [
  'meu_negocio',
  'quando_funciona_bem',
  'desafio_atual',
  'quero_construir',
  'valeu_a_pena',
  'desejo_construir',
  'espero_da_metanoia',
] as const

/**
 * Aba "Raio-X" do Diário do cliente — visão do educador.
 * Apresenta apenas evidências: status, sínteses datadas e a conversa completa.
 * Sem diagnóstico automático.
 */
export function RaioXTab({ participant, data }: { participant: any; data: RaioXData }) {
  const {
    status,
    lastActivityAt,
    session,
    messages,
    pointA,
    pointB,
    pointAHistory,
    pointBHistory,
  } = data

  // Síntese exibida: validada quando concluído; senão a última gerada (evidência
  // do que aguarda validação). Sínteses antigas (pré-v0.0.173) simplesmente não
  // têm as seções 6 e 7 — renderização condicional.
  const synthesis =
    session?.synthesis_versions && session.synthesis_versions.length > 0
      ? session.synthesis_versions.find((v) => v.version_number === session.confirmed_version) ||
        session.synthesis_versions[session.synthesis_versions.length - 1]
      : null

  const cfg = STATUS_CONFIG[status]

  return (
    <div className="space-y-6">
      {/* (a) Status do Raio-X */}
      <Card className="border-stone-200">
        <CardHeader className="bg-stone-50/80 border-b border-stone-100 py-3.5 px-6">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="font-serif font-bold text-lg text-stone-900 flex items-center gap-2">
              <Compass className="w-5 h-5 text-metanoia-orange-500" />
              Status do Raio-X
            </span>
            <Badge
              variant="outline"
              className={`text-xs font-semibold flex items-center gap-1.5 ${cfg.badge}`}
            >
              {cfg.icon}
              {cfg.label}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="p-4 text-xs sm:text-sm text-stone-600 space-y-1">
          <p>{cfg.hint}</p>
          <p className="flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-stone-400" />
            Última atividade:{' '}
            <span className="font-semibold text-stone-800">{formatDateBR(lastActivityAt)}</span>
            {messages.length > 0 && (
              <span className="text-stone-400">· {messages.length} mensagens na conversa</span>
            )}
          </p>
        </CardContent>
      </Card>

      {/* (b) Sínteses datadas — Ponto A e Ponto B separados */}
      {(synthesis || pointA || pointB) && (
        <div className="space-y-4">
          {synthesis && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-serif font-bold text-sm text-stone-900 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-metanoia-orange-500" />
                  Síntese &quot;Meu Ponto de Partida&quot;
                </span>
                <div className="flex items-center gap-2">
                  <VersionBadge versao={synthesis.version_number} />
                  <span className="text-xs text-stone-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-stone-400" />
                    {status === 'concluido'
                      ? `Validada em ${formatDateBR(session?.validated_at)}`
                      : `Gerada em ${formatDateBR(synthesis.generated_at)}`}
                  </span>
                </div>
              </div>
              {SYNTHESIS_ORDER.map((key) => {
                const section = (synthesis.sections as any)?.[key]
                if (!section) return null
                return (
                  <PointSectionBox key={key} title={section.title || key} texto={section.texto} />
                )
              })}
            </section>
          )}

          {pointA && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-serif font-bold text-sm text-stone-900 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-metanoia-orange-500" />
                  Ponto A — fotografia do presente
                </span>
                <div className="flex items-center gap-2">
                  <VersionBadge versao={pointA.versao} />
                  <span className="text-xs text-stone-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-stone-400" />
                    Registrado em {formatDateBR(pointA.registrado_em)}
                  </span>
                </div>
              </div>
              {pointAHistory.length > 1 && (
                <p className="text-[11px] text-stone-500 px-3 py-2 rounded-lg bg-stone-100/80 border border-stone-200">
                  Histórico:{' '}
                  {pointAHistory
                    .slice()
                    .sort((a, b) => a.versao - b.versao)
                    .map((h) => `v${h.versao} — ${formatDateBR(h.registrado_em)}`)
                    .join(' · ')}
                </p>
              )}
              <PointSectionBox
                title={pointA.content?.sections?.meu_momento?.title || 'MEU MOMENTO'}
                texto={pointA.content?.sections?.meu_momento?.texto}
              />
              <PointSectionBox
                title={
                  pointA.content?.sections?.atencao?.title || 'O QUE MAIS MERECE MINHA ATENÇÃO'
                }
                texto={pointA.content?.sections?.atencao?.texto}
                tone="orange"
              />
              <PointSectionBox
                title={pointA.content?.sections?.quero_construir?.title || 'O QUE QUERO CONSTRUIR'}
                texto={pointA.content?.sections?.quero_construir?.texto}
              />
              <PointSectionBox
                title={
                  pointA.content?.sections?.valeu_a_pena?.title ||
                  'VOU SABER QUE VALEU A PENA QUANDO...'
                }
                texto={pointA.content?.sections?.valeu_a_pena?.texto}
                tone="emerald"
              />
            </section>
          )}

          {pointB && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-serif font-bold text-sm text-stone-900 flex items-center gap-1.5">
                  <Telescope className="w-4 h-4 text-metanoia-orange-500" />
                  Ponto B — futuro imaginado, expectativas e conquistas
                </span>
                <div className="flex items-center gap-2">
                  <VersionBadge versao={pointB.versao} />
                  <span className="text-xs text-stone-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-stone-400" />
                    Registrado em {formatDateBR(pointB.registrado_em)}
                  </span>
                </div>
              </div>
              {pointBHistory.length > 1 && (
                <p className="text-[11px] text-stone-500 px-3 py-2 rounded-lg bg-stone-100/80 border border-stone-200">
                  Histórico:{' '}
                  {pointBHistory
                    .slice()
                    .sort((a, b) => a.versao - b.versao)
                    .map((h) => `v${h.versao} — ${formatDateBR(h.registrado_em)}`)
                    .join(' · ')}
                </p>
              )}
              {(
                [
                  'visao_futuro',
                  'transformacoes_prioritarias',
                  'expectativas_metanoia',
                  'conquistas_desejadas',
                ] as const
              ).map((key, idx) => {
                const section = pointB.content?.sections?.[key]
                if (!section) return null
                return (
                  <PointSectionBox
                    key={key}
                    title={section.title || key}
                    texto={section.texto}
                    tone={idx === 1 ? 'orange' : idx === 2 ? 'emerald' : 'stone'}
                  />
                )
              })}
            </section>
          )}
        </div>
      )}

      {/* (c) A conversa completa — ordem cronológica, autor, data, texto, áudios */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="font-serif font-bold text-sm text-stone-900 flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4 text-metanoia-orange-500" />
            A conversa completa
          </span>
          <span className="text-xs text-stone-500">{formatDateBR(session?.created)} em diante</span>
        </div>

        {data.loading ? (
          <div className="flex items-center justify-center py-10 text-muted-foreground">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Carregando Raio-X...
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-10 text-muted-foreground bg-stone-50/60 border rounded-xl border-dashed">
            <Compass className="w-10 h-10 mx-auto text-stone-300 mb-2" />
            <p className="font-medium">
              {status === 'nao_iniciado'
                ? 'Este cliente ainda não iniciou o Raio-X.'
                : 'Nenhuma mensagem registrada nesta sessão.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => {
              const isParticipant = msg.author === 'participante'
              const hasAudio = Boolean(msg.audio_file)
              const audioUrl = hasAudio
                ? `${import.meta.env.VITE_POCKETBASE_URL}/api/files/anamnesis_messages/${msg.id}/${msg.audio_file}`
                : null
              return (
                <div
                  key={msg.id}
                  className={`flex ${isParticipant ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[90%] sm:max-w-[80%] rounded-2xl p-4 space-y-2 shadow-2xs border ${
                      isParticipant
                        ? 'bg-stone-900 text-white border-stone-800'
                        : 'bg-white text-stone-900 border-stone-200/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] opacity-80 flex-wrap">
                      <span className="font-semibold flex items-center gap-1.5">
                        {isParticipant ? (
                          <User className="w-3 h-3" />
                        ) : (
                          <Bot className="w-3 h-3 text-metanoia-orange-400" />
                        )}
                        {isParticipant
                          ? participant?.name || 'Participante'
                          : 'Conversador Metanoia'}
                      </span>
                      <span>{format(new Date(msg.created), 'dd/MM/yyyy HH:mm')}</span>
                    </div>

                    {/* Origem da fala (digitado/ditado/transcrito/sistema) */}
                    <div>
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          isParticipant
                            ? 'border-white/25 text-stone-300'
                            : 'border-stone-300 text-stone-500'
                        }`}
                      >
                        {msg.origin === 'ditado'
                          ? 'Ditado'
                          : msg.origin === 'transcrito'
                            ? 'Transcrito de áudio'
                            : msg.origin === 'digitado'
                              ? 'Digitado'
                              : 'Sistema'}
                      </Badge>
                    </div>

                    {/* Player do áudio original + transcrição */}
                    {audioUrl && (
                      <div className="space-y-1.5 pt-1">
                        <audio controls src={audioUrl} className="w-full h-8" />
                        <a
                          href={audioUrl}
                          target="_blank"
                          rel="noreferrer"
                          className={`inline-flex items-center gap-1 text-[11px] underline ${
                            isParticipant ? 'text-stone-300' : 'text-stone-500'
                          }`}
                        >
                          <Volume2 className="w-3 h-3" /> Abrir áudio original
                        </a>
                        {msg.transcription_status === 'pendente' && (
                          <p className="flex items-center gap-1 text-[11px] text-metanoia-orange-400">
                            <Loader2 className="w-3 h-3 animate-spin" /> Transcrevendo áudio...
                          </p>
                        )}
                        {msg.transcription_status === 'falha' && (
                          <div className="p-2 rounded bg-stone-800/60 border border-stone-700 text-[11px] text-stone-300 space-y-1">
                            <p className="text-amber-300 font-medium">
                              Áudio original preservado com segurança.
                            </p>
                            <p className="text-[10px] text-stone-400">
                              {msg.transcription_error?.includes('OPENAI_API_KEY')
                                ? 'Transcrição automática indisponível no momento (serviço STT não configurado). O áudio permanece salvo para consulta.'
                                : msg.transcription_error ||
                                  'Falha na transcrição automática. Áudio preservado.'}
                            </p>
                          </div>
                        )}
                        {msg.transcription_status === 'nao_aplica' && (
                          <p className="text-[10px] text-stone-400 italic">
                            Áudio original gravado e preservado.
                          </p>
                        )}
                        {msg.transcription_status === 'concluida' && msg.transcription_raw && (
                          <p
                            className={`text-[11px] italic flex items-start gap-1 ${
                              isParticipant ? 'text-stone-300' : 'text-stone-500'
                            }`}
                          >
                            <Radio className="w-3 h-3 mt-0.5 shrink-0" />
                            <span>
                              <span className="font-semibold not-italic">Transcrição: </span>
                              {msg.transcription_raw}
                            </span>
                          </p>
                        )}
                      </div>
                    )}

                    {/* Texto efetivo da mensagem (correção do participante tem prioridade) */}
                    {(msg.corrected_text || msg.text) && (
                      <p className="text-sm leading-relaxed whitespace-pre-wrap">
                        {msg.corrected_text || msg.text}
                      </p>
                    )}
                    {msg.corrected_text && msg.text && msg.corrected_text !== msg.text && (
                      <p
                        className={`text-[10px] italic ${
                          isParticipant ? 'text-stone-400' : 'text-stone-400'
                        }`}
                      >
                        Texto original: {msg.text}
                      </p>
                    )}

                    {/* Anexos da mensagem */}
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {msg.attachments.map((file, i) => (
                          <a
                            key={i}
                            href={`${import.meta.env.VITE_POCKETBASE_URL}/api/files/anamnesis_messages/${msg.id}/${file}`}
                            target="_blank"
                            rel="noreferrer"
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] ${
                              isParticipant
                                ? 'bg-white/10 text-stone-200 hover:bg-white/20'
                                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                            }`}
                          >
                            <FileText className="w-3 h-3" />
                            <span className="truncate max-w-[140px]">{file}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
