import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  Calendar,
  Compass,
  MessageSquare,
  Sparkles,
  Target,
  Award,
  Telescope,
  HeartHandshake,
} from 'lucide-react'
import { format } from 'date-fns'
import {
  AnamnesisSession,
  PointARecord,
  PointBRecord,
  SynthesisSection,
} from '@/services/anamnesis'

interface PointADialogProps {
  pointA: PointARecord | null
  pointB?: PointBRecord | null
  pointBHistory?: PointBRecord[]
  session?: AnamnesisSession | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onRevisitConversation?: () => void
}

type SectionTone = 'stone' | 'orange' | 'emerald'

const TONE_CLASSES: Record<
  SectionTone,
  { box: string; title: string; text: string; icon: string }
> = {
  stone: {
    box: 'bg-stone-50 border border-stone-200/90',
    title: 'text-stone-900',
    text: 'text-stone-700',
    icon: 'text-metanoia-orange-500',
  },
  orange: {
    box: 'bg-metanoia-orange-50/70 border border-metanoia-orange-200/90',
    title: 'text-metanoia-orange-900',
    text: 'text-stone-800',
    icon: 'text-metanoia-orange-600',
  },
  emerald: {
    box: 'bg-emerald-50/60 border border-emerald-200/90',
    title: 'text-emerald-900',
    text: 'text-stone-800',
    icon: 'text-emerald-600',
  },
}

/** Caixa de uma seção de síntese/Ponto (verbatim, sem camada interpretativa). */
export function PointSectionBox({
  title,
  texto,
  tone = 'stone',
  icon,
}: {
  title: string
  texto?: string
  tone?: SectionTone
  icon?: React.ReactNode
}) {
  const c = TONE_CLASSES[tone]
  return (
    <div className={`p-4 rounded-xl space-y-1.5 shadow-2xs ${c.box}`}>
      <div
        className={`flex items-center gap-1.5 font-serif font-bold text-xs uppercase tracking-wider ${c.title}`}
      >
        {icon}
        <span>{title}</span>
      </div>
      <p className={`leading-relaxed whitespace-pre-wrap ${c.text}`}>
        {texto || 'Não identificado neste período.'}
      </p>
    </div>
  )
}

/** Ordem canônica das 7 seções da síntese "Meu Ponto de Partida". */
const SYNTHESIS_ORDER = [
  'meu_negocio',
  'quando_funciona_bem',
  'desafio_atual',
  'quero_construir',
  'valeu_a_pena',
  'desejo_construir',
  'espero_da_metanoia',
] as const

const SYNTHESIS_ICONS = [
  <Sparkles key="i0" className="w-3.5 h-3.5 text-metanoia-orange-500" />,
  <Sparkles key="i1" className="w-3.5 h-3.5 text-metanoia-orange-500" />,
  <Target key="i2" className="w-3.5 h-3.5 text-metanoia-orange-600" />,
  <Compass key="i3" className="w-3.5 h-3.5 text-metanoia-orange-500" />,
  <Award key="i4" className="w-3.5 h-3.5 text-emerald-600" />,
  <Telescope key="i5" className="w-3.5 h-3.5 text-metanoia-orange-600" />,
  <HeartHandshake key="i6" className="w-3.5 h-3.5 text-emerald-600" />,
]

function formatDateBR(iso?: string | null): string {
  if (!iso) return 'Data não informada'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? 'Data não informada' : format(d, 'dd/MM/yyyy')
}

/** Síntese confirmada pelo participante (ou a última gerada, como fallback de leitura). */
function getConfirmedSynthesis(session?: AnamnesisSession | null) {
  if (!session) return null
  const versions = session.synthesis_versions || []
  if (versions.length === 0) return null
  return (
    versions.find((v) => v.version_number === session.confirmed_version) ||
    versions[versions.length - 1]
  )
}

function VersionBadge({ versao }: { versao: number }) {
  if (versao <= 1) return null
  return (
    <Badge variant="outline" className="text-[10px] border-stone-300 text-stone-600 shrink-0">
      Versão {versao} (Correção)
    </Badge>
  )
}

export function PointADialog({
  pointA,
  pointB,
  pointBHistory = [],
  session,
  open,
  onOpenChange,
  onRevisitConversation,
}: PointADialogProps) {
  if (!pointA && !pointB && !session) return null

  const confirmed = getConfirmedSynthesis(session)
  const aSections = pointA?.content?.sections
  const bSections = pointB?.content?.sections

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl w-[95vw] p-0 overflow-hidden sm:rounded-2xl max-h-[92vh] flex flex-col">
        {/* Header com identidade Metanoia Alta Potência */}
        <DialogHeader className="p-6 pb-4 bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 text-white">
          <div className="flex items-center justify-between gap-2 pr-6">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-metanoia-orange-500 animate-pulse" />
              <span className="text-xs font-bold uppercase tracking-wider text-metanoia-orange-400">
                Ponto de Partida • Alta Potência
              </span>
            </div>
            {confirmed && (
              <Badge variant="outline" className="text-white/80 border-white/20 text-[10px]">
                Síntese versão {confirmed.version_number}
              </Badge>
            )}
          </div>

          <DialogTitle className="text-2xl font-serif font-bold text-white tracking-tight mt-1 flex items-center gap-2">
            <Compass className="w-6 h-6 text-metanoia-orange-500" />
            SEU PONTO DE PARTIDA
          </DialogTitle>

          <DialogDescription className="text-stone-300 text-xs sm:text-sm mt-0.5">
            Sua fotografia do presente e do futuro imaginado
          </DialogDescription>
        </DialogHeader>

        <div className="p-6 space-y-6 overflow-y-auto flex-1 text-xs sm:text-sm">
          {/* ============================================================
              SÍNTESE VALIDADA "Meu Ponto de Partida" — 7 seções.
              As 2 últimas (desejo_construir / espero_da_metanoia) só
              existem em sínteses geradas a partir da v0.0.173: renderização
              condicional para não quebrar sínteses antigas.
          ============================================================ */}
          {confirmed && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-serif font-bold text-sm text-stone-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-metanoia-orange-500" />
                  MEU PONTO DE PARTIDA (SÍNTESE)
                </span>
                <span className="text-xs text-stone-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-stone-400" />
                  Registrado em {formatDateBR(session?.validated_at)}
                </span>
              </div>
              {SYNTHESIS_ORDER.map((key, idx) => {
                const section: SynthesisSection | undefined = (confirmed.sections as any)?.[key]
                if (!section) return null
                return (
                  <PointSectionBox
                    key={key}
                    title={section.title || key}
                    texto={section.texto}
                    tone={idx === 2 ? 'orange' : idx === 4 ? 'emerald' : 'stone'}
                    icon={SYNTHESIS_ICONS[idx]}
                  />
                )
              })}
            </section>
          )}

          {/* ============================================================
              SEU PONTO A — registro datado próprio (fotografia do presente)
          ============================================================ */}
          {pointA && aSections && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-serif font-bold text-sm text-stone-900 flex items-center gap-1.5">
                  <Compass className="w-4 h-4 text-metanoia-orange-500" />
                  SEU PONTO A
                </span>
                <div className="flex items-center gap-2">
                  <VersionBadge versao={pointA.versao} />
                  <span className="text-xs text-stone-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-stone-400" />
                    Registrado em {formatDateBR(pointA.registrado_em)}
                  </span>
                </div>
              </div>
              <PointSectionBox
                title="MEU MOMENTO"
                texto={aSections.meu_momento?.texto}
                icon={<Sparkles className="w-3.5 h-3.5 text-metanoia-orange-500" />}
              />
              <PointSectionBox
                title="O QUE MAIS MERECE MINHA ATENÇÃO"
                texto={aSections.atencao?.texto}
                tone="orange"
                icon={<Target className="w-3.5 h-3.5 text-metanoia-orange-600" />}
              />
              <PointSectionBox
                title="O QUE QUERO CONSTRUIR"
                texto={aSections.quero_construir?.texto}
                icon={<Compass className="w-3.5 h-3.5 text-metanoia-orange-500" />}
              />
              <PointSectionBox
                title="VOU SABER QUE VALEU A PENA QUANDO..."
                texto={aSections.valeu_a_pena?.texto}
                tone="emerald"
                icon={<Award className="w-3.5 h-3.5 text-emerald-600" />}
              />
            </section>
          )}

          {/* ============================================================
              SEU PONTO B — registro datado próprio (futuro imaginado,
              expectativas e conquistas). Só existe a partir da v0.0.173.
          ============================================================ */}
          {pointB && bSections && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-serif font-bold text-sm text-stone-900 flex items-center gap-1.5">
                  <Telescope className="w-4 h-4 text-metanoia-orange-500" />
                  SEU PONTO B
                </span>
                <div className="flex items-center gap-2">
                  <VersionBadge versao={pointB.versao} />
                  <span className="text-xs text-stone-500 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-stone-400" />
                    Registrado em {formatDateBR(pointB.registrado_em)}
                  </span>
                </div>
              </div>

              {/* Histórico de versões datadas (quando houver mais de uma) */}
              {pointBHistory.length > 1 && (
                <div className="px-3 py-2 rounded-lg bg-stone-100/80 border border-stone-200 text-[11px] text-stone-600">
                  <span className="font-semibold text-stone-700">Histórico de versões: </span>
                  {pointBHistory
                    .slice()
                    .sort((a, b) => a.versao - b.versao)
                    .map((h, i) => (
                      <span key={h.id}>
                        {i > 0 && ' · '}v{h.versao} — {formatDateBR(h.registrado_em)}
                      </span>
                    ))}
                </div>
              )}

              {bSections.visao_futuro && (
                <PointSectionBox
                  title={bSections.visao_futuro.title || 'VISÃO DO FUTURO'}
                  texto={bSections.visao_futuro.texto}
                  icon={<Telescope className="w-3.5 h-3.5 text-metanoia-orange-600" />}
                />
              )}
              {bSections.transformacoes_prioritarias && (
                <PointSectionBox
                  title={
                    bSections.transformacoes_prioritarias.title ||
                    'O QUE MAIS GOSTARIA DE TRANSFORMAR'
                  }
                  texto={bSections.transformacoes_prioritarias.texto}
                  tone="orange"
                  icon={<Target className="w-3.5 h-3.5 text-metanoia-orange-600" />}
                />
              )}
              {bSections.expectativas_metanoia && (
                <PointSectionBox
                  title={bSections.expectativas_metanoia.title || 'O QUE ESPERO DA METANOIA'}
                  texto={bSections.expectativas_metanoia.texto}
                  tone="emerald"
                  icon={<HeartHandshake className="w-3.5 h-3.5 text-emerald-600" />}
                />
              )}
              {bSections.conquistas_desejadas && (
                <PointSectionBox
                  title={
                    bSections.conquistas_desejadas.title || 'CONQUISTAS QUE GOSTARIA DE CELEBRAR'
                  }
                  texto={bSections.conquistas_desejadas.texto}
                  icon={<Award className="w-3.5 h-3.5 text-emerald-600" />}
                />
              )}
            </section>
          )}
        </div>

        {/* Rodapé com botão verbatim [ Revisitar minha conversa inicial ] */}
        <DialogFooter className="p-5 border-t border-stone-200 bg-stone-50/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          {onRevisitConversation ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false)
                onRevisitConversation()
              }}
              className="text-xs text-stone-700 border-stone-300 hover:bg-stone-100 flex items-center gap-1.5 w-full sm:w-auto"
            >
              <MessageSquare className="w-3.5 h-3.5 text-stone-500" />[ Revisitar minha conversa
              inicial ]
            </Button>
          ) : (
            <div />
          )}

          <Button
            size="sm"
            onClick={() => onOpenChange(false)}
            className="text-xs bg-stone-900 hover:bg-stone-800 text-white w-full sm:w-auto"
          >
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
