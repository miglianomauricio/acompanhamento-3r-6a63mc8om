import React, { useState, useEffect, useRef } from 'react'
import {
  Mic,
  Square,
  Volume2,
  Paperclip,
  Send,
  Loader2,
  AlertCircle,
  FileText,
  X,
  CheckCircle,
  Edit2,
  RefreshCw,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  ChevronRight,
  Info,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import pb from '@/lib/pocketbase/client'
import {
  AnamnesisSession,
  AnamnesisMessage,
  SynthesisVersion,
  sendParticipantMessage,
  transcribeAudioMessage,
  requestConversadorSpeech,
  requestSynthesis,
  validateSynthesisAndCreatePointA,
  updateMessageCorrection,
  saveAudioConsent,
  completeAnamnesisSession,
} from '@/services/anamnesis'
import {
  RaioXQuestionState,
  RAIOX_QUESTIONS,
  RAIOX_SKIP_BUTTON_LABEL,
  RAIOX_CLOSING_TEXT,
  initRaioXStates,
  raioxProgress,
  raioxAllTraversed,
  ensureRaioXStates,
  persistRaioXStates,
} from '@/services/raiox-guided'
import { format } from 'date-fns'

interface InitialConversationProps {
  session: AnamnesisSession
  participant: any
  program: any
  initialMessages: AnamnesisMessage[]
  onCompleted: (pointA: any) => void
  /**
   * true quando o participante já tem jornada liberada (Ponto A vigente ou
   * fluxo legado). false no modo enxuto ("só Raio-X"): a tela de conclusão
   * mostra apenas a mensagem de fechamento, sem o botão "Acessar minha
   * jornada" — o acesso ainda depende da validação pelo educador.
   */
  hasJourneyAccess?: boolean
}

export function InitialConversation({
  session: initialSession,
  participant,
  program,
  initialMessages,
  onCompleted,
  hasJourneyAccess = true,
}: InitialConversationProps) {
  const [session, setSession] = useState<AnamnesisSession>(initialSession)
  const [messages, setMessages] = useState<AnamnesisMessage[]>(initialMessages)
  const [textInput, setTextInput] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [isAiThinking, setIsAiThinking] = useState(false)

  // Gravação de Áudio
  const [isRecording, setIsRecording] = useState(false)
  const [recordingSeconds, setRecordingSeconds] = useState(0)
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const recordingTimerRef = useRef<any>(null)

  // Ditado (Web Speech API)
  const [isDictating, setIsDictating] = useState(false)
  const speechRecognitionRef = useRef<any>(null)

  // Anexos
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Consentimento de áudio
  const [showConsentModal, setShowConsentModal] = useState(false)
  const [hasConsentedAudio, setHasConsentedAudio] = useState<boolean>(
    Boolean(initialSession.audio_consent_at),
  )

  // Transcrição e Edição
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null)
  const [editingText, setEditingText] = useState('')

  // Síntese e Validação
  const [currentSynthesis, setCurrentSynthesis] = useState<SynthesisVersion | null>(() => {
    const versions = initialSession.synthesis_versions || []
    return versions.length > 0 ? versions[versions.length - 1] : null
  })
  const [showSynthesisModal, setShowSynthesisModal] = useState(
    initialSession.status === 'aguardando_validacao',
  )
  const [isSynthesizing, setIsSynthesizing] = useState(false)
  const [showAdjustmentInput, setShowAdjustmentInput] = useState(false)
  const [adjustmentText, setAdjustmentText] = useState('')
  const [isValidating, setIsValidating] = useState(false)

  // Modo Guiado do Raio-X
  // É guiado se a sessão possui question_states, completed_guided ou se é uma sessão nova em andamento
  const [isGuidedMode, setIsGuidedMode] = useState<boolean>(() => {
    const qs = (initialSession as any)?.question_states
    if (Array.isArray(qs) && qs.length > 0) return true
    if (initialSession.completed_guided) return true
    // Sessões antigas que já possuem síntese ou status aguardando_validacao/validada sem question_states seguem modo livre
    if (initialSession.status === 'aguardando_validacao' || initialSession.status === 'validada') {
      return false
    }
    // Nova sessão ou sessão padrão do Alta Potência -> modo guiado ativo
    return true
  })

  const [guidedStates, setGuidedStates] = useState<RaioXQuestionState[]>(() => {
    const qs = (initialSession as any)?.question_states
    if (Array.isArray(qs) && qs.length === RAIOX_QUESTIONS.length) {
      return qs
    }
    return initRaioXStates()
  })
  const [guidedCompleted, setGuidedCompleted] = useState<boolean>(
    Boolean(initialSession.completed_guided || raioxAllTraversed(guidedStates)),
  )
  const [isFinishingGuided, setIsFinishingGuided] = useState(false)

  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages, isAiThinking])

  // Inicialização e Retomada do Modo Guiado
  useEffect(() => {
    if (!isGuidedMode) return

    let cancelled = false
    const initGuided = async () => {
      try {
        const states = await ensureRaioXStates(session)
        if (cancelled) return
        setGuidedStates(states)
        const allDone = raioxAllTraversed(states) || Boolean(session.completed_guided)
        setGuidedCompleted(allDone)

        // Se ainda não há mensagens da inteligência, dispara o primeiro speech da IA para enviar Q1
        const hasAiMessage = messages.some((m) => m.author === 'inteligencia')
        if (!hasAiMessage && !allDone) {
          setIsAiThinking(true)
          try {
            const aiReply = await requestConversadorSpeech(session.id, undefined, { guided: true })
            if (cancelled) return
            const aiMsg: AnamnesisMessage = {
              id: aiReply.message_id,
              session_id: session.id,
              participant_id: session.participant_id,
              author: 'inteligencia',
              text: aiReply.speech,
              origin: 'sistema',
              transcription_status: 'nao_aplica',
              created: aiReply.created,
              updated: aiReply.created,
            }
            setMessages((prev) => [...prev, aiMsg])
            if (Array.isArray(aiReply.question_states)) {
              setGuidedStates(aiReply.question_states)
              persistRaioXStates(session, aiReply.question_states)
            }
            if (aiReply.all_traversed) {
              setGuidedCompleted(true)
            }
          } catch (err) {
            console.error('[initGuided speech error]', err)
          } finally {
            if (!cancelled) setIsAiThinking(false)
          }
        }
      } catch (err) {
        console.error('[initGuided error]', err)
      }
    }

    initGuided()
    return () => {
      cancelled = true
    }
  }, [session.id, isGuidedMode])

  // Setup Web Speech API para Ditado com deduplicação de transcrição contínua
  const baseTextBeforeDictationRef = useRef<string>('')
  const lastFinalTranscriptRef = useRef<string>('')

  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition()
      recognition.continuous = true
      recognition.interimResults = true
      recognition.lang = 'pt-BR'

      recognition.onresult = (event: any) => {
        let accumulatedFinal = ''
        let currentInterim = ''

        // Reconstitui o resultado cumulativo da sessão de reconhecimento atual
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i]
          const piece = res[0] && res[0].transcript ? res[0].transcript.trim() : ''
          if (!piece) continue

          if (res.isFinal) {
            accumulatedFinal = accumulatedFinal ? `${accumulatedFinal} ${piece}` : piece
          } else {
            currentInterim = currentInterim ? `${currentInterim} ${piece}` : piece
          }
        }

        lastFinalTranscriptRef.current = accumulatedFinal

        // Combina o texto prévio com o que foi reconhecido nesta sessão de ditado
        const base = baseTextBeforeDictationRef.current.trim()
        const fullDictated = [accumulatedFinal, currentInterim].filter(Boolean).join(' ').trim()

        if (base && fullDictated) {
          setTextInput(`${base} ${fullDictated}`)
        } else if (fullDictated) {
          setTextInput(fullDictated)
        } else {
          setTextInput(base)
        }
      }

      recognition.onerror = (err: any) => {
        console.error('[WebSpeech error]', err)
        setIsDictating(false)
      }

      recognition.onend = () => {
        setIsDictating(false)
      }

      speechRecognitionRef.current = recognition
    }
  }, [])

  // Toggle Ditado
  const handleToggleDictation = () => {
    if (!speechRecognitionRef.current) {
      alert(
        'Seu navegador não possui suporte ao ditado por voz nativo. Você pode usar a gravação de áudio.',
      )
      return
    }

    if (isDictating) {
      speechRecognitionRef.current.stop()
      setIsDictating(false)
    } else {
      try {
        // Fixa a base anterior ao início da fala para nunca duplicar na reconexão
        baseTextBeforeDictationRef.current = textInput.trim()
        lastFinalTranscriptRef.current = ''
        speechRecognitionRef.current.start()
        setIsDictating(true)
      } catch (err) {
        console.error('[Dictation start error]', err)
      }
    }
  }

  // Gravação de Áudio via getUserMedia + MediaRecorder
  const startRecording = async () => {
    if (!hasConsentedAudio) {
      setShowConsentModal(true)
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      // Seleção robusta de mimeType: webm no Chrome/Android, mp4/aac no Safari/iOS
      let mimeType = 'audio/webm'
      if (typeof MediaRecorder !== 'undefined') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
          mimeType = 'audio/webm;codecs=opus'
        } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
          mimeType = 'audio/mp4'
        } else if (MediaRecorder.isTypeSupported('audio/aac')) {
          mimeType = 'audio/aac'
        }
      }

      const recorder = new MediaRecorder(stream, { mimeType })
      mediaRecorderRef.current = recorder
      audioChunksRef.current = []

      // Gravação em blocos para sobreviver a interrupção no iOS
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      recorder.onstop = () => {
        const fullBlob = new Blob(audioChunksRef.current, { type: mimeType })
        setAudioBlob(fullBlob)
        stream.getTracks().forEach((track) => track.stop())
      }

      // Intervalo de chunks a cada 1000ms
      recorder.start(1000)
      setIsRecording(true)
      setRecordingSeconds(0)

      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          // Limite client-side ~15 min (900s)
          if (prev >= 900) {
            stopRecording()
            return prev
          }
          return prev + 1
        })
      }, 1000)
    } catch (err: any) {
      console.error('[getUserMedia error]', err)
      alert(
        'Não foi possível acessar seu microfone. Verifique as permissões do seu navegador para continuar ou digite sua resposta.',
      )
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop()
      setIsRecording(false)
      clearInterval(recordingTimerRef.current)
    }
  }

  const cancelRecording = () => {
    stopRecording()
    setAudioBlob(null)
    setRecordingSeconds(0)
  }

  const handleConsentConfirmed = async () => {
    setHasConsentedAudio(true)
    setShowConsentModal(false)
    await saveAudioConsent(session.id)
    startRecording()
  }

  // Seleção de Arquivos / Anexos
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files).slice(0, 5)
      setSelectedFiles(filesArray)
    }
  }

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  // Envio unificado da mensagem do participante
  const handleSendMessage = async () => {
    const trimmedText = textInput.trim()
    const hasAudio = Boolean(audioBlob)
    const hasFiles = selectedFiles.length > 0

    if (!trimmedText && !hasAudio && !hasFiles) return

    // Se o ditado estiver ativo ao enviar, parar o reconhecimento de voz
    if (isDictating && speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop()
      } catch {
        /* intentionally ignored */
      }
      setIsDictating(false)
    }
    baseTextBeforeDictationRef.current = ''
    lastFinalTranscriptRef.current = ''

    setIsSending(true)

    try {
      let origin: 'digitado' | 'ditado' | 'transcrito' = 'digitado'
      if (hasAudio) origin = 'transcrito'
      else if (isDictating) origin = 'ditado'

      // 1. Ordem segura obrigatória: Salvar áudio original + mensagem persistida (status=pendente)
      const newMsg = await sendParticipantMessage({
        sessionId: session.id,
        participantId: session.participant_id,
        text: trimmedText || (hasAudio ? 'Áudio enviado' : ''),
        origin: origin,
        audioFile: audioBlob || undefined,
        audioDuration: recordingSeconds || undefined,
        attachments: hasFiles ? selectedFiles : undefined,
      })

      // Atualizar lista local
      setMessages((prev) => [...prev, newMsg])

      // Limpar campos
      setTextInput('')
      setAudioBlob(null)
      setSelectedFiles([])
      setRecordingSeconds(0)

      // 2. Se for áudio, disparar STT logo após salvar
      let finalParticipantText = trimmedText
      if (hasAudio && newMsg.audio_file) {
        const transcribeRes = await transcribeAudioMessage(newMsg.id)
        if (transcribeRes.status === 'concluida' && transcribeRes.text) {
          finalParticipantText = transcribeRes.text
          setMessages((prev) =>
            prev.map((m) =>
              m.id === newMsg.id
                ? {
                    ...m,
                    transcription_status: 'concluida',
                    transcription_raw: transcribeRes.text,
                    text: transcribeRes.text,
                  }
                : m,
            ),
          )
        } else {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === newMsg.id
                ? {
                    ...m,
                    transcription_status: 'falha',
                    transcription_error: transcribeRes.error,
                  }
                : m,
            ),
          )
        }
      }

      // 3. Chamar Conversador
      setIsAiThinking(true)
      const aiReply = await requestConversadorSpeech(
        session.id,
        newMsg.id,
        isGuidedMode ? { guided: true } : undefined,
      )

      const aiMsg: AnamnesisMessage = {
        id: aiReply.message_id,
        session_id: session.id,
        participant_id: session.participant_id,
        author: 'inteligencia',
        text: aiReply.speech,
        origin: 'sistema',
        transcription_status: 'nao_aplica',
        created: aiReply.created,
        updated: aiReply.created,
      }
      setMessages((prev) => [...prev, aiMsg])
      setIsAiThinking(false)

      // Atualiza estados no modo guiado
      if (isGuidedMode) {
        if (Array.isArray(aiReply.question_states)) {
          setGuidedStates(aiReply.question_states)
          persistRaioXStates(session, aiReply.question_states)
        }
        if (aiReply.all_traversed) {
          setGuidedCompleted(true)
        }
      } else if (aiReply.is_ready_for_synthesis) {
        // Modo livre legado: se a inteligência indicou prontidão para síntese
        handleTriggerSynthesis()
      }
    } catch (err: any) {
      console.error('[handleSendMessage error]', err)
      alert('Erro ao enviar mensagem: ' + (err.message || 'Tente novamente.'))
    } finally {
      setIsSending(false)
      setIsAiThinking(false)
    }
  }

  // Salvar correção feita pelo participante na transcrição
  const handleSaveCorrection = async (messageId: string) => {
    try {
      const updated = await updateMessageCorrection(messageId, editingText)
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, corrected_text: updated.corrected_text } : m,
        ),
      )
      setEditingMessageId(null)
      setEditingText('')
    } catch (err: any) {
      alert('Erro ao salvar correção: ' + err.message)
    }
  }

  // Ação explícita do botão "Prefiro responder depois" (Modo Guiado)
  const handleSkipQuestion = async () => {
    if (isSending || isAiThinking) return
    setIsSending(true)

    try {
      // 1. Salva mensagem do participante com o texto "Prefiro responder depois."
      const skipText = 'Prefiro responder depois.'
      const newMsg = await sendParticipantMessage({
        sessionId: session.id,
        participantId: session.participant_id,
        text: skipText,
        origin: 'digitado',
      })

      setMessages((prev) => [...prev, newMsg])
      setTextInput('')
      setAudioBlob(null)
      setSelectedFiles([])

      // 2. Chama Conversador com skip: true (o hook já reconhece a frase ou o flag)
      setIsAiThinking(true)
      const aiReply = await requestConversadorSpeech(session.id, newMsg.id, {
        guided: true,
        skip: true,
      })

      const aiMsg: AnamnesisMessage = {
        id: aiReply.message_id,
        session_id: session.id,
        participant_id: session.participant_id,
        author: 'inteligencia',
        text: aiReply.speech,
        origin: 'sistema',
        transcription_status: 'nao_aplica',
        created: aiReply.created,
        updated: aiReply.created,
      }
      setMessages((prev) => [...prev, aiMsg])

      if (Array.isArray(aiReply.question_states)) {
        setGuidedStates(aiReply.question_states)
        persistRaioXStates(session, aiReply.question_states)
      }
      if (aiReply.all_traversed) {
        setGuidedCompleted(true)
      }
    } catch (err: any) {
      console.error('[handleSkipQuestion error]', err)
      alert('Não foi possível registrar o adiamento: ' + (err.message || 'Tente novamente.'))
    } finally {
      setIsSending(false)
      setIsAiThinking(false)
    }
  }

  // Conclusão do modo guiado (Botão "Acessar minha jornada" no encerramento)
  const handleFinishGuidedJourney = async () => {
    setIsFinishingGuided(true)
    try {
      await completeAnamnesisSession(session.id)
      onCompleted(null)
    } catch (err: any) {
      console.error('[handleFinishGuidedJourney error]', err)
      // Fallback: se falhar a chamada, libera a jornada localmente
      onCompleted(null)
    } finally {
      setIsFinishingGuided(false)
    }
  }

  // Disparo manual ou sugerido da Síntese (Modo Livre)
  const handleTriggerSynthesis = async (notes?: string) => {
    setIsSynthesizing(true)
    try {
      const result = await requestSynthesis(session.id, notes)
      setCurrentSynthesis(result.version)
      setShowSynthesisModal(true)
      setShowAdjustmentInput(false)
      setAdjustmentText('')
    } catch (err: any) {
      alert('Falha ao organizar a síntese: ' + err.message)
    } finally {
      setIsSynthesizing(false)
    }
  }

  // Validação explícita ("Sim, me representa")
  const handleConfirmSynthesis = async () => {
    if (!currentSynthesis) return
    setIsValidating(true)
    try {
      const res = await validateSynthesisAndCreatePointA({
        sessionId: session.id,
        versionNumber: currentSynthesis.version_number,
      })
      setShowSynthesisModal(false)
      onCompleted(res)
    } catch (err: any) {
      alert('Falha ao registrar o Ponto A: ' + err.message)
    } finally {
      setIsValidating(false)
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-8rem)] max-w-4xl mx-auto bg-white rounded-3xl border border-stone-200/90 shadow-lg overflow-hidden">
      {/* Top Header da Conversa */}
      <div className="px-6 py-4 bg-stone-900 text-white flex items-center justify-between border-b border-stone-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-metanoia-orange-500 flex items-center justify-center text-white font-serif font-bold shrink-0">
            AP
          </div>
          <div>
            <h2 className="font-serif font-bold text-base sm:text-lg leading-tight">
              {isGuidedMode ? 'Raio-X do Negócio' : 'Conversa Inicial • Alta Potência'}
            </h2>
            <p className="text-xs text-stone-300">
              {isGuidedMode
                ? 'Conhecendo você, seu negócio e aquilo que deseja construir'
                : 'Conhecendo você, seu negócio e o momento que estão vivendo'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {/* Progresso Discreto no Modo Guiado: quantas perguntas foram percorridas das 7 */}
          {isGuidedMode && (
            <div className="flex items-center gap-2 bg-stone-800/80 px-3 py-1.5 rounded-full border border-stone-700/60 text-xs">
              <span className="text-stone-400 font-medium">Progresso:</span>
              <span className="font-semibold text-metanoia-orange-300">
                {raioxProgress(guidedStates)} de {RAIOX_QUESTIONS.length}
              </span>
            </div>
          )}

          {/* Botão Ver Síntese apenas no modo livre legado */}
          {!isGuidedMode && messages.length >= 4 && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => handleTriggerSynthesis()}
              disabled={isSynthesizing}
              className="bg-white/10 text-white border-white/20 hover:bg-white/20 text-xs"
            >
              {isSynthesizing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Organizando...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5 mr-1.5 text-metanoia-orange-400" />
                  Ver Síntese
                </>
              )}
            </Button>
          )}
        </div>
      </div>

      {/* Área de Mensagens (Timeline) */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-stone-50/50">
        {messages.map((msg) => {
          const isParticipant = msg.author === 'participante'
          const isCorrecting = editingMessageId === msg.id

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isParticipant ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[85%] sm:max-w-[75%] rounded-2xl p-4 sm:p-5 space-y-2 shadow-2xs ${
                  isParticipant
                    ? 'bg-stone-900 text-white rounded-tr-xs'
                    : 'bg-white text-stone-900 border border-stone-200/80 rounded-tl-xs'
                }`}
              >
                {/* Cabeçalho do balão */}
                <div className="flex items-center justify-between gap-2 text-[11px] opacity-70">
                  <span className="font-medium">
                    {isParticipant ? participant.name : 'Conversador Metanoia'}
                  </span>
                  <span>{format(new Date(msg.created), 'HH:mm')}</span>
                </div>

                {/* Player de áudio se houver */}
                {msg.audio_file && (
                  <div className="pt-1">
                    <audio
                      controls
                      src={`${import.meta.env.VITE_POCKETBASE_URL}/api/files/anamnesis_messages/${msg.id}/${msg.audio_file}`}
                      className="w-full h-8"
                    />
                    {msg.transcription_status === 'pendente' && (
                      <div className="flex items-center gap-1.5 text-[11px] text-metanoia-orange-400 mt-1">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Transcrevendo áudio...</span>
                      </div>
                    )}
                    {msg.transcription_status === 'falha' && (
                      <div className="p-2 mt-1 rounded bg-stone-800/80 border border-stone-700 text-[11px] text-stone-300 space-y-1">
                        <p className="text-amber-300 font-medium">
                          Áudio gravado e preservado com sucesso.
                        </p>
                        <p className="text-[10px] text-stone-400">
                          {msg.transcription_error?.includes('OPENAI_API_KEY')
                            ? 'Transcrição automática indisponível no momento. Sua gravação foi arquivada.'
                            : msg.transcription_error || 'Transcrição automática indisponível.'}
                        </p>
                        {!msg.transcription_error?.includes('OPENAI_API_KEY') && (
                          <Button
                            variant="link"
                            size="sm"
                            onClick={() => transcribeAudioMessage(msg.id)}
                            className="h-auto p-0 text-metanoia-orange-300 underline text-[11px]"
                          >
                            Tentar novamente
                          </Button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Texto da mensagem */}
                {!isCorrecting ? (
                  <div className="space-y-1">
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">
                      {msg.corrected_text || msg.text}
                    </p>
                    {msg.corrected_text && (
                      <span className="text-[10px] text-stone-400 italic block">
                        (Corrigido por você)
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2 pt-1">
                    <Textarea
                      value={editingText}
                      onChange={(e) => setEditingText(e.target.value)}
                      rows={3}
                      className="text-xs bg-stone-800 text-white border-stone-700"
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditingMessageId(null)}
                        className="h-7 text-xs text-stone-300"
                      >
                        Cancelar
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleSaveCorrection(msg.id)}
                        className="h-7 text-xs bg-metanoia-orange-500 hover:bg-metanoia-orange-600 text-white"
                      >
                        Salvar Correção
                      </Button>
                    </div>
                  </div>
                )}

                {/* Anexos */}
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-1.5">
                    {msg.attachments.map((file, i) => (
                      <a
                        key={i}
                        href={`${import.meta.env.VITE_POCKETBASE_URL}/api/files/anamnesis_messages/${msg.id}/${file}`}
                        target="_blank"
                        rel="noreferrer"
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs transition-colors ${
                          isParticipant
                            ? 'bg-white/10 hover:bg-white/20 text-stone-200'
                            : 'bg-stone-100 hover:bg-stone-200 text-stone-700'
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span className="truncate max-w-[140px]">{file}</span>
                      </a>
                    ))}
                  </div>
                )}

                {/* Botão para corrigir transcrição se participante */}
                {isParticipant &&
                  msg.origin === 'transcrito' &&
                  msg.transcription_status === 'concluida' &&
                  !isCorrecting && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMessageId(msg.id)
                          setEditingText(msg.corrected_text || msg.text || '')
                        }}
                        className="text-[10px] text-stone-400 hover:text-white flex items-center gap-1"
                      >
                        <Edit2 className="w-3 h-3" /> Corrigir texto
                      </button>
                    </div>
                  )}
              </div>
            </div>
          )
        })}

        {isAiThinking && (
          <div className="flex items-center gap-2 text-stone-500 text-xs py-2 px-3 bg-white/70 rounded-full w-fit border border-stone-200 shadow-2xs">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-metanoia-orange-500" />
            <span>Conversador ouvindo e organizando sua fala...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Barra de Entrada de Resposta */}
      <div className="p-4 bg-white border-t border-stone-200 space-y-3">
        {/* Preview de arquivos selecionados */}
        {selectedFiles.length > 0 && (
          <div className="flex flex-wrap gap-2 pb-1">
            {selectedFiles.map((f, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs bg-stone-100 text-stone-800 border border-stone-200"
              >
                <FileText className="w-3.5 h-3.5 text-stone-500" />
                <span className="truncate max-w-[160px]">{f.name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(i)}
                  className="hover:text-red-600 ml-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Barra de gravação de áudio ativa */}
        {isRecording && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between animate-pulse">
            <div className="flex items-center gap-2 text-red-700 text-xs font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
              <span>
                Gravando áudio: {Math.floor(recordingSeconds / 60)}:
                {(recordingSeconds % 60).toString().padStart(2, '0')}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={cancelRecording}
                className="h-8 text-xs text-red-700 hover:bg-red-100"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                onClick={stopRecording}
                className="h-8 text-xs bg-red-600 hover:bg-red-700 text-white"
              >
                <Square className="w-3.5 h-3.5 mr-1 fill-current" />
                Concluir gravação
              </Button>
            </div>
          </div>
        )}

        {/* Áudio pronto para envio */}
        {audioBlob && !isRecording && (
          <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 text-stone-700">
              <Volume2 className="w-4 h-4 text-metanoia-orange-500" />
              <span>Áudio gravado pronto para envio ({recordingSeconds}s)</span>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setAudioBlob(null)}
              className="h-7 text-xs text-stone-500 hover:text-red-600"
            >
              Descartar
            </Button>
          </div>
        )}

        {/* Bloco de Ação / Opção "Prefiro responder depois" no Modo Guiado */}
        {isGuidedMode && !guidedCompleted && (
          <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
            <span className="text-[11px] text-stone-400">
              Se esta pergunta não fizer sentido agora, você pode deixá-la para depois.
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleSkipQuestion}
              disabled={isSending || isAiThinking}
              className="text-xs text-stone-600 hover:text-stone-900 hover:bg-stone-100 font-medium h-7 px-2.5 rounded-lg border border-dashed border-stone-300"
            >
              {RAIOX_SKIP_BUTTON_LABEL}
            </Button>
          </div>
        )}

        {/* Card de Conclusão se guiado e completado */}
        {isGuidedMode && guidedCompleted ? (
          <div className="p-4 sm:p-5 bg-stone-900 text-white rounded-2xl border border-stone-800 space-y-4">
            <div className="space-y-2">
              <p className="text-sm sm:text-base leading-relaxed text-stone-200 whitespace-pre-wrap font-serif">
                {RAIOX_CLOSING_TEXT}
              </p>
            </div>
            {/* Botão "Acessar minha jornada" apenas quando a jornada já está
                liberada (Ponto A vigente / fluxo legado). No modo enxuto
                ("só Raio-X") o participante ainda não tem acesso — o Raio-X
                precisa ser validado pelo educador — então o fechamento mostra
                somente a mensagem. */}
            {hasJourneyAccess && (
              <div className="flex justify-end pt-1">
                <Button
                  type="button"
                  onClick={handleFinishGuidedJourney}
                  disabled={isFinishingGuided}
                  className="bg-metanoia-orange-500 hover:bg-metanoia-orange-600 text-white font-medium text-xs sm:text-sm px-6 py-2.5 rounded-xl shadow-xs shrink-0 w-full sm:w-auto"
                >
                  {isFinishingGuided ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Acessando jornada...
                    </>
                  ) : (
                    'Acessar minha jornada'
                  )}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-end gap-2">
            {/* Botão de Anexo */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              multiple
              className="hidden"
              accept="image/*,.pdf,.doc,.docx"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              title="Anexar arquivo, foto ou organograma"
              className="shrink-0 h-11 w-11 rounded-xl text-stone-500 hover:text-stone-900 border-stone-200"
            >
              <Paperclip className="w-5 h-5" />
            </Button>

            {/* Botão de Ditado (Web Speech) */}
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={handleToggleDictation}
              title={isDictating ? 'Parar ditado' : 'Ditar texto por voz'}
              className={`shrink-0 h-11 w-11 rounded-xl border-stone-200 ${
                isDictating
                  ? 'bg-red-50 text-red-600 border-red-300 animate-pulse'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              <Mic className="w-5 h-5" />
            </Button>

            {/* Botão de Gravação de Áudio Preservado */}
            {!isRecording && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={startRecording}
                title="Gravar áudio com transcrição"
                className="shrink-0 h-11 w-11 rounded-xl text-stone-500 hover:text-stone-900 border-stone-200"
              >
                <Volume2 className="w-5 h-5" />
              </Button>
            )}

            {/* Campo Único de Resposta */}
            <div className="flex-1">
              <Textarea
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    handleSendMessage()
                  }
                }}
                placeholder="Escreva ou fale do seu jeito..."
                rows={2}
                className="w-full resize-none text-sm border-stone-200 focus-visible:ring-metanoia-orange-500 rounded-xl"
              />
            </div>

            {/* Botão Enviar */}
            <Button
              type="button"
              onClick={handleSendMessage}
              disabled={
                isSending ||
                isAiThinking ||
                (!textInput.trim() && !audioBlob && selectedFiles.length === 0)
              }
              className="h-11 px-5 rounded-xl bg-metanoia-orange-500 hover:bg-metanoia-orange-600 text-white shrink-0 font-medium text-xs sm:text-sm"
            >
              {isSending ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <span className="hidden sm:inline mr-1.5">Enviar</span>
                  <Send className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        )}
      </div>

      {/* Modal de Consentimento de Gravação */}
      <Dialog open={showConsentModal} onOpenChange={setShowConsentModal}>
        <DialogContent className="sm:rounded-2xl max-w-md">
          <DialogHeader>
            <div className="w-10 h-10 rounded-full bg-metanoia-orange-50 flex items-center justify-center text-metanoia-orange-600 mb-2">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <DialogTitle className="font-serif font-bold text-xl text-stone-900">
              Gravação de Áudio na Jornada
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm text-stone-600 leading-relaxed pt-2">
              Sua fala será gravada e preservada em sua jornada. Usamos um serviço de transcrição
              automática para que a inteligência compreenda o conteúdo do que você disse.
              <br />
              <br />
              Você sempre poderá corrigir a transcrição, digitar ou usar o ditado se preferir.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 pt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowConsentModal(false)}
              className="text-xs"
            >
              Prefiro digitar
            </Button>
            <Button
              size="sm"
              onClick={handleConsentConfirmed}
              className="bg-metanoia-orange-500 hover:bg-metanoia-orange-600 text-white text-xs"
            >
              Compreendi e autorizo
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Síntese e Validação */}
      <Dialog open={showSynthesisModal} onOpenChange={setShowSynthesisModal}>
        <DialogContent className="max-w-3xl w-[95vw] p-0 overflow-hidden sm:rounded-2xl max-h-[90vh] flex flex-col">
          <DialogHeader className="p-6 pb-4 bg-stone-900 text-white">
            <div className="flex items-center gap-2 text-metanoia-orange-400 text-xs font-semibold uppercase tracking-wider">
              <Sparkles className="w-4 h-4" />
              <span>Devolução da Inteligência</span>
            </div>
            <DialogTitle className="text-2xl font-serif font-bold text-white tracking-tight">
              O que compreendi da nossa conversa
            </DialogTitle>
            <DialogDescription className="text-stone-300 text-xs sm:text-sm">
              Organizamos suas falas nas seções abaixo para confirmar se estamos na mesma página.
            </DialogDescription>
          </DialogHeader>

          <div className="p-6 space-y-5 overflow-y-auto flex-1 text-xs sm:text-sm">
            {currentSynthesis ? (
              <div className="space-y-4">
                {/* 1. MEU NEGÓCIO */}
                <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
                  <span className="font-serif font-bold text-xs uppercase tracking-wider text-stone-900 block">
                    MEU NEGÓCIO
                  </span>
                  <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
                    {currentSynthesis.sections.meu_negocio.texto}
                  </p>
                </div>

                {/* 2. QUANDO ESTAMOS FUNCIONANDO BEM... */}
                <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
                  <span className="font-serif font-bold text-xs uppercase tracking-wider text-stone-900 block">
                    QUANDO ESTAMOS FUNCIONANDO BEM...
                  </span>
                  <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
                    {currentSynthesis.sections.quando_funciona_bem.texto}
                  </p>
                </div>

                {/* 3. HOJE, O QUE MAIS MERECE MINHA ATENÇÃO... */}
                <div className="p-4 rounded-xl bg-metanoia-orange-50/70 border border-metanoia-orange-200 space-y-1.5">
                  <span className="font-serif font-bold text-xs uppercase tracking-wider text-metanoia-orange-900 block">
                    HOJE, O QUE MAIS MERECE MINHA ATENÇÃO...
                  </span>
                  <p className="text-stone-800 leading-relaxed whitespace-pre-wrap">
                    {currentSynthesis.sections.desafio_atual.texto}
                  </p>
                </div>

                {/* 4. NESTE PERCURSO QUERO CONSTRUIR... */}
                <div className="p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-1.5">
                  <span className="font-serif font-bold text-xs uppercase tracking-wider text-stone-900 block">
                    NESTE PERCURSO QUERO CONSTRUIR...
                  </span>
                  <p className="text-stone-700 leading-relaxed whitespace-pre-wrap">
                    {currentSynthesis.sections.quero_construir.texto}
                  </p>
                </div>

                {/* 5. VOU SENTIR QUE VALEU A PENA SE... */}
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <span className="font-serif font-bold text-xs uppercase tracking-wider text-emerald-900 block">
                    VOU SENTIR QUE VALEU A PENA SE...
                  </span>
                  <p className="text-stone-800 leading-relaxed whitespace-pre-wrap">
                    {currentSynthesis.sections.valeu_a_pena.texto}
                  </p>
                </div>

                {/* 6. O QUE DESEJO CONSTRUIR (Ponto B: visão de futuro, transformações, conquistas) */}
                {currentSynthesis.sections.desejo_construir && (
                  <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
                    <span className="font-serif font-bold text-xs uppercase tracking-wider text-indigo-900 block">
                      O QUE DESEJO CONSTRUIR
                    </span>
                    <p className="text-stone-800 leading-relaxed whitespace-pre-wrap">
                      {currentSynthesis.sections.desejo_construir.texto}
                    </p>
                  </div>
                )}

                {/* 7. O QUE ESPERO DA METANOIA (Ponto B: expectativas) */}
                {currentSynthesis.sections.espero_da_metanoia && (
                  <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-1.5">
                    <span className="font-serif font-bold text-xs uppercase tracking-wider text-indigo-900 block">
                      O QUE ESPERO DA METANOIA
                    </span>
                    <p className="text-stone-800 leading-relaxed whitespace-pre-wrap">
                      {currentSynthesis.sections.espero_da_metanoia.texto}
                    </p>
                  </div>
                )}

                {/* Bloco de Ajuste se solicitado */}
                {showAdjustmentInput && (
                  <div className="p-4 rounded-xl bg-stone-100 border border-stone-300 space-y-2 animate-fadeIn">
                    <span className="font-bold text-xs text-stone-800 block">
                      O que você gostaria de ajustar ou complementar?
                    </span>
                    <Textarea
                      value={adjustmentText}
                      onChange={(e) => setAdjustmentText(e.target.value)}
                      placeholder="Ex: No meu negócio, faltou mencionar que também exportamos para o Paraguai..."
                      rows={3}
                      className="text-xs bg-white"
                    />
                    <div className="flex justify-end gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setShowAdjustmentInput(false)}
                        className="text-xs"
                      >
                        Cancelar
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => handleTriggerSynthesis(adjustmentText)}
                        disabled={isSynthesizing || !adjustmentText.trim()}
                        className="bg-stone-900 hover:bg-stone-800 text-white text-xs"
                      >
                        {isSynthesizing ? (
                          <>
                            <Loader2 className="w-3 h-3 animate-spin mr-1" />
                            Gerando nova versão...
                          </>
                        ) : (
                          'Gerar nova versão da síntese'
                        )}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-12 text-center text-stone-400">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
                <p className="mt-2">Organizando sua síntese...</p>
              </div>
            )}
          </div>

          <DialogFooter className="p-5 border-t border-stone-200 bg-stone-50/70 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-stone-500 font-medium">
              Está fiel ao que você quis me contar?
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAdjustmentInput(true)}
                disabled={isValidating || showAdjustmentInput}
                className="text-xs border-stone-300"
              >
                Quero ajustar
              </Button>
              <Button
                size="sm"
                onClick={handleConfirmSynthesis}
                disabled={isValidating || !currentSynthesis}
                className="bg-metanoia-orange-500 hover:bg-metanoia-orange-600 text-white text-xs font-semibold px-4"
              >
                {isValidating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                    Registrando Ponto A...
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-3.5 h-3.5 mr-1.5" />
                    Sim, me representa
                  </>
                )}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
