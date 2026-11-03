import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { getParticipantJourneyData, ParticipantJourneyData } from '@/services/journey'
import { trackClientActivitySilently } from '@/services/participants'
import { ClientJourneyRoad } from '@/components/journey/ClientJourneyRoad'
import { AltaPotenciaEntryGate } from '@/components/journey/AltaPotenciaEntryGate'
import { PointADialog } from '@/components/journey/PointADialog'
import {
  getVigentePointA,
  getVigentePointB,
  getPointBHistory,
  getActiveAnamnesisSession,
  AnamnesisSession,
  PointARecord,
  PointBRecord,
} from '@/services/anamnesis'
import { checkAltaPotenciaEligibility } from '@/services/alta-potencia-gate'
import { NextStepCard } from '@/components/journey/NextStepCard'
import { RecommendedSection } from '@/components/journey/RecommendedSection'
import { ProgramName } from '@/components/ProgramName'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  MessageSquare,
  Trophy,
  ArrowRight,
  Calendar,
  Clock,
  CheckCircle2,
  Compass,
  Loader2,
  BookOpen,
  Sparkles,
  Lightbulb,
} from 'lucide-react'
import { format } from 'date-fns'

export default function JourneyHome() {
  const { user } = useAuth()
  const outletContext = useOutletContext<{ participant: any; loadingParticipant: boolean }>()
  const participant = outletContext?.participant
  const loadingParticipant = outletContext?.loadingParticipant

  const [data, setData] = useState<ParticipantJourneyData | null>(null)
  const [loading, setLoading] = useState(true)

  const [pointA, setPointA] = useState<PointARecord | null>(null)
  const [pointB, setPointB] = useState<PointBRecord | null>(null)
  const [pointBHistory, setPointBHistory] = useState<PointBRecord[]>([])
  const [anamnesisSession, setAnamnesisSession] = useState<AnamnesisSession | null>(null)
  const [showPointADialog, setShowPointADialog] = useState(false)

  const loadAll = async () => {
    if (participant?.id) {
      setLoading(true)
      trackClientActivitySilently(participant.id)
      const res = await getParticipantJourneyData(participant.id)
      setData(res)

      // Busca Ponto A: prioriza o programa Alta Potência se o participante tiver vínculo ativo nele;
      // caso contrário usa o programa principal da ficha como fallback legado.
      try {
        let progId: string | null = null
        const { activeLink, pointA: apPointA } = await checkAltaPotenciaEligibility(participant.id)
        if (activeLink.isEligible && activeLink.programId) {
          setPointA(apPointA)
          progId = activeLink.programId
        } else {
          progId = participant.program_id || res?.program?.id || null
          if (progId) {
            const ptA = await getVigentePointA(participant.id, progId)
            setPointA(ptA)
          } else {
            setPointA(null)
          }
        }

        // Ponto B (futuro/expectativas/conquistas) + histórico de versões + sessão
        // da anamnese (síntese "Meu Ponto de Partida" com as 7 seções). Podem não
        // existir em registros anteriores à v0.0.173 — a tela renderiza
        // condicionalmente.
        if (progId) {
          const [ptB, ptBHistory, session] = await Promise.all([
            getVigentePointB(participant.id, progId),
            getPointBHistory(participant.id, progId),
            getActiveAnamnesisSession(participant.id, progId),
          ])
          setPointB(ptB)
          setPointBHistory(ptBHistory)
          setAnamnesisSession(session?.status === 'validada' ? session : null)
        }
      } catch (err) {
        console.error('[JourneyHome loadAll PointA error]', err)
      }
      setLoading(false)
    } else if (!loadingParticipant) {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [participant?.id, loadingParticipant])

  if (loadingParticipant || loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="font-serif text-lg">Preparando sua jornada...</p>
      </div>
    )
  }

  if (!participant) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4 bg-white p-8 rounded-2xl border border-stone-200 shadow-sm">
        <Compass className="w-12 h-12 text-stone-300 mx-auto" />
        <h2 className="text-2xl font-serif font-bold text-stone-900">Bem-vindo(a) à Metanoia</h2>
        <p className="text-sm text-stone-600">
          Seu usuário ainda não está vinculado a uma ficha de participante ativa. Entre em contato
          com o seu educador Metanoia para vincular sua jornada.
        </p>
      </div>
    )
  }

  const latestConversation = data?.conversations?.[0]

  // Próxima conversa agendada (se houver conversa com status "agendada" ou future_date definida)
  const nextScheduledConversation = data?.conversations?.find((c) => {
    if (c.status === 'agendada') return true
    if (c.future_date) {
      const fDate = new Date(c.future_date).getTime()
      return !Number.isNaN(fDate) && fDate >= Date.now() - 24 * 60 * 60 * 1000
    }
    return false
  })
  const nextScheduledConversationDate =
    nextScheduledConversation?.future_date ||
    (nextScheduledConversation?.status === 'agendada' ? nextScheduledConversation.date : null)

  // Data do próximo encontro do programa (registrado na ficha do participante)
  const nextProgramDate = participant?.next_date || null

  // Próximos passos acordados na última conversa ou compromisso em andamento/agendado
  const nextStepCommitment =
    data?.commitments?.find((c) => c.status === 'em_andamento' || c.status === 'agendado') ||
    data?.commitments?.[0]

  // Realizações recentes
  const recentRealizations = data?.conversations
    ?.filter((c) => c.realizacoes || c.realizacao)
    .slice(0, 3)

  return (
    <AltaPotenciaEntryGate participant={participant} userId={user?.id}>
      <div className="space-y-8 max-w-6xl mx-auto pb-16">
        {/* 4 Core Questions UX Guiding Hero */}
        <div className="bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 text-white rounded-3xl p-6 sm:p-10 shadow-lg relative overflow-hidden">
          <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none translate-x-1/4 translate-y-1/4">
            <Compass className="w-96 h-96 text-white" />
          </div>

          <div className="relative z-10 max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-white/90 text-xs font-medium backdrop-blur-sm">
              <Compass className="w-3.5 h-3.5 text-primary-foreground" />
              <span>Espaço Pessoal do Participante</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <h1 className="text-2xl sm:text-4xl font-serif font-bold tracking-tight text-stone-50">
                Olá, {participant.name.split(' ')[0]}
              </h1>
              <Button
                variant="outline"
                size="sm"
                asChild
                className="bg-white/10 hover:bg-white/20 text-white border-white/20 shadow-xs self-start sm:self-auto text-xs"
              >
                <Link to="/jornada/meu-percurso">
                  <BookOpen className="w-4 h-4 mr-1.5" /> Ver Meu percurso
                </Link>
              </Button>
            </div>

            <p className="text-stone-300 text-sm sm:text-base leading-relaxed">
              Este é o seu espaço para revisitar reflexões, acompanhar compromissos e dar
              continuidade à sua transformação no programa{' '}
              <ProgramName
                name={participant.expand?.program_id?.name || 'Metanoia'}
                className="text-white font-bold underline decoration-primary underline-offset-4"
              />
              .
            </p>

            {/* 4 Quick UX Answers Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/10 text-xs">
              <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                <span className="text-stone-400 block text-[11px] font-medium">1. Onde estou?</span>
                <p className="font-semibold text-white mt-0.5 capitalize">
                  Etapa {participant.stage || 'Experimentação'}
                </p>
              </div>
              <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                <span className="text-stone-400 block text-[11px] font-medium">
                  2. O que já vivi?
                </span>
                <p className="font-semibold text-white mt-0.5">
                  {data?.conversations.length || 0} conversas realizadas
                </p>
              </div>
              <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                <span className="text-stone-400 block text-[11px] font-medium">
                  3. O que aprofundar?
                </span>
                <p className="font-semibold text-white mt-0.5">
                  {data?.recommendedContents.length || 0} recomendações
                </p>
              </div>
              <div className="p-3 bg-white/5 rounded-xl border border-white/10">
                <span className="text-stone-400 block text-[11px] font-medium">
                  4. Próximo passo?
                </span>
                <p className="font-semibold text-white mt-0.5 truncate">
                  {nextStepCommitment ? 'Ação definida' : 'Em definição'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* 1. MAPA VISUAL "MINHA JORNADA" (Estrada dos 5 Programas com Checkpoints das Conversas) */}
        <ClientJourneyRoad
          currentProgramName={participant.expand?.program_id?.name}
          conversations={data?.conversations || []}
          educatorName={participant.expand?.educador_id?.name}
          pointA={pointA}
          onOpenPointA={() => setShowPointADialog(true)}
        />

        <PointADialog
          pointA={pointA}
          pointB={pointB}
          pointBHistory={pointBHistory}
          session={anamnesisSession}
          open={showPointADialog}
          onOpenChange={setShowPointADialog}
        />

        {/* 2. PRÓXIMOS PASSOS (com data do próximo encontro e da próxima conversa) */}
        <NextStepCard
          commitment={nextStepCommitment}
          onStatusChange={loadAll}
          nextProgramDate={nextProgramDate}
          nextScheduledConversationDate={nextScheduledConversationDate}
        />

        {/* 3. CARD: ÚLTIMO ENCONTRO / CONVERSA COM SÍNTESE EM DESTAQUE */}
        <Card className="border-stone-200 bg-white shadow-sm flex flex-col justify-between">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-primary" />
                Último Encontro / Conversa
              </span>
              {latestConversation?.date && (
                <span className="text-xs font-medium text-stone-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-stone-400" />
                  {format(new Date(latestConversation.date), 'dd/MM/yyyy')}
                </span>
              )}
            </div>

            {latestConversation ? (
              <div className="space-y-4">
                {/* Síntese da última conversa - texto real do registro */}
                {latestConversation.synthesis ? (
                  <div className="p-4 rounded-xl bg-metanoia-orange-50/60 border-l-4 border-metanoia-orange-500 text-stone-900 space-y-1">
                    <span className="text-xs font-bold uppercase tracking-wider text-metanoia-orange-800 block">
                      Síntese da Conversa
                    </span>
                    <p className="font-serif text-base sm:text-lg italic text-stone-900 leading-relaxed">
                      "{latestConversation.synthesis}"
                    </p>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 text-stone-700">
                    <span className="text-xs font-bold uppercase tracking-wider text-stone-500 block mb-1">
                      Síntese da Conversa
                    </span>
                    <p className="text-sm italic text-stone-600">
                      Conversa de acompanhamento realizada com o educador.
                    </p>
                  </div>
                )}

                {/* Blocos de Revelação e Significação se presentes */}
                {(latestConversation.consciencia || latestConversation.escolha) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                    {latestConversation.consciencia && (
                      <div className="p-3 bg-stone-50 rounded-lg border border-stone-100 space-y-1">
                        <strong className="text-primary inline-flex items-center gap-1 font-semibold">
                          <Sparkles className="w-3 h-3" /> Revelação (Consciência):
                        </strong>
                        <p className="text-stone-600 line-clamp-3 leading-relaxed">
                          {latestConversation.consciencia}
                        </p>
                      </div>
                    )}

                    {latestConversation.escolha && (
                      <div className="p-3 bg-stone-50 rounded-lg border border-stone-100 space-y-1">
                        <strong className="text-primary inline-flex items-center gap-1 font-semibold">
                          <Lightbulb className="w-3 h-3" /> Significação & Escolha:
                        </strong>
                        <p className="text-stone-600 line-clamp-3 leading-relaxed">
                          {latestConversation.escolha}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-8 text-center text-stone-400 text-sm">
                Nenhuma conversa registrada ainda.
              </div>
            )}
          </CardContent>

          <div className="p-4 pt-0 border-t border-stone-100 flex justify-end">
            <Button variant="ghost" size="sm" asChild className="text-xs text-primary">
              <Link to="/jornada/conversas" className="flex items-center gap-1">
                Ver histórico completo de conversas <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </Button>
          </div>
        </Card>

        {/* 4. RECOMENDADO PARA VOCÊ (Conteúdos em Destaque Escolhidos pelo Educador) */}
        <RecommendedSection
          contents={data?.recommendedContents || []}
          participantId={participant?.id}
          title="Para aprofundar"
          subtitle="Conteúdos selecionados especialmente pelo seu educador para o seu momento atual"
          educatorName={participant.expand?.educador_id?.name}
        />

        {/* 5. MINHAS REALIZAÇÕES (Evidências de Transformação) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-serif font-bold text-stone-900 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-metanoia-green-600" />
                Minhas Realizações Recentes
              </h2>
              <p className="text-xs sm:text-sm text-stone-500">
                Evidências concretas de transformação que você colocou em prática ao longo do
                programa
              </p>
            </div>
            <Button variant="ghost" size="sm" asChild className="text-xs text-primary">
              <Link to="/jornada/realizacoes" className="flex items-center gap-1">
                Ver todas <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </Button>
          </div>

          {recentRealizations && recentRealizations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recentRealizations.map((c, i) => (
                <Card
                  key={c.id || i}
                  className="border-stone-200 bg-white hover:border-metanoia-green-300 transition-all"
                >
                  <CardContent className="p-5 space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span className="flex items-center gap-1 font-medium text-metanoia-green-800">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Realização
                      </span>
                      <span>{c.date ? format(new Date(c.date), 'dd/MM/yyyy') : 'Na jornada'}</span>
                    </div>
                    <p className="text-xs sm:text-sm text-stone-800 leading-relaxed line-clamp-4">
                      {c.realizacoes || c.realizacao}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="border-dashed border-stone-200 bg-stone-50/50">
              <CardContent className="p-6 text-center text-xs text-stone-400">
                Conforme suas conversas avançarem, suas realizações e evidências práticas aparecerão
                aqui.
              </CardContent>
            </Card>
          )}
        </section>
      </div>
    </AltaPotenciaEntryGate>
  )
}
