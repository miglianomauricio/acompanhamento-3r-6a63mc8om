import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  Mic,
  Square,
  StopCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import pb from '@/lib/pocketbase/client'
import { useToast } from '@/hooks/use-toast'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import {
  fetchPublicApplicationState,
  submitPublicAnswers,
  submitAnswerAudio,
  type PublicApplicationState,
} from '@/services/structured-applications'

type Phase = 'loading' | 'welcome' | 'form' | 'review' | 'done' | 'closed' | 'error'

function StructuredApplyPublic() {
  const { token = '' } = useParams<{ token: string }>()
  const { toast } = useToast()

  const [phase, setPhase] = useState<Phase>('loading')
  const [state, setState] = useState<PublicApplicationState | null>(null)
  const [error, setError] = useState<string>('')
  const [sectionIdx, setSectionIdx] = useState(0)
  const [answers, setAnswers] = useState<
    Record<number, { text?: string; audio?: File; skip?: boolean }>
  >({})
  const [submitting, setSubmitting] = useState(false)
  const [started, setStarted] = useState(false)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<BlobPart[]>([])
  const [recordingOrder, setRecordingOrder] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    fetchPublicApplicationState(token)
      .then((res) => {
        if (!active) return
        if (res.ok && res.application) {
          setState(res.application)
          setPhase('welcome')
        } else {
          setPhase(res.status === 'closed' ? 'closed' : 'error')
          setError(res.error || '')
        }
      })
      .catch(() => active && setPhase('error'))
    return () => {
      active = false
    }
  }, [token])

  const sections = state?.instrument?.sections ?? []
  const section = sections[sectionIdx]
  const totalQuestions = useMemo(
    () => sections.reduce((acc, s) => acc + (s.questions?.length ?? 0), 0),
    [sections],
  )
  const answeredCount = useMemo(
    () =>
      Object.values(answers).filter((a) => (a.text && a.text.trim()) || a.audio || a.skip).length,
    [answers],
  )

  const persistAnswer = useCallback(
    async (order: number, text?: string, skip?: boolean) => {
      try {
        await pb.send(`/api/structured-applications/${token}/answer`, {
          method: 'POST',
          body: JSON.stringify({ question_order: order, text, skip }),
        })
      } catch {
        /* silencioso — o envio final valida tudo */
      }
      setAnswers((prev) => ({ ...prev, [order]: { ...prev[order], text, skip } }))
    },
    [token],
  )

  const stopRecording = useCallback(async () => {
    const rec = recorderRef.current
    setRecordingOrder(null)
    if (!rec) return
    const order = recordingOrder
    await new Promise<void>((resolve) => {
      rec.onstop = () => resolve()
      rec.stop()
    })
    recorderRef.current = null
    rec.stream?.getTracks().forEach((t) => t.stop())
    const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' })
    chunksRef.current = []
    if (order != null && blob.size > 0) {
      try {
        await submitAnswerAudio(token, order, blob)
        setAnswers((prev) => ({
          ...prev,
          [order]: {
            ...prev[order],
            audio: new File([blob], 'resposta.webm', { type: blob.type }),
          },
        }))
        toast({ title: 'Áudio salvo', description: 'Sua resposta em áudio foi registrada.' })
      } catch {
        toast({ title: 'Não foi possível salvar o áudio', variant: 'destructive' })
      }
    }
  }, [recordingOrder, token, toast])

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
              Obrigado por participar de{' '}
              <span className="font-medium">{state?.application?.name}</span>. Suas respostas são
              confidenciais.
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
  }

  const goPrev = async () => {
    if (recordingOrder != null) await stopRecording()
    if (review) setPhase('form')
    else if (sectionIdx > 0) setSectionIdx((i) => i - 1)
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    try {
      const answered = Object.entries(answers)
        .filter(([, a]) => (a.text && a.text.trim()) || a.audio || a.skip)
        .map(([order, a]) => ({
          question_order: Number(order),
          text: a.skip ? null : a.text?.trim() || null,
          skip: !!a.skip,
        }))
      await submitPublicAnswers(token, { answers: answered })
      setPhase('done')
    } catch (e: any) {
      toast({
        title: 'Erro ao enviar',
        description: e?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{state?.application?.name}</p>
            {state?.company?.name && (
              <p className="truncate text-xs text-muted-foreground">{state.company.name}</p>
            )}
          </div>
          {started && !welcome && (
            <Badge variant="secondary">
              {answeredCount}/{totalQuestions} respondidas
            </Badge>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6">
        {welcome && state && (
          <Card>
            <CardContent className="space-y-4 p-8 text-center">
              <h1 className="text-2xl font-bold">{state.application?.name}</h1>
              {state.instrument?.title && (
                <p className="text-muted-foreground">{state.instrument.title}</p>
              )}
              {state.instrument?.welcome_message && (
                <p className="whitespace-pre-line text-sm text-muted-foreground">
                  {state.instrument.welcome_message}
                </p>
              )}
              <p className="text-sm text-muted-foreground">
                {totalQuestions} perguntas em {sections.length} seções · leva cerca de 10 minutos ·
                você pode revisar antes de enviar.
              </p>
              <Button
                size="lg"
                onClick={() => {
                  setStarted(true)
                  setPhase('form')
                }}
              >
                Começar
              </Button>
            </CardContent>
          </Card>
        )}

        {(phase === 'form' || review) && section && (
          <>
            {!review && (
              <div className="mb-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Seção {sectionIdx + 1} de {sections.length}
                  </span>
                  <span>{section.title}</span>
                </div>
                <Progress value={((sectionIdx + 1) / sections.length) * 100} />
              </div>
            )}
            {review && <h2 className="mb-4 text-lg font-semibold">Revise suas respostas</h2>}
            <div className="space-y-4">
              {(review ? sections : [section]).map((sec) => (
                <div key={sec.order} className="space-y-4">
                  {review && (
                    <p className="text-sm font-medium text-muted-foreground">
                      Seção {sec.order} · {sec.title}
                    </p>
                  )}
                  {sec.questions?.map((q) => {
                    const ans = answers[q.order] ?? {}
                    const disabled = submitting
                    return (
                      <Card key={q.order}>
                        <CardContent className="space-y-3 p-5">
                          <div className="flex items-start gap-2">
                            <span className="mt-0.5 text-xs font-semibold text-muted-foreground">
                              {q.order}.
                            </span>
                            <p className="font-medium">{q.text}</p>
                          </div>
                          {q.answer_type === 'single_choice' && q.options?.length ? (
                            <RadioGroup
                              value={ans.text ?? ''}
                              onValueChange={(v) => persistAnswer(q.order, v)}
                              disabled={disabled}
                              className="gap-2"
                            >
                              {q.options.map((opt) => (
                                <div key={opt.order} className="flex items-center gap-2">
                                  <RadioGroupItem
                                    value={opt.text}
                                    id={`q${q.order}-o${opt.order}`}
                                  />
                                  <Label
                                    htmlFor={`q${q.order}-o${opt.order}`}
                                    className="font-normal cursor-pointer"
                                  >
                                    {opt.text}
                                  </Label>
                                </div>
                              ))}
                            </RadioGroup>
                          ) : q.answer_type === 'long_text' ? (
                            <Textarea
                              rows={4}
                              value={ans.text ?? ''}
                              onChange={(e) =>
                                setAnswers((p) => ({
                                  ...p,
                                  [q.order]: { ...p[q.order], text: e.target.value },
                                }))
                              }
                              onBlur={(e) => persistAnswer(q.order, e.target.value)}
                              disabled={disabled}
                              placeholder="Escreva sua resposta…"
                            />
                          ) : (
                            <div className="flex items-center gap-2">
                              <Input
                                value={ans.text ?? ''}
                                onChange={(e) =>
                                  setAnswers((p) => ({
                                    ...p,
                                    [q.order]: { ...p[q.order], text: e.target.value },
                                  }))
                                }
                                onBlur={(e) => persistAnswer(q.order, e.target.value)}
                                disabled={disabled}
                                placeholder="Escreva aqui…"
                              />
                              <VoiceInputButton
                                onTranscript={(t) => {
                                  const merged = ((ans.text ?? '') + ' ' + t).trim()
                                  setAnswers((p) => ({
                                    ...p,
                                    [q.order]: { ...p[q.order], text: merged },
                                  }))
                                  persistAnswer(q.order, merged)
                                }}
                                disabled={disabled}
                              />
                            </div>
                          )}
                          {q.answer_type === 'audio_or_text' && (
                            <div className="flex items-center gap-2">
                              {recordingOrder === q.order ? (
                                <Button
                                  type="button"
                                  variant="destructive"
                                  size="sm"
                                  onClick={stopRecording}
                                >
                                  <Square className="mr-1 h-4 w-4" /> Parar gravação
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  disabled={disabled}
                                  onClick={async () => {
                                    try {
                                      const stream = await navigator.mediaDevices.getUserMedia({
                                        audio: true,
                                      })
                                      const rec = new MediaRecorder(stream)
                                      chunksRef.current = []
                                      rec.ondataavailable = (e) =>
                                        e.data.size > 0 && chunksRef.current.push(e.data)
                                      rec.start()
                                      recorderRef.current = rec
                                      setRecordingOrder(q.order)
                                    } catch {
                                      toast({
                                        title: 'Microfone indisponível',
                                        variant: 'destructive',
                                      })
                                    }
                                  }}
                                >
                                  <Mic className="mr-1 h-4 w-4" /> Gravar áudio
                                </Button>
                              )}
                              {ans.audio && (
                                <span className="text-xs text-muted-foreground">
                                  Áudio gravado ✓
                                </span>
                              )}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between">
              <Button variant="ghost" onClick={goPrev} disabled={sectionIdx === 0 && !review}>
                <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
              </Button>
              {review ? (
                <Button onClick={handleSubmit} disabled={submitting}>
                  {submitting ? (
                    <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="mr-1 h-4 w-4" />
                  )}
                  Enviar respostas
                </Button>
              ) : (
                <Button onClick={goNext}>
                  {sectionIdx < sections.length - 1 ? (
                    <>
                      Próxima <ArrowRight className="ml-1 h-4 w-4" />
                    </>
                  ) : (
                    <>
                      Revisar <CheckCircle2 className="ml-1 h-4 w-4" />
                    </>
                  )}
                </Button>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}

export default StructuredApplyPublic
