import React, { useState, useEffect } from 'react'
import {
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Compass,
  MessageSquare,
  Volume2,
  FileText,
  Loader2,
  CheckCircle2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  AnamnesisSession,
  PointARecord,
  getOrCreateAnamnesisSession,
  getAnamnesisMessages,
  getVigentePointA,
} from '@/services/anamnesis'
import { checkAltaPotenciaEligibility, AltaPotenciaLinkInfo } from '@/services/alta-potencia-gate'
import { raioxOpeningText } from '@/services/raiox-guided'
import { InitialConversation } from '@/components/journey/InitialConversation'
import { PointADialog } from '@/components/journey/PointADialog'

interface AltaPotenciaEntryGateProps {
  participant: any
  program?: any // Legado mantido para retrocompatibilidade, mas não determina mais a elegibilidade
  userId?: string
  children: React.ReactNode // Conteúdo da estrada normal se não elegível ou Ponto A já concluído
}

export function AltaPotenciaEntryGate({
  participant,
  userId,
  children,
}: AltaPotenciaEntryGateProps) {
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<AnamnesisSession | null>(null)
  const [pointA, setPointA] = useState<PointARecord | null>(null)
  const [inConversationMode, setInConversationMode] = useState(false)
  const [messages, setMessages] = useState<any[]>([])
  const [isStarting, setIsStarting] = useState(false)
  const [showPointAOnArrival, setShowPointAOnArrival] = useState(false)
  const [arrivalMessage, setArrivalMessage] = useState<string | null>(null)
  const [activeLink, setActiveLink] = useState<AltaPotenciaLinkInfo | null>(null)

  const checkEligibilityAndPointA = async () => {
    if (!participant?.id) {
      setLoading(false)
      return
    }

    try {
      // Consulta canônica em participant_programs (todos os vínculos, apenas status='ativo')
      const {
        activeLink: foundLink,
        pointA: vigentePointA,
        activeSession: existingSession,
      } = await checkAltaPotenciaEligibility(participant.id)

      setActiveLink(foundLink)
      setPointA(vigentePointA)
      setSession(existingSession)

      // Se possui vínculo AP ativo e não tem Ponto A vigente, checar sessão de anamnese
      if (foundLink.isEligible && foundLink.programId && !vigentePointA && existingSession) {
        const msgs = await getAnamnesisMessages(existingSession.id)
        setMessages(msgs)
        // Se já havia começado (há mais de 1 mensagem ou status aguardando validação), já abre em modo de conversa
        if (msgs.length > 1 || existingSession.status === 'aguardando_validacao') {
          setInConversationMode(true)
        }
      }
    } catch (err) {
      console.error('[AltaPotenciaEntryGate check]', err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    checkEligibilityAndPointA()
  }, [participant?.id])

  const isAltaPotencia = Boolean(activeLink?.isEligible && activeLink?.programId)
  const effectiveProgramId = activeLink?.programId || ''
  const effectiveProgram = activeLink?.linkRecord?.expand?.program_id || {
    id: effectiveProgramId,
    name: activeLink?.programName || 'METANOIA ALTA POTÊNCIA',
  }

  // Se não for elegível para o Alta Potência via participant_programs ativo, segue o fluxo normal
  if (!loading && !isAltaPotencia) {
    return <>{children}</>
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-metanoia-orange-500" />
        <p className="font-serif text-sm">Verificando sua jornada no Alta Potência...</p>
      </div>
    )
  }

  // Se já possui Ponto A vigente ou concluiu o Raio-X guiado e não está em modo de conversa, entra na estrada
  const hasCompletedGuided = Boolean(session && session.completed_guided)
  if ((pointA || hasCompletedGuided) && !inConversationMode) {
    return (
      <>
        {arrivalMessage && (
          <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-emerald-900 to-stone-900 text-white flex items-center justify-between shadow-md">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
              <div>
                <p className="font-serif font-bold text-sm sm:text-base">{arrivalMessage}</p>
                <p className="text-xs text-stone-300">
                  {pointA
                    ? 'Seu Ponto A está registrado e visível como o marco inicial na sua estrada.'
                    : 'Suas respostas do Raio-X foram registradas com sucesso.'}
                </p>
              </div>
            </div>
            {pointA && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowPointAOnArrival(true)}
                className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs shrink-0"
              >
                Ver Ponto A
              </Button>
            )}
          </div>
        )}

        {children}

        {/* Modal do Ponto A recém-criado */}
        {pointA && (
          <PointADialog
            pointA={pointA}
            open={showPointAOnArrival}
            onOpenChange={setShowPointAOnArrival}
            onRevisitConversation={async () => {
              if (session) {
                const msgs = await getAnamnesisMessages(session.id)
                setMessages(msgs)
                setInConversationMode(true)
              }
            }}
          />
        )}
      </>
    )
  }

  // CTA "Começar minha jornada" clicado
  const handleStartJourney = async () => {
    if (!effectiveProgramId) return
    setIsStarting(true)
    try {
      const activeSession = await getOrCreateAnamnesisSession(
        participant.id,
        effectiveProgramId,
        userId,
      )
      setSession(activeSession)
      const msgs = await getAnamnesisMessages(activeSession.id)
      setMessages(msgs)
      setInConversationMode(true)
    } catch (err: any) {
      alert('Erro ao iniciar conversa: ' + err.message)
    } finally {
      setIsStarting(false)
    }
  }

  // Conclusão com sucesso da conversa (modo guiado concluído ou síntese validada)
  const handleConversationCompleted = async () => {
    setInConversationMode(false)
    if (effectiveProgramId) {
      const vigente = await getVigentePointA(participant.id, effectiveProgramId)
      setPointA(vigente)
      if (session) {
        setSession({ ...session, completed_guided: true })
      }
      if (vigente) {
        setArrivalMessage('Este é o seu Ponto A. O lugar de onde você começa esta jornada hoje.')
        setShowPointAOnArrival(true)
      } else {
        setArrivalMessage('Obrigado por compartilhar! Suas respostas do Raio-X foram registradas.')
      }
    }
  }

  // Se estiver em modo de conversa, renderiza o Conversador
  if (inConversationMode && session) {
    return (
      <InitialConversation
        session={session}
        participant={participant}
        program={effectiveProgram}
        initialMessages={messages}
        onCompleted={handleConversationCompleted}
      />
    )
  }

  // TELA DE ENTRADA (Abertura Verbatim do documento metodológico "Ajuste da Experiência Inicial — Raio-X do Negócio")
  const firstName = participant.name?.split(' ')[0] || 'participante'
  const openingVerbatim = raioxOpeningText(firstName)

  return (
    <div className="max-w-3xl mx-auto py-8 sm:py-12 px-4 sm:px-6">
      <Card className="border-stone-200/90 shadow-lg rounded-3xl overflow-hidden bg-gradient-to-b from-white via-white to-stone-50/50">
        {/* Banner Superior com Identidade Metanoia Alta Potência */}
        <div className="bg-stone-900 text-white p-8 sm:p-12 relative overflow-hidden">
          <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none translate-x-1/4 translate-y-1/4">
            <Compass className="w-80 h-80 text-white" />
          </div>

          <div className="relative z-10 space-y-4 max-w-xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-metanoia-orange-500/20 text-metanoia-orange-300 text-xs font-semibold tracking-wide border border-metanoia-orange-500/30">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Metanoia Alta Potência</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-serif font-bold text-white tracking-tight leading-tight">
              Raio-X do Negócio
            </h1>

            <p className="text-stone-300 text-sm sm:text-base leading-relaxed">
              Primeira conversa da sua jornada no metanoia Alta Potência.
            </p>
          </div>
        </div>

        <CardContent className="p-8 sm:p-12 space-y-8">
          {/* Texto de Abertura Verbatim do Documento */}
          <div className="p-6 rounded-2xl bg-stone-50 border border-stone-200/80 text-stone-800 text-sm sm:text-base leading-relaxed space-y-4 font-sans">
            <p className="font-serif text-lg sm:text-xl text-stone-950 font-medium">
              Olá, {firstName}! Que bom ter você conosco no metanoia Alta Potência!
            </p>
            <p>
              Antes de começarmos nossa jornada, queremos conhecer um pouco mais sobre você, seu
              negócio e aquilo que deseja construir.
            </p>
            <p>
              Preparamos algumas perguntas para essa primeira conversa. Você pode responder
              escrevendo, ditando ou enviando áudios, como preferir.
            </p>
            <p className="text-stone-700">
              Não existem respostas certas ou erradas. E, se alguma pergunta não fizer sentido
              agora, você pode deixá-la para depois.
            </p>
            <p className="font-medium text-stone-900 pt-1">Vamos começar?</p>
          </div>

          {/* 3 Modos de Expressão (Livre fala) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
            <div className="p-4 rounded-2xl bg-white border border-stone-200/80 space-y-1.5 shadow-2xs">
              <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700">
                <MessageSquare className="w-4 h-4" />
              </div>
              <span className="font-semibold text-xs text-stone-900 block">
                Escreva no seu ritmo
              </span>
              <p className="text-[11px] text-stone-500 leading-snug">
                Digite suas respostas ou use o ditado por voz para preencher o campo.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-stone-200/80 space-y-1.5 shadow-2xs">
              <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700">
                <Volume2 className="w-4 h-4" />
              </div>
              <span className="font-semibold text-xs text-stone-900 block">Fale com calma</span>
              <p className="text-[11px] text-stone-500 leading-snug">
                Grave áudios de até 15 min. Sua voz original será guardada e transcrita.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-stone-200/80 space-y-1.5 shadow-2xs">
              <div className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700">
                <FileText className="w-4 h-4" />
              </div>
              <span className="font-semibold text-xs text-stone-900 block">Anexe o que ajudar</span>
              <p className="text-[11px] text-stone-500 leading-snug">
                Organogramas, fotos de quadro ou documentos que complementem sua fala.
              </p>
            </div>
          </div>

          {/* CTA "Vamos conversar" Verbatim */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-stone-100">
            <div className="flex items-center gap-2 text-xs text-stone-500">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Suas respostas são confidenciais e ficam guardadas no seu histórico</span>
            </div>

            <Button
              size="lg"
              onClick={handleStartJourney}
              disabled={isStarting}
              className="w-full sm:w-auto h-12 px-8 rounded-xl bg-metanoia-orange-500 hover:bg-metanoia-orange-600 text-white font-semibold text-sm shadow-md flex items-center justify-center gap-2"
            >
              {isStarting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Iniciando conversa...</span>
                </>
              ) : (
                <>
                  <span>Vamos conversar</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
