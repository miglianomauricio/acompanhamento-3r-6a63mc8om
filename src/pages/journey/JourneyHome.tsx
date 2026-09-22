import { useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useAuth } from '@/hooks/use-auth'
import { getParticipantJourneyData, ParticipantJourneyData } from '@/services/journey'
import { ClientJourneyRoad } from '@/components/journey/ClientJourneyRoad'
import { JourneyMilestonesLine } from '@/components/journey/JourneyMilestonesLine'
import { NextStepCard } from '@/components/journey/NextStepCard'
import { RecommendedSection } from '@/components/journey/RecommendedSection'
import { ProgramName } from '@/components/ProgramName'
import { AltaPotenciaSpeedometer } from '@/components/AltaPotenciaSpeedometer'
import { isAltaPotenciaProgram } from '@/lib/program-utils'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  MessageSquare,
  Sparkles,
  Trophy,
  ArrowRight,
  Calendar,
  Clock,
  CheckCircle2,
  TrendingUp,
  Compass,
  Loader2,
  HelpCircle,
  BookOpen,
} from 'lucide-react'
import { format } from 'date-fns'

export default function JourneyHome() {
  const { user } = useAuth()
  const outletContext = useOutletContext<{ participant: any; loadingParticipant: boolean }>()
  const participant = outletContext?.participant
  const loadingParticipant = outletContext?.loadingParticipant

  const [data, setData] = useState<ParticipantJourneyData | null>(null)
  const [loading, setLoading] = useState(true)

  const loadAll = async () => {
    if (participant?.id) {
      setLoading(true)
      const res = await getParticipantJourneyData(participant.id)
      setData(res)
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
  const isAltaPotencia = isAltaPotenciaProgram(participant?.expand?.program_id?.name)
  const selfPerception = latestConversation?.self_perception_index

  // Primeiro compromisso pendente/em andamento como "Meu Próximo Passo"
  const nextStepCommitment =
    data?.commitments?.find((c) => c.status === 'em_andamento' || c.status === 'agendado') ||
    data?.commitments?.[0]

  // Realizações recentes
  const recentRealizations = data?.conversations
    ?.filter((c) => c.realizacoes || c.realizacao)
    .slice(0, 3)

  return (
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
              <Link to={`/participants/${participant.id}/relatorio`}>
                <BookOpen className="w-4 h-4 mr-1.5" /> Ver Relatório da Jornada
              </Link>
            </Button>
          </div>

          <p className="text-stone-300 text-sm sm:text-base leading-relaxed">
            Este é o seu espaço para revisitar reflexões, acompanhar compromissos e dar continuidade
            à sua transformação no programa{' '}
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
      />

      {/* 2. LINHA DA JORNADA (Etapas do Processo de Desenvolvimento) */}
      <JourneyMilestonesLine
        programName={participant.expand?.program_id?.name}
        currentStage={participant.stage}
        completedCount={data?.conversations.length || 0}
        nextDate={
          participant.next_date ? format(new Date(participant.next_date), 'dd/MM/yyyy') : undefined
        }
      />

      {/* 2. DESTAQUE: MEU PRÓXIMO PASSO */}
      <NextStepCard commitment={nextStepCommitment} onStatusChange={loadAll} />

      {/* Grid: Índice de Percepção & Última Conversa */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Card: Índice de Percepção de Progresso */}
        <Card className="border-stone-200 bg-white shadow-sm flex flex-col justify-between">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Autoavaliação
              </span>
              <TrendingUp className="w-4 h-4 text-primary" />
            </div>

            <div>
              <h3 className="font-serif font-bold text-lg text-stone-900">
                Índice de Percepção de Progresso
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Sua percepção de avanço e consolidação das práticas
              </p>
            </div>

            <div className="py-2 flex flex-col items-center justify-center">
              {selfPerception != null ? (
                isAltaPotencia ? (
                  <AltaPotenciaSpeedometer
                    value={selfPerception}
                    max={10}
                    size="md"
                    showNeedle
                    showScaleLabels
                    showValueText
                  />
                ) : (
                  <div className="w-full space-y-2 py-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-3xl font-serif font-bold text-primary">
                        {selfPerception}
                      </span>
                      <span className="text-xs text-muted-foreground">de 10 pontos</span>
                    </div>
                    <div className="w-full h-3 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${(selfPerception / 10) * 100}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[10px] text-stone-400">
                      <span>Início</span>
                      <span>Evolução</span>
                      <span>Consolidação</span>
                    </div>
                  </div>
                )
              ) : (
                <div className="text-center py-6 text-xs text-stone-400">
                  Índice será calibrado nas próximas conversas
                </div>
              )}
            </div>
          </CardContent>

          <div className="p-4 pt-0 border-t border-stone-100">
            <p className="text-[11px] text-stone-500 text-center">
              Registrado na conversa de{' '}
              {latestConversation?.date
                ? format(new Date(latestConversation.date), 'dd/MM/yyyy')
                : 'recente'}
            </p>
          </div>
        </Card>

        {/* Card: Última Conversa & Reflexão */}
        <Card className="lg:col-span-2 border-stone-200 bg-white shadow-sm flex flex-col justify-between">
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Último Encontro / Conversa
              </span>
              {latestConversation?.date && (
                <span className="text-xs font-medium text-stone-500 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {format(new Date(latestConversation.date), 'dd/MM/yyyy')}
                </span>
              )}
            </div>

            {latestConversation ? (
              <div className="space-y-3">
                <h3 className="font-serif font-bold text-lg text-stone-900">
                  {latestConversation.synthesis
                    ? `"${latestConversation.synthesis}"`
                    : 'Conversa de Acompanhamento'}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs">
                  {latestConversation.consciencia && (
                    <div className="p-3 bg-stone-50 rounded-lg border border-stone-100">
                      <strong className="text-primary block mb-1">Revelação:</strong>
                      <p className="text-stone-600 line-clamp-3">
                        {latestConversation.consciencia}
                      </p>
                    </div>
                  )}

                  {latestConversation.escolha && (
                    <div className="p-3 bg-stone-50 rounded-lg border border-stone-100">
                      <strong className="text-primary block mb-1">Significação & Escolha:</strong>
                      <p className="text-stone-600 line-clamp-3">{latestConversation.escolha}</p>
                    </div>
                  )}
                </div>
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
                Ver histórico de conversas <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </Button>
          </div>
        </Card>
      </div>

      {/* 4. RECOMENDADO PARA VOCÊ (Conteúdos em Destaque) */}
      <RecommendedSection
        contents={data?.recommendedContents || []}
        participantId={participant?.id}
        title="Recomendado para o seu momento"
        subtitle="Poucos conteúdos selecionados com foco nos temas discutidos em suas conversas mais recentes"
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
              Evidências concretas de transformação que você colocou em prática ao longo do programa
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
  )
}
