import { useState, useEffect } from 'react'
import { CheckCircle2, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  AnamnesisSession,
  PointARecord,
  getAnamnesisMessages,
  getOrCreateAnamnesisSession,
} from '@/services/anamnesis'
import { checkAltaPotenciaEligibility, AltaPotenciaLinkInfo } from '@/services/alta-potencia-gate'
import { RaioxGateState } from '@/services/journey-gate'
import { InitialConversation } from '@/components/journey/InitialConversation'
import { PointADialog } from '@/components/journey/PointADialog'

interface AltaPotenciaEntryGateProps {
  participant: any
  program?: any // Legado mantido para retrocompatibilidade, mas não determina mais a elegibilidade
  userId?: string
  /**
   * Caminho B: estado do gate Raio-X pré-carregado pela Jornada. Quando
   * fornecido, evita recarregar vínculos/Ponto A/sessão duplicadamente (uma
   * única checagem por login). Quando ausente, o componente carrega sozinho.
   */
  raioxGate?: RaioxGateState | null
  /** Caminho B: jornada enxuta — esconde o conteúdo normal (children) até o Ponto A existir */
  raioxOnly?: boolean
  children: React.ReactNode // Conteúdo da estrada normal se não elegível ou Ponto A já concluído
}

export function AltaPotenciaEntryGate({
  participant,
  userId,
  raioxGate,
  raioxOnly = false,
  children,
}: AltaPotenciaEntryGateProps) {
  const [loading, setLoading] = useState(() => (raioxGate ? raioxGate.loading : true))
  const [session, setSession] = useState<AnamnesisSession | null>(() =>
    raioxGate ? raioxGate.activeSession : null,
  )
  const [pointA, setPointA] = useState<PointARecord | null>(() =>
    raioxGate ? raioxGate.pointA : null,
  )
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
      if (raioxGate && !raioxGate.loading) {
        // Caminho B: estado já carregado pela Jornada — reaproveitar.
        setActiveLink(raioxGate.activeLink || null)
        setPointA(raioxGate.pointA)
        setSession(raioxGate.activeSession)

        const foundLink = raioxGate.activeLink
        if (
          foundLink?.isEligible &&
          foundLink.programId &&
          !raioxGate.pointA &&
          raioxGate.activeSession
        ) {
          const msgs = await getAnamnesisMessages(raioxGate.activeSession.id)
          setMessages(msgs)
          if (msgs.length > 1 || raioxGate.activeSession.status === 'aguardando_validacao') {
            setInConversationMode(true)
          }
        }
        return
      }

      // Comportamento legado (sem estado pré-carregado): consulta canônica em
      // participant_programs (todos os vínculos, apenas status='ativo')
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

  // Caminho B: início do Raio-X a partir do cartão de entrada — cria (ou recupera)
  // a sessão de anamnese e entra direto no modo conversa
  const handleStart = async () => {
    if (!participant?.id || !effectiveProgramId || isStarting) return
    setIsStarting(true)
    try {
      const created = await getOrCreateAnamnesisSession(participant.id, effectiveProgramId, userId)
      const msgs = await getAnamnesisMessages(created.id)
      setSession(created)
      setMessages(msgs)
      setInConversationMode(true)
    } catch (err) {
      console.error('[AltaPotenciaEntryGate start]', err)
    } finally {
      setIsStarting(false)
    }
  }

  // Conclusão do Raio-X (retorno do InitialConversation): com Ponto A validado,
  // ou com o percurso guiado concluído (completed_guided) — em ambos os casos a
  // jornada deixa o modo enxuto
  const handleCompleted = (newPointA: any) => {
    if (newPointA) {
      setPointA(newPointA)
      setArrivalMessage('Seu Ponto A foi registrado com sucesso!')
    } else {
      setSession((prev) => (prev ? { ...prev, completed_guided: true } : prev))
      setArrivalMessage('Raio-X concluído! Sua jornada está sendo liberada.')
    }
    setInConversationMode(false)
    // Avisa a Jornada (JourneyLayout) para reavaliar o modo enxuto sem recarregar a página
    try {
      window.dispatchEvent(new Event('raiox-gate-updated'))
    } catch {
      /* ambiente sem window — ignora */
    }
  }

  // Se não for elegível para o Alta Potência via participant_programs ativo, segue o fluxo normal
  if (!loading && !isAltaPotencia) {
    return raioxOnly ? null : <>{children}</>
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

        {raioxOnly ? null : children}

        {/* Modal do Ponto A recém-criado */}
        {pointA && (
          <PointADialog
            open={showPointAOnArrival}
            onOpenChange={setShowPointAOnArrival}
            pointA={pointA}
          />
        )}
      </>
    )
  }

  // ─── MODO CONVERSA ────────────────────────────────────────────────────────
  // Se há sessão em andamento (caminho B: sessão encontrada pela checagem da
  // jornada), abre direto na conversa, sem passar pelo cartão de entrada.
  // No modo enxuto ("só Raio-X") o participante não tem jornada liberada:
  // a tela de conclusão do percurso guiado não mostra "Acessar minha jornada".
  if (session && (inConversationMode || raioxOnly)) {
    // retomada: mensagens já carregadas em checkEligibilityAndPointA quando
    // disponíveis; quando não, carrega aqui.
    return (
      <ConversationLoader
        session={session}
        participant={participant}
        program={effectiveProgram}
        messages={messages}
        onMessagesLoaded={setMessages}
        onCompleted={handleCompleted}
        hasJourneyAccess={!raioxOnly}
      />
    )
  }

  // ─── CARTÃO DE ENTRADA ────────────────────────────────────────────────────
  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <div className="bg-white rounded-3xl border border-stone-200/90 shadow-lg overflow-hidden">
        {/* Cabeçalho */}
        <div className="bg-stone-900 text-white p-8 text-center">
          <div className="w-16 h-16 rounded-2xl bg-metanoia-orange-500 flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-8 h-8 text-white" />
          </div>
          <h1 className="font-serif text-2xl sm:text-3xl font-bold mb-2">Raio-X do Negócio</h1>
          <p className="text-stone-300 text-sm sm:text-base">
            Uma conversa guiada para a gente se conhecer — seu negócio, seu momento e aquilo que
            deseja construir.
          </p>
        </div>

        {/* Corpo */}
        <div className="p-8">
          <div className="space-y-4 mb-8">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-metanoia-orange-100 text-metanoia-orange-700 flex items-center justify-center font-bold text-sm shrink-0">
                1
              </div>
              <p className="text-stone-700 text-sm leading-relaxed pt-1">
                Uma conversa em 7 perguntas, no seu ritmo — responda por texto, ditado ou áudio.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-metanoia-orange-100 text-metanoia-orange-700 flex items-center justify-center font-bold text-sm shrink-0">
                2
              </div>
              <p className="text-stone-700 text-sm leading-relaxed pt-1">
                Ao final, a inteligência organiza uma síntese para você validar.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-metanoia-orange-100 text-metanoia-orange-700 flex items-center justify-center font-bold text-sm shrink-0">
                3
              </div>
              <p className="text-stone-700 text-sm leading-relaxed pt-1">
                Enquanto o Raio-X não é concluído, sua jornada fica focada nele — depois disso, todo
                o resto é liberado.
              </p>
            </div>
          </div>

          <Button
            className="w-full h-12 text-base font-semibold"
            disabled={isStarting}
            onClick={handleStart}
          >
            {isStarting ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Preparando a conversa...
              </>
            ) : (
              'Iniciar Raio-X'
            )}
          </Button>
        </div>
        <div className="px-8 pb-8 text-center text-xs text-stone-500">
          Precisa de ajuda? Fale com seu educador.
        </div>
      </div>
    </div>
  )
}

/**
 * Caminho B: carrega as mensagens da sessão (quando ainda não carregadas) e
 * monta a conversa do Raio-X.
 */
function ConversationLoader({
  session,
  participant,
  program,
  messages,
  onMessagesLoaded,
  onCompleted,
  hasJourneyAccess = true,
}: {
  session: AnamnesisSession
  participant: any
  program: any
  messages: any[]
  onMessagesLoaded: (msgs: any[]) => void
  onCompleted: (pointA: any) => void
  hasJourneyAccess?: boolean
}) {
  const [isLoading, setIsLoading] = useState(messages.length === 0)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (messages.length > 0) return
      setIsLoading(true)
      try {
        const msgs = await getAnamnesisMessages(session.id)
        if (!cancelled) onMessagesLoaded(msgs)
      } catch (err) {
        console.error('[AltaPotenciaEntryGate ConversationLoader]', err)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [session.id, messages.length])

  if (isLoading && messages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-metanoia-orange-500" />
        <p className="font-serif text-sm">Preparando a conversa...</p>
      </div>
    )
  }

  return (
    <InitialConversation
      session={session}
      participant={participant}
      program={program}
      initialMessages={messages}
      onCompleted={onCompleted}
      hasJourneyAccess={hasJourneyAccess}
    />
  )
}
