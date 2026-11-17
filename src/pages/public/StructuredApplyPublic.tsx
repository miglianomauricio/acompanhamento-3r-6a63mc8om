import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import {
  completePublicSession,
  fetchPublicApplication,
  fetchPublicSessionState,
  publicAnswerAudioUrl,
  savePublicAnswer,
  startPublicSession,
  type PublicApplicationState,
} from '@/services/structured-applications'

type Phase = 'loading' | 'welcome' | 'form' | 'review' | 'done' | 'closed' | 'error'

interface LocalAnswer {
  text?: string
  selected?: string
  ranked?: string[]
  audioFile?: Blob
  hasAudio?: boolean
}

const SESSION_STORAGE_KEY = 'metanoia_structured_sessions'

function loadStoredSessionToken(appToken: string): string {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return ''
    const map = JSON.parse(raw) as Record<string, string>
    return map[appToken] ?? ''
  } catch {
    return ''
  }
}

function storeSessionToken(appToken: string, sessionToken: string) {
  try {
    const raw = localStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return
    const map = JSON.parse(raw) as Record<string, string>
    map[appToken] = sessionToken
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* melhor esforço */
  }
}

export default function StructuredApplyPublic() {
  const { token = '' } = useParams<{ token: string }>()
  const { toast } = useToast()

  const [phase, setPhase] = useState<Phase>('loading')
  const [state, setState] = useState<PublicApplicationState | null>(null)
  const [error, setError] = useState('')
  const [sectionIdx, setSectionIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<number, LocalAnswer>>({})
  const [submitting, setSubmitting] = useState(false)
  const [sessionToken, setSessionToken] = useState('')
  const [started, setStarted] = useState(false)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const [recordingOrder, setRecordingOrder] = useState<number | null>(null)

  // ---------------------------------------------------------- carga da aplicação
  useEffect(() => {
    let active = true
    fetchPublicApplication(token)
      .then((res) => {
        if (!active) return
        setState(res)
        setPhase('welcome')
      })
      .catch((err: Error) => {
        if (!active) return
        if (/encerrada|não está aberta/i.test(err.message)) {
          setPhase('closed')
        } else {
          setError(err.message)
          setPhase('error')
        }
      })
    return () => {
      active = false
    }
  }, [token])

  const sections = state?.sections ?? []
  const section = sections[sectionIdx]
  const allQuestions = useMemo(() => sections.flatMap((s) => s.questions ?? []), [sections])
  const totalQuestions = allQuestions.length
  const answeredCount = useMemo(
    () =>
      allQuestions.filter((q) => {
        const a = answers[q.order]
        if (!a) return false
        if (q.answer_type === 'escolha_unica') return !!a.selected
        if (q.answer_type === 'ordenacao') return (a.ranked?.length ?? 0) > 0
        return !!(a.text && a.text.trim()) || !!a.audioFile || !!a.hasAudio
      }).length,
    [allQuestions, answers],
  )

  // --------------------------------- retomada: respostas DESTA sessão (só as suas)
  useEffect(() => {
    if (phase !== 'welcome' || !state) return
    const stored = loadStoredSessionToken(token)
    if (!stored) return
    let active = true
    ;(async () => {
      try {
        const res = await fetchPublicSessionState(token, stored)
        if (!active) return
        if (!res.exists) return // sessão local desconhecida: começa do zero
        setSessionToken(stored)
        setStarted(true)
        const next: Record<number, LocalAnswer> = {}
        for (const a of res.answers) {
          const q = allQuestions.find((qq) => qq.order === a.question_order)
          if (!q) continue
          if (q.answer_type === 'escolha_unica') {
            next[q.order] = { ...next[q.order], selected: a.value_text }
          } else if (q.answer_type === 'ordenacao') {
            const ranked = Array.isArray(a.value_json)
              ? (a.value_json as string[]).filter((v) => typeof v === 'string')
              : []
            next[q.order] = { ...next[q.order], ranked }
          } else {
            next[q.order] = {
              ...next[q.order],
              text: a.value_text,
              hasAudio: a.has_audio,
              audioFile: undefined,
            }
          }
        }
        setAnswers((prev) => ({ ...prev, ...next }))
        if (res.completed) setPhase('done')
      } catch {
        /* melhor esforço — a sessão pode ser nova */
      }
    })()
    return () => {
      active = false
    }
  }, [phase, state, token, allQuestions])

  const persistAnswer = useCallback(
    async (order: number, patch: Partial<LocalAnswer>) => {
      setAnswers((prev) => ({ ...prev, [order]: { ...prev[order], ...patch } }))
      if (!sessionToken) return
      const merged = { ...answers[order], ...patch }
      try {
        await savePublicAnswer(token, {
          session_token: sessionToken,
          question_order: order,
          value_text: merged.selected ?? (merged.text ?? '').trim(),
          value_json: merged.ranked ?? undefined,
          audio_file: merged.audioFile,
        })
      } catch {
        /* silencioso: o "Continuar" tenta de novo; envio final valida */
      }
    },
    [sessionToken, token, answers],
  )
  // Guarda a função de persistência mais recente para "Continuar" e envio final.
  const persistRef = useRef(persistAnswer)
  persistRef.current = persistAnswer

  const stopRecording = useCallback(async () => {
    const rec = recorderRef.current
    if (!rec) {
      setRecordingOrder(null)
      return
    }
    const order = recordingOrder
    setRecordingOrder(null)
    await new Promise<void>((resolve) => {
      rec.onstop = () => resolve()
      rec.stop()
    })
    rec.stream?.getTracks().forEach((t) => t.stop())
    recorderRef.current = null
    const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' })
    chunksRef.current = []
    if (order != null && blob.size > 0) {
      setAnswers((prev) => ({
        ...prev,
        [order]: { ...prev[order], audioFile: blob, hasAudio: true },
      }))
    }
  }, [recordingOrder])

  const startRecording = async (order: number) => {
    if (recordingOrder != null) await stopRecording()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const rec = new MediaRecorder(stream)
      chunksRef.current = []
      rec.ondataavailable = (e) => e.data.size > 0 && chunksRef.current.push(e.data)
      rec.start()
      recorderRef.current = rec
      setRecordingOrder(order)
    } catch {
      toast({ title: 'Microfone indisponível', variant: 'destructive' })
    }
  }

  if (phase === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (phase === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
        <Card className="max-w-md text-center">
          <CardContent className="flex flex-col items-center gap-3 p-8">
            <AlertTriangle className="h-10 w-10 text-amber-500" />
            <p className="font-medium">Não foi possível abrir esta pesquisa.</p>
            <p className="text-sm text-muted-foreground">
              {error || 'Verifique o link e tente novamente.'}
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (phase === 'closed') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
        <Card className="max-w-md text-center">
          <CardContent className="flex flex-col items-center gap-3 p-8">
            <CheckCircle2 className="h-10 w-10 text-muted-foreground" />
            <p className="font-medium">Esta coleta já foi encerrada.</p>
            <p className="text-sm text-muted-foreground">Agradecemos o seu interesse.</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (phase === 'done') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
        <Card className="max-w-md text-center">
          <CardContent className="flex flex-col items-center gap-3 p-8">
            <CheckCircle2 className="h-10 w-10 text-green-600" />
            <h1 className="text-xl font-semibold">Respostas enviadas!</h1>
            <p className="text-sm text-muted-foreground">
              Obrigado por participar de <span className="font-medium">{state?.title}</span>. Suas
              respostas são confidenciais.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const welcome = phase === 'welcome'
  const review = phase === 'review'

  const goNext = async () => {
    if (recordingOrder != null) await stopRecording()
    if (sectionIdx < sections.length - 1) setSectionIdx((i) => i + 1)
    else setPhase('review')
    window.scrollTo({ top: 0 })
  }

  const goPrev = async () => {
    if (recordingOrder != null) await stopRecording()
    if (review) setPhase('form')
    else if (sectionIdx > 0) setSectionIdx((i) => i - 1)
    window.scrollTo({ top: 0 })
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      // Cria a sessão agora (ou retoma a existente) e persiste tudo de uma vez.
      let st = sessionToken
      if (!st) {
        const res = await startPublicSession(token, loadStoredSessionToken(token))
        st = res.session_token
        setSessionToken(st)
        storeSessionToken(token, st)
      }
      for (const q of allQuestions) {
        const a = answers[q.order]
        if (!a) continue
        const hasContent =
          q.answer_type === 'escolha_unica'
            ? !!a.selected
            : q.answer_type === 'ordenacao'
              ? (a.ranked?.length ?? 0) > 0
              : !!(a.text && a.text.trim()) || !!a.audioFile || !!a.hasAudio
        if (!hasContent) continue
        await savePublicAnswer(token, {
          session_token: st,
          question_order: q.order,
          value_text:
            q.answer_type === 'escolha_unica' ? (a.selected ?? '') : (a.text ?? '').trim(),
          value_json: a.ranked ?? undefined,
          audio_file: a.audioFile,
        })
      }
      await completePublicSession(token, st)
      try {
        const map = JSON.parse(localStorage.getItem(SESSION_STORAGE_KEY) ?? '{}')
        delete map[token]
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(map))
        localStorage.removeItem(SESSION_STORAGE_KEY)
      } catch {
        /* melhor esforço */
      }
      setPhase('done')
    } catch (e: any) {
      toast({
        title: 'Erro ao enviar',
        description: e?.message || 'Verifique sua conexão e tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header>
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 border-b bg-background px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{state?.title}</p>
            {state?.company_name && (
              <p className="truncate text-xs text-muted-foreground">{state.company_name}</p>
            )}
          </div>
          {started && !welcome && (
            <Badge variant="secondary" className="shrink-0">
              {answeredCount}/{totalQuestions} respondidas
            </Badge>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {welcome && state && (
          <Card>
            <CardContent className="space-y-4 p-8 text-center">
              <h1 className="text-2xl font-bold">{state.title}</h1>
              {state.instrument_title && (
                <p className="text-muted-foreground">{state.instrument_title}</p>
              )}
              {state.welcome_text && (
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {state.welcome_text}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                {totalQuestions} perguntas em {sections.length} seções · leva cerca de 10 minutos ·
                você pode revisar antes de enviar.
              </p>
              <Button
                size="lg"
                onClick={async () => {
                  setPhase('form')
                  try {
                    const res = await startPublicSession(token, loadStoredSessionToken(token))
                    setSessionToken(res.session_token)
                    storeSessionToken(token, res.session_token)
                    setStarted(true)
                  } catch (e: any) {
                    toast({
                      title: e?.message || 'Não foi possível iniciar a participação.',
                      variant: 'destructive',
                    })
                  }
                }}
              >
                Começar
              </Button>
            </CardContent>
          </Card>
        )}

        {!welcome && section && !review && (
          <Card>
            <CardContent className="space-y-5 p-6">
              <div className="space-y-1">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Seção {sectionIdx + 1} de {sections.length}
                </p>
                <h2 className="text-lg font-semibold">{section.title}</h2>
              </div>
              {(section.questions ?? []).map((q) => {
                const a = answers[q.order] ?? {}
                const audioAllowed =
                  q.answer_type === 'texto_ou_audio' || q.answer_type === 'texto_longo'
                return (
                  <div key={q.order} className="space-y-2 rounded-lg border p-4">
                    <p className="font-medium leading-snug">
                      {q.order}. {q.text}
                    </p>
                    {q.complementary_text && (
                      <p className="text-xs text-muted-foreground">{q.complementary_text}</p>
                    )}
                    {q.answer_type === 'escolha_unica' ? (
                      <RadioGroup
                        value={a.selected ?? ''}
                        onValueChange={(v) => persistAnswer(q.order, { selected: v, text: v })}
                        className="gap-2 pt-1"
                      >
                        {(q.options ?? []).map((opt) => (
                          <div key={opt.text} className="flex items-center gap-2">
                            <RadioGroupItem value={opt.text} id={`q${q.order}-o${opt.order}`} />
                            <Label
                              htmlFor={`q${q.order}-o${opt.order}`}
                              className="font-normal cursor-pointer"
                            >
                              {opt.text}
                            </Label>
                          </div>
                        ))}
                      </RadioGroup>
                    ) : q.answer_type === 'ordenacao' ? (
                      <p className="text-xs text-muted-foreground italic">
                        Tipo de resposta ainda não suportado nesta versão.
                      </p>
                    ) : (
                      <div className="space-y-2 pt-1">
                        {q.answer_type === 'texto_curto' ? (
                          <Input
                            value={a.text ?? ''}
                            onChange={(e) => persistAnswer(q.order, { text: e.target.value })}
                            placeholder="Sua resposta"
                          />
                        ) : (
                          <Textarea
                            value={a.text ?? ''}
                            onChange={(e) => persistAnswer(q.order, { text: e.target.value })}
                            placeholder="Escreva aqui (ou grave um áudio)"
                            rows={4}
                          />
                        )}
                        {audioAllowed && (
                          <div className="flex items-center gap-2">
                            {recordingOrder === q.order ? (
                              <Button
                                type="button"
                                size="sm"
                                variant="destructive"
                                onClick={() => stopRecording()}
                              >
                                <Square className="mr-1 h-3.5 w-3.5" />
                                Parar gravação
                                <Loader2 className="ml-1 h-3 w-3 animate-pulse" />
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => startRecording(q.order)}
                              >
                                <Mic className="mr-1 h-3.5 w-3.5" />
                                Gravar áudio
                              </Button>
                            )}
                            <VoiceInputButton
                              onTranscript={(t) =>
                                persistAnswer(q.order, {
                                  text: ((a.text ?? '') + ' ' + t).trim(),
                                })
                              }
                              currentValue={a.text ?? ''}
                              onValueChange={(v) => persistAnswer(q.order, { text: v })}
                              showLabel
                            />
                            {a.hasAudio && !a.audioFile && (
                              <audio
                                controls
                                src={publicAnswerAudioUrl(
                                  {
                                    id: '',
                                    question_id: '',
                                    value_text: '',
                                    value_json: null,
                                    has_audio: true,
                                    audio_url: `/backend/v1/structured/answer-audio/`,
                                  },
                                  sessionToken,
                                )}
                              />
                            )}
                            {a.audioFile && (
                              <audio controls src={URL.createObjectURL(a.audioFile)} />
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )}

        {review && (
          <Card>
            <CardContent className="space-y-4 p-6">
              <h2 className="text-lg font-semibold">Revisão antes de enviar</h2>
              {sections.flatMap((s) =>
                (s.questions ?? []).map((q) => {
                  const a = answers[q.order] ?? {}
                  const preview =
                    q.answer_type === 'escolha_unica'
                      ? a.selected || '—'
                      : q.answer_type === 'ordenacao'
                        ? (a.ranked ?? []).join(' > ') || '—'
                        : (a.text && a.text.trim()) || (a.hasAudio ? 'Áudio gravado' : '—')
                  return (
                    <div key={q.order} className="space-y-0.5 border-b pb-2">
                      <p className="text-sm font-medium">
                        {q.order}. {q.text}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {preview}
                        {a.hasAudio && !a.audioFile ? ' · com áudio salvo' : ''}
                      </p>
                    </div>
                  )
                }),
              )}
              <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={goPrev} disabled={submitting}>
                  <ArrowLeft className="mr-1 h-4 w-4" />
                  Voltar
                </Button>
                <Button onClick={handleSubmit} disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="mr-1 h-4 w-4" />
                  )}
                  Enviar respostas
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {!welcome && !review && section && (
          <div className="mt-4 flex items-center justify-between gap-2">
            <Button variant="outline" onClick={goPrev} disabled={sectionIdx === 0}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              Voltar
            </Button>
            <span className="text-xs text-muted-foreground">
              {answeredCount}/{totalQuestions} respondidas
            </span>
            <Button onClick={goNext}>
              {sectionIdx < sections.length - 1 ? 'Continuar' : 'Revisar'}
              <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        )}
      </main>
    </div>
  )
}
