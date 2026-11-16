import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Loader2, Mic, Square, Upload, X, Play, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Progress } from '@/components/ui/progress'
import { VoiceInputButton } from '@/components/VoiceInputButton'
import {
  fetchPublicApplication,
  startPublicSession,
  fetchPublicSessionState,
  savePublicAnswer,
  completePublicSession,
  publicAnswerAudioUrl,
  type PublicApplicationState,
  type StartSessionResult,
} from '@/services/structured-applications'

// ------------------------------------------------------------- tipos locais
type AnswerType = 'texto_curto' | 'texto_longo' | 'escolha_unica' | 'texto_ou_audio' | 'ordenacao'

interface LocalQuestion {
  text: string
  complementary_text: string
  answer_type: AnswerType
  required: boolean
  order: number // ordem global 1-based
  options: Array<{ text: string; order: number }>
}

interface LocalSection {
  title: string
  order: number
  questions: LocalQuestion[]
}

interface AudioDraft {
  blob: Blob
  filename: string
  url: string
  existedBefore?: boolean
}

const STORAGE_KEY_PREFIX = 'pesquisa_aplicacao_'
const TOTAL_AUDIO_LIMIT_SECONDS = 300 // 5 minutos por resposta

// ------------------------------------------------------------------ helpers
function storageKey(applicationId: string) {
  return STORAGE_KEY_PREFIX + applicationId
}

function flattenQuestions(sections: LocalSection[]): LocalQuestion[] {
  const out: LocalQuestion[] = []
  for (const sec of sections) {
    for (const q of sec.questions) out.push(q)
  }
  return out
}

function formatSeconds(total: number): string {
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

// ------------------------------------------------------------------ página
export default function StructuredApplyPublic() {
  const { token } = useParams<{ token: string }>()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [state, setState] = useState<PublicApplicationState | null>(null)
  const [session, setSession] = useState<StartSessionResult | null>(null)

  const [step, setStep] = useState<'welcome' | 'form' | 'review' | 'done'>('welcome')
  const [sectionIdx, setSectionIdx] = useState(0)
  const [values, setValues] = useState<Record<number, string>>({}) // ordem -> texto
  const [choice, setChoice] = useState<Record<number, string>>({}) // ordem -> opção escolhida
  const [orderSelection, setOrderSelection] = useState<Record<number, string[]>>({})
  const [audioDrafts, setAudioDrafts] = useState<Record<number, AudioDraft>>({})
  const [textMode, setTextMode] = useState<Record<number, boolean>>({}) // ordem -> prefere texto
  const [saving, setSaving] = useState(false)
  const [completing, setCompleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const questions = useMemo<LocalQuestion[]>(() => {
    if (!state) return []
    return flattenQuestions(state.sections as unknown as LocalSection[])
  }, [state])

  // Carrega estado público da aplicação
  useEffect(() => {
    if (!token) return
    let alive = true
    setLoading(true)
    fetchPublicApplication(token)
      .then((st) => {
        if (!alive) return
        setState(st)
      })
      .catch((err) => {
        if (!alive) return
        setLoadError(String(err?.message ?? err))
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [token])

  // Tenta retomar a sessão guardada localmente (independente por respondente)
  useEffect(() => {
    if (!token || !state) return
    let alive = true
    const stored =
      typeof localStorage !== 'undefined'
        ? localStorage.getItem(storageKey(state.application_id))
        : null
    startPublicSession(token, stored ?? undefined)
      .then((s) => {
        if (!alive) return
        setSession(s)
        try {
          localStorage.setItem(storageKey(state.application_id), s.session_token)
        } catch {
          /* noop */
        }
        if (s.completed) {
          setStep('done')
          return
        }
        // Busca respostas já gravadas nesta sessão (retomada após refresh)
        fetchPublicSessionState(token, s.session_token)
          .then((st2) => {
            if (!alive) return
            if (!st2.exists) return
            const nextValues: Record<number, string> = {}
            const nextChoice: Record<number, string> = {}
            const nextOrder: Record<number, string[]> = {}
            const nextAudio: Record<number, AudioDraft> = {}
            for (const a of st2.answers ?? []) {
              const q = questions.find((qq) => qq.order === a.question_order)
              if (!q) continue
              if (q.answer_type === 'texto_curto' || q.answer_type === 'texto_longo') {
                nextValues[q.order] = a.value_text ?? ''
              } else if (q.answer_type === 'escolha_unica') {
                nextChoice[q.order] = a.value_text ?? ''
              } else if (q.answer_type === 'ordenacao') {
                try {
                  nextOrder[q.order] = Array.isArray(a.value_json) ? (a.value_json as string[]) : []
                } catch {
                  nextOrder[q.order] = []
                }
              } else if (q.answer_type === 'texto_ou_audio') {
                nextValues[q.order] = a.value_text ?? ''
                if (a.has_audio && a.audio_url && s.session_token) {
                  nextAudio[q.order] = {
                    blob: new Blob(),
                    filename: a.audio_url,
                    url: publicAnswerAudioUrl(a, s.session_token) ?? '',
                    existedBefore: true,
                  }
                }
                if (a.value_text) setTextMode((prev) => ({ ...prev, [q.order]: true }))
              }
            }
            setValues(nextValues)
            setChoice(nextChoice)
            setOrderSelection(nextOrder)
            setAudioDrafts(nextAudio)
          })
          .catch(() => {
            /* sessão nova */
          })
      })
      .catch((err) => {
        if (!alive) return
        setLoadError(String(err?.message ?? err))
        setLoading(false)
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, state])

  if (loading && !state) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-stone-50">
        <Loader2 className="h-7 w-7 animate-spin text-stone-500" />
        <p className="text-sm text-stone-600">Abrindo pesquisa...</p>
      </div>
    )
  }

  if (loadError || !state) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-stone-50">
        <Card className="max-w-md w-full border-stone-200">
          <CardContent className="py-10 px-6 text-center space-y-3">
            <p className="font-serif text-lg font-semibold text-stone-900">Pesquisa indisponível</p>
            <p className="text-sm text-stone-600">{loadError ?? 'Link inválido.'}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  const totalQuestions = questions.length
  const answeredCount = questions.filter((q) => {
    if (q.answer_type === 'texto_curto' || q.answer_type === 'texto_longo') {
      return (values[q.order] ?? '').trim().length > 0
    }
    if (q.answer_type === 'escolha_unica') return (choice[q.order] ?? '').length > 0
    if (q.answer_type === 'ordenacao')
      return (orderSelection[q.order] ?? []).length === q.options.length
    if (q.answer_type === 'texto_ou_audio') {
      return (values[q.order] ?? '').trim().length > 0 || !!audioDrafts[q.order]
    }
    return false
  }).length
  const progressPercent =
    totalQuestions === 0 ? 0 : Math.round((answeredCount / totalQuestions) * 100)

  // ------------------------------------------------------------- navegação
  const currentSection = state.sections[sectionIdx]
  const currentQuestions = currentSection?.questions ?? []

  const validateSection = (): string | null => {
    for (const q of currentQuestions) {
      if (!q.required) continue
      if (q.answer_type === 'texto_curto' || q.answer_type === 'texto_longo') {
        if (!(values[q.order] ?? '').trim()) return `A pergunta ${q.order} é obrigatória.`
      } else if (q.answer_type === 'escolha_unica') {
        if (!choice[q.order]) return `A pergunta ${q.order} é obrigatória.`
      } else if (q.answer_type === 'ordenacao') {
        if ((orderSelection[q.order] ?? []).length !== q.options.length) {
          return `A pergunta ${q.order} precisa de todas as alternativas ordenadas.`
        }
      } else if (q.answer_type === 'texto_ou_audio') {
        if (!(values[q.order] ?? '').trim() && !audioDrafts[q.order]) {
          return `A pergunta ${q.order} precisa de texto ou áudio.`
        }
      }
    }
    return null
  }

  const persistAnswer = useCallback(
    async (q: LocalQuestion) => {
      if (!token || !session) return
      if (q.answer_type === 'texto_curto' || q.answer_type === 'texto_longo') {
        const val = (values[q.order] ?? '').trim()
        if (!val) return
        await savePublicAnswer(token, {
          session_token: session.session_token,
          question_order: q.order,
          value_text: val,
        })
      } else if (q.answer_type === 'escolha_unica') {
        const val = choice[q.order]
        if (!val) return
        await savePublicAnswer(token, {
          session_token: session.session_token,
          question_order: q.order,
          value_text: val,
        })
      } else if (q.answer_type === 'ordenacao') {
        const arr = orderSelection[q.order] ?? []
        if (arr.length !== q.options.length) return
        await savePublicAnswer(token, {
          session_token: session.session_token,
          question_order: q.order,
          value_json: arr,
          value_text: arr.join(' > '),
        })
      } else if (q.answer_type === 'texto_ou_audio') {
        const val = (values[q.order] ?? '').trim()
        const draft = audioDrafts[q.order]
        if (!val && !draft) return
        if (draft && !draft.existedBefore) {
          await savePublicAnswer(token, {
            session_token: session.session_token,
            question_order: q.order,
            value_text: val,
            audio_file: draft.blob,
          })
        } else {
          await savePublicAnswer(token, {
            session_token: session.session_token,
            question_order: q.order,
            value_text: val,
          })
        }
      }
    },
    [token, session, values, choice, orderSelection, audioDrafts],
  )

  const handleContinue = async () => {
    const problem = validateSection()
    if (problem) {
      setError(problem)
      return
    }
    setError(null)
    setSaving(true)
    try {
      for (const q of currentQuestions) {
        await persistAnswer(q)
      }
      if (sectionIdx + 1 < state.sections.length) {
        setSectionIdx(sectionIdx + 1)
      } else {
        setStep('review')
      }
    } catch (err: any) {
      setError(String(err?.message ?? err) || 'Não foi possível salvar. Tente novamente.')
    } finally {
      setSaving(false)
    }
  }

  const handleBack = () => {
    setError(null)
    if (sectionIdx > 0) setSectionIdx(sectionIdx - 1)
    else setStep('welcome')
  }

  const handleSubmit = async () => {
    // Salva tudo antes de concluir (garante fidelidade das últimas seções)
    setCompleting(true)
    setError(null)
    try {
      for (const sec of state.sections) {
        for (const q of sec.questions) {
          await persistAnswer(q)
        }
      }
      await completePublicSession(token!, session!.session_token)
      setStep('done')
    } catch (err: any) {
      setError(String(err?.message ?? err) || 'Não foi possível concluir. Tente novamente.')
    } finally {
      setCompleting(false)
    }
  }

  // ------------------------------------------------------------- áudio
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [recordingOrder, setRecordingOrder] = useState<number | null>(null)
  const [recordingSeconds, setRecordingSeconds] = useState(0)

  const startRecording = async (order: number) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      let mimeType = ''
      if (typeof MediaRecorder !== 'undefined') {
        if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus'))
          mimeType = 'audio/webm;codecs=opus'
        else if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm'
        else if (MediaRecorder.isTypeSupported('audio/mp4')) mimeType = 'audio/mp4'
      }
      const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      mediaRecorderRef.current = rec
      chunksRef.current = []
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data)
      }
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' })
        const ext = mimeType.indexOf('mp4') >= 0 ? 'm4a' : 'webm'
        setAudioDrafts((prev) => ({
          ...prev,
          [order]: { blob, filename: `resposta.${ext}`, url: URL.createObjectURL(blob) },
        }))
        stream.getTracks().forEach((t) => t.stop())
      }
      rec.start(1000)
      setRecordingOrder(order)
      setRecordingSeconds(0)
      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          if (prev >= TOTAL_AUDIO_LIMIT_SECONDS) {
            stopRecording()
            return prev
          }
          return prev + 1
        })
      }, 1000)
    } catch {
      setError(
        'Não foi possível acessar o microfone. Verifique as permissões ou escreva sua resposta.',
      )
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && recordingOrder !== null) {
      try {
        mediaRecorderRef.current.stop()
      } catch {
        /* noop */
      }
    }
    setRecordingOrder(null)
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }

  const removeAudio = (order: number) => {
    setAudioDrafts((prev) => {
      const next = { ...prev }
      delete next[order]
      return next
    })
  }

  const handleAudioUpload = (order: number, file: File) => {
    if (!file) return
    setAudioDrafts((prev) => ({
      ...prev,
      [order]: { blob: file, filename: file.name, url: URL.createObjectURL(file) },
    }))
  }

  // ------------------------------------------------------------- ordenação
  const moveOption = (q: LocalQuestion, optText: string, dir: -1 | 1) => {
    setOrderSelection((prev) => {
      const arr = [...(prev[q.order] ?? [])]
      // garante que todas as opções estejam na lista (em ordem original)
      if (arr.length === 0) {
        arr.push(...q.options.map((o) => o.text))
      }
      const idx = arr.indexOf(optText)
      if (idx < 0) return prev
      const target = idx + dir
      if (target < 0 || target >= arr.length) return prev
      const tmp = arr[idx]
      arr[idx] = arr[target]
      arr[target] = tmp
      return { ...prev, [q.order]: arr }
    })
  }

  // ------------------------------------------------------------- render
  if (step === 'done') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-stone-50">
        <Card className="max-w-lg w-full border-emerald-200 bg-emerald-50/40">
          <CardContent className="py-12 px-6 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h1 className="font-serif text-2xl font-bold text-stone-900">Pesquisa concluída</h1>
            <p className="text-sm text-stone-600">
              Agradecemos a sua participação. Suas respostas foram registradas com segurança.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (step === 'welcome') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 bg-stone-50">
        <Card className="max-w-xl w-full border-stone-200 bg-white shadow-sm">
          <CardContent className="py-10 px-6 sm:px-10 text-center space-y-5">
            <p className="text-xs uppercase tracking-wider text-stone-400 font-medium">
              {state.company_name || 'Pesquisa'}
            </p>
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-stone-900 leading-snug">
              {state.title}
            </h1>
            {state.ciclo_periodo ? (
              <p className="text-sm text-stone-500">{state.ciclo_periodo}</p>
            ) : null}
            <div className="pt-2 border-t border-stone-100">
              <p className="text-sm text-stone-700 whitespace-pre-line leading-relaxed">
                {state.welcome_text || state.instrument_title}
              </p>
            </div>
            <p className="text-xs text-stone-500">
              {totalQuestions} perguntas em {state.sections.length} seções · tempo estimado de 5 a
              10 minutos · você pode responder por texto ou áudio.
            </p>
            <Button
              size="lg"
              className="w-full sm:w-auto bg-primary hover:bg-primary/90 text-white"
              onClick={() => setStep('form')}
              disabled={!session}
            >
              {session ? 'Começar' : 'Preparando...'}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (step === 'review') {
    return (
      <div className="min-h-screen bg-stone-50 py-8 px-4 sm:px-6">
        <div className="max-w-2xl mx-auto space-y-5">
          <div>
            <h1 className="font-serif text-2xl font-bold text-stone-900">Revisão</h1>
            <p className="text-sm text-stone-600 mt-1">
              Confira suas respostas antes de enviar. Você pode voltar e ajustar qualquer seção.
            </p>
          </div>
          {error && (
            <p className="text-sm text-destructive bg-destructive/10 rounded-md p-3">{error}</p>
          )}
          <div className="space-y-4">
            {state.sections.map((sec, si) => (
              <Card key={si} className="border-stone-200 bg-white">
                <CardContent className="py-4 px-5 space-y-3">
                  <p className="font-serif font-semibold text-stone-900 text-sm">{sec.title}</p>
                  {sec.questions.map((q) => {
                    const question = q as unknown as LocalQuestion
                    const text = values[question.order] ?? ''
                    const ch = choice[question.order] ?? ''
                    const ord = orderSelection[question.order] ?? []
                    const ad = audioDrafts[question.order]
                    let preview = ''
                    if (
                      question.answer_type === 'texto_curto' ||
                      question.answer_type === 'texto_longo'
                    ) {
                      preview = text || '—'
                    } else if (question.answer_type === 'escolha_unica') {
                      preview = ch || '—'
                    } else if (question.answer_type === 'ordenacao') {
                      preview = ord.length === question.options.length ? ord.join(' > ') : '—'
                    } else if (question.answer_type === 'texto_ou_audio') {
                      const parts: string[] = []
                      if (text) parts.push(text)
                      if (ad) parts.push('🎙️ áudio anexado')
                      preview = parts.length > 0 ? parts.join(' · ') : '—'
                    }
                    return (
                      <div
                        key={question.order}
                        className="text-sm border-t border-stone-100 pt-2.5 first:border-0 first:pt-0"
                      >
                        <p className="text-stone-500 text-xs">
                          {question.order}. {question.text}
                        </p>
                        <p className="text-stone-900 mt-0.5 whitespace-pre-line">{preview}</p>
                      </div>
                    )
                  })}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-primary"
                    onClick={() => {
                      setSectionIdx(si)
                      setStep('form')
                    }}
                  >
                    Editar esta seção
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 pt-2">
            <Button variant="outline" onClick={() => setStep('form')} disabled={completing}>
              Voltar
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={completing}
              className="bg-primary hover:bg-primary/90 text-white"
            >
              {completing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Enviando...
                </>
              ) : (
                'Enviar respostas'
              )}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  // -------- formulário (uma seção por vez)
  return (
    <div className="min-h-screen bg-stone-50">
      {/* Barra de progresso fixa */}
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b border-stone-200 px-4 sm:px-6 py-3">
        <div className="max-w-2xl mx-auto space-y-1.5">
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>
              Seção {sectionIdx + 1} de {state.sections.length} ·{' '}
              {state.sections[sectionIdx]?.title}
            </span>
            <span>
              {answeredCount}/{totalQuestions} respondidas
            </span>
          </div>
          <Progress value={progressPercent} className="h-1.5" />
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-6 pb-28 space-y-5">
        {currentQuestions.map((q) => {
          const isTextual = q.answer_type === 'texto_curto' || q.answer_type === 'texto_longo'
          const isChoice = q.answer_type === 'escolha_unica'
          const isOrder = q.answer_type === 'ordenacao'
          const isTextOrAudio = q.answer_type === 'texto_ou_audio'
          const preferText = textMode[q.order] ?? false
          return (
            <Card key={q.order} className="border-stone-200 bg-white shadow-2xs">
              <CardContent className="py-5 px-5 space-y-3">
                <div className="flex items-start gap-2">
                  <span className="text-xs font-semibold text-stone-400 mt-1 shrink-0">
                    {q.order}.
                  </span>
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-stone-900 leading-relaxed">{q.text}</p>
                    {q.complementary_text ? (
                      <p className="text-xs text-stone-500">{q.complementary_text}</p>
                    ) : null}
                    {q.required ? (
                      <p className="text-[11px] text-amber-700">Obrigatória</p>
                    ) : (
                      <p className="text-[11px] text-stone-400">Opcional</p>
                    )}
                  </div>
                </div>

                {isTextual && (
                  <div className="space-y-2 pl-6">
                    {q.answer_type === 'texto_longo' ? (
                      <Textarea
                        value={values[q.order] ?? ''}
                        onChange={(e) => setValues((p) => ({ ...p, [q.order]: e.target.value }))}
                        placeholder="Escreva aqui a sua resposta..."
                        rows={4}
                        className="resize-y"
                      />
                    ) : (
                      <Input
                        value={values[q.order] ?? ''}
                        onChange={(e) => setValues((p) => ({ ...p, [q.order]: e.target.value }))}
                        placeholder="Resposta curta..."
                      />
                    )}
                    {q.answer_type === 'texto_longo' && (
                      <div className="flex items-center gap-1">
                        <VoiceInputButton
                          onValueChange={(v) => setValues((p) => ({ ...p, [q.order]: v }))}
                          currentValue={values[q.order] ?? ''}
                          showLabel
                        />
                      </div>
                    )}
                  </div>
                )}

                {isChoice && (
                  <RadioGroup
                    value={choice[q.order] ?? ''}
                    onValueChange={(v) => setChoice((p) => ({ ...p, [q.order]: v }))}
                    className="pl-6 space-y-2"
                  >
                    {q.options.map((opt) => (
                      <div key={opt.order} className="flex items-center gap-2">
                        <RadioGroupItem value={opt.text} id={`q${q.order}_o${opt.order}`} />
                        <Label
                          htmlFor={`q${q.order}_o${opt.order}`}
                          className="text-sm font-normal text-stone-800 cursor-pointer"
                        >
                          {opt.text}
                        </Label>
                      </div>
                    ))}
                  </RadioGroup>
                )}

                {isOrder && (
                  <div className="pl-6 space-y-2">
                    <p className="text-xs text-stone-500">
                      Ordene todas as alternativas (1 = mais importante).
                    </p>
                    {(orderSelection[q.order] ?? q.options.map((o) => o.text)).map(
                      (optText, idx) => (
                        <div
                          key={optText}
                          className="flex items-center gap-2 bg-stone-50 rounded-md border border-stone-200 px-3 py-2"
                        >
                          <span className="text-xs font-semibold text-stone-500 w-5">
                            {idx + 1}.
                          </span>
                          <span className="text-sm text-stone-800 flex-1">{optText}</span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 px-1"
                            disabled={idx === 0}
                            onClick={() => moveOption(q, optText, -1)}
                          >
                            ↑
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="h-6 px-1"
                            disabled={
                              idx ===
                              (orderSelection[q.order] ?? q.options.map((o) => o.text)).length - 1
                            }
                            onClick={() => moveOption(q, optText, 1)}
                          >
                            ↓
                          </Button>
                        </div>
                      ),
                    )}
                  </div>
                )}

                {isTextOrAudio && (
                  <div className="pl-6 space-y-3">
                    {!preferText && !audioDrafts[q.order] && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setTextMode((p) => ({ ...p, [q.order]: true }))}
                        >
                          Prefiro escrever
                        </Button>
                        {recordingOrder === q.order ? (
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={stopRecording}
                          >
                            <Square className="w-3.5 h-3.5 mr-1" />
                            Parar ({formatSeconds(recordingSeconds)})
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => startRecording(q.order)}
                          >
                            <Mic className="w-3.5 h-3.5 mr-1" />
                            Gravar áudio
                          </Button>
                        )}
                        <label className="cursor-pointer">
                          <input
                            type="file"
                            accept="audio/*"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0]
                              if (f) handleAudioUpload(q.order, f)
                              e.target.value = ''
                            }}
                          />
                          <span className="inline-flex items-center gap-1 text-xs text-stone-600 border border-stone-200 rounded-md px-2.5 py-1.5 hover:bg-stone-50">
                            <Upload className="w-3.5 h-3.5" />
                            Enviar arquivo de áudio
                          </span>
                        </label>
                      </div>
                    )}

                    {preferText && (
                      <div className="space-y-2">
                        <Textarea
                          value={values[q.order] ?? ''}
                          onChange={(e) => setValues((p) => ({ ...p, [q.order]: e.target.value }))}
                          placeholder="Escreva aqui a sua resposta..."
                          rows={4}
                        />
                        <VoiceInputButton
                          onValueChange={(v) => setValues((p) => ({ ...p, [q.order]: v }))}
                          currentValue={values[q.order] ?? ''}
                          showLabel
                        />
                      </div>
                    )}

                    {audioDrafts[q.order] && (
                      <div className="flex flex-wrap items-center gap-2 bg-stone-50 border border-stone-200 rounded-md px-3 py-2">
                        <Play className="w-4 h-4 text-stone-600 shrink-0" />
                        <audio
                          controls
                          src={audioDrafts[q.order].url}
                          className="h-8 flex-1 min-w-[180px]"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-6 w-6 p-0 text-red-600"
                          onClick={() => removeAudio(q.order)}
                        >
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    )}

                    {!preferText && audioDrafts[q.order] && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs text-primary"
                        onClick={() => setTextMode((p) => ({ ...p, [q.order]: true }))}
                      >
                        Também quero escrever
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Rodapé fixo de navegação */}
      <div className="fixed bottom-0 inset-x-0 bg-white/95 backdrop-blur border-t border-stone-200 px-4 sm:px-6 py-3 z-10">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
          <Button variant="outline" onClick={handleBack} disabled={saving}>
            Voltar
          </Button>
          {error && (
            <p className="text-xs text-destructive flex-1 text-center leading-tight">{error}</p>
          )}
          <Button
            onClick={handleContinue}
            disabled={saving}
            className="bg-primary hover:bg-primary/90 text-white"
          >
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Salvando...
              </>
            ) : sectionIdx + 1 < state.sections.length ? (
              'Continuar'
            ) : (
              'Revisar'
            )}
          </Button>
        </div>
      </div>
    </div>
  )
}
