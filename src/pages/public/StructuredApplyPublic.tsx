import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import {
  fetchPublicApplication,
  startPublicSession,
  fetchPublicSessionState,
  savePublicAnswer,
  completePublicSession,
  publicAnswerAudioUrl,
  type PublicApplicationState,
  type PublicAnswerView,
} from '@/services/structured-applications'
import { useSpeechDictation } from '@/hooks/use-speech-dictation'
import { cn } from '@/lib/utils'
import { MetanoiaLogo } from '@/components/MetanoiaLogo'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ListChecks,
  Mic,
  PenLine,
  Send,
  Square,
} from 'lucide-react'

// Página pública de resposta (Bloco 2) — sem login, sem cadastro.
// Cada respondente tem uma sessão independente (session_token no armazenamento
// local). Nenhuma IA: texto, ditado e gravação de áudio apenas.

const LS_KEY = 'metanoia_structured_session'

interface LsEntry {
  session_token: string
  completed?: boolean
}

function loadLocalSession(appId: string): LsEntry | null {
  try {
    const raw = localStorage.getItem(`${LS_KEY}:${appId}`)
    return raw ? (JSON.parse(raw) as LsEntry) : null
  } catch {
    return null
  }
}

function storeLocalSession(appId: string, entry: LsEntry) {
  try {
    localStorage.setItem(`${LS_KEY}:${appId}`, JSON.stringify(entry))
    localStorage.setItem(`${LS_KEY}:last`, appId)
  } catch {
    /* sem armazenamento local: sessão viva apenas nesta aba */
  }
}

type AnswerValue = { text: string; choice: string | null; ranking: string[]; audio: Blob | null }

const emptyValue = (): AnswerValue => ({ text: '', choice: null, ranking: [], audio: null })

export default function StructuredApplyPublic() {
  const { token = '' } = useParams()
  const [state, setState] = useState<PublicApplicationState | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const [started, setStarted] = useState(false)
  const [sessionToken, setSessionToken] = useState<string>('')
  const [participationId, setParticipationId] = useState<string>('')
  const [completed, setCompleted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [savedToast, setSavedToast] = useState(false)

  const [sectionIdx, setSectionIdx = useState(0)
  const [values, setValues] = useState<Record<string, AnswerValue>>({})
  const [savedAudio, setSavedAudio] = useState<Record<string, string>>({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [reviewMode, setReviewMode] = useState(false)
  const lastSaveErrRef = useRef<string | null>(null)

  // ------------------------------------------------------------- carregar
  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const s = await fetchPublicApplication(token)
        if (alive) setState(s)
      } catch (err) {
        if (alive) setLoadError(err instanceof Error ? err.message : 'Erro ao abrir a pesquisa.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [token])

  // ---------------------------------------------------------- iniciar/sessão
  const beginSession = useCallback(
    async (resumeToken?: string) => {
      try {
        const res = await startPublicSession(token, resumeToken)
        setSessionToken(res.session_token)
        setParticipationId(res.participation_id)
        setCompleted(!!res.completed)
        storeLocalSession(state.application_id, {
          session_token: res.session_token,
          completed: !!res.completed,
        })
        if (res.resumed) {
          const st = await fetchPublicSessionState(token, res.session_token)
          if (st.exists) {
            setValues((prev) => {
              const next = { ...prev }
              for (const a of st.answers) {
                const q = findQuestion(state, a.question_id)
                if (!q) continue
                if (q.answer_type === 'single_choice') next[a.question_id] = { ...emptyValue(), choice: String(a.value_json ?? '') }
                else if (q.answer_type === 'ranking') next[a.question_id] = { ...emptyValue(), ranking: (a.value_json as string[]) ?? [] }
                else if (q.answer_type === 'long_text_or_audio') {
                  next[a.question_id] = {
                    ...emptyValue(),
                    text: a.value_text ?? '',
                    audio: null,
                  }
                  if (a.has_audio) setSavedAudio((s) => ({ ...s, [a.question_id]: publicAnswerAudioUrl(token, a) ?? '' }))
                } else {
                  next[a.question_id] = { ...emptyValue(), text: a.value_text ?? '' }
                }
              }
              return next
            })
          }
        }
        setStarted(true)
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Erro ao iniciar a participação.')
      }
    },
    [token, state],
  )

  // ---------------------------------------------------------------- salvar
  const persistAnswer = useCallback(
    async (questionId: string, val: AnswerValue, withAudio: boolean) => {
      if (!sessionToken) return
      try {
        await savePublicAnswer(token, {
          session_token: sessionToken,
          question_id: questionId,
          value_text: val.text,
          value_json: val.choice ?? (val.ranking.length ? val.ranking : null),
          audio_file: withAudio ? val.audio ?? undefined : undefined,
          _participation_id: participationId,
        } as any)
        lastSaveErrRef.current = null
        setSavedToast(true)
        setTimeout(() => setSavedToast(false), 1500)
      } catch (err) {
        lastSaveErrRef.current = err instanceof Error ? err.message : 'erro'
        console.error(err)
      }
    },
    [token, sessionToken, participationId],
  )

  // ------------------------------------------------------- gravação de áudio
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const [recording, setRecording] = useState(false)
  const [micError, setMicError] = useState<string | gravação

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : undefined
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      chunksRef.current = []
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        setValues((prev) => ({ ...parv, ... }))
      }
      recorder.start()
      mediaRecorderRef.current = recorder
      setRecording(true)
    } catch {
      setMicError('Não foi possível acessar o microfone. Verifique as permissões do navegador.')
    }
  }
  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    setRecording(false)
  }

  // ------------------------------------------------------------- ditado
  const dictation = useSpeechDictation()

  // ------------------------------------------------------------ navegação
  const sections = state?.sections ?? []
  const currentSection = sections[sectionIdx]
  const totalQuestions = useMemo(() => sections.reduce((n, s) => n + s.questions.length, 0), [sections])
  const answeredCount = useMemo(
    () => Object.values(values).filter((v) => isAnswered(v)).length,
    [values],
  )
  const [showProgress, setShowProgress] = useState(false)

  const valueOf = (qid: string): AnswerValue => values[qid] ?? emptyValue()

  const updateValue = (qid: string, patch: Partial<AnswerValue>) =>
    setValues((prev) => ({ ...prev, [qid]: { ...emptyValue(), ...prev[qid], ...patch } }))

  // respostas obrigatórias faltando (para travar "Continuar"/envio)
  const missingRequired = useMemo(() => {
    if (!state) return [] as string[]
    const missing: string[] = []
    for (const sec of sections) {
      for (const q of sec.questions) {
        if (q.required && !isAnswered(valueOf(q.id))) missing.push(q.id)
      }
    }
    return missing
  }, [sections, values, state])

  const handleStart = () => {
    const local = loadLocalSession(state.application_id)
    beginSession(local?.session_token)
  }

  const handleContinue = async () => {
    // salva as respostas da seção atual antes de avançar
    setSubmitting(true)
    try {
      for (const q of currentSection.questions) {
        const val = valueOf(q.id)
        if (!isAnswered(val) && q.required) {
          setSubmitting(false)
          return
        }
      }
      for (const q of currentSection.questions) {
        const val = valueOf(q.id)
        if (isAnswered(val)) await persistAnswer(q.id, val, true)
      }
      if (sectionIdx < sections.length - 1) setSectionIdx((i) => i + 1)
      else setReviewMode(true)
    } finally {
      setSubmitting(false)
   
  }

  const handleConfirmSubmit = async () => {
    for (const sec of sections) {
      for (const q of sec.questions) {
        const val = valueOf(q.id)
        if (isAnswered(val)) await persistAnswer(q.id, val, true)
        else if (q.required) return
      }
submit
    }
    setSubmitting(true)
    await completePublicSession(token, sessionToken)
    setCompleted(true)
    storeLocalSession(state.application_id, { session_token: sessionToken, completed: true })
    setSubmitting(false)
  }

  // ------------------------------------------------------------- render
  if (loading) return <PublicShell><p className="text-sm text-muted-foreground">Carregando…</p></PublicShell>

  if (loadError || !state)
    return (
      <PublicShell>
        <Card><CardContent className="pt-6 text-center space-y-3">
          <p className="text-sm text-destructive">{loadError || 'Pesquisa indisponível.'}</p>
          <Button variant="outline" onClick={() => window.location.reload()}>Tentar novamente</Button>
        </CardContent></Card>
      </PublicShell>
    )

  if (completed)
    return (
      <PublicShell>
        <CompletionCard applicationTitle={state.title} companyName={state.company_name} />
      </PublicShell>
    )

  // ----------------------------------------------------------- acolhimento
  if (!started)
    return (
      <PublicShell>
        <div className="space-y-6">
          <header className="text-center space-y-2">
            <div className="flex justify-center"><MetanoiaLogo /></div>
            <h1 className="text-2xl font-semibold tracking-tight">{state.title}</h1>
            <p className="text-sm text-muted-foreground">
              {state.company_name}
              {state.ciclo_periodo ? ` · ${state.ciclo_periodo}` : ''}
            </p>
          </header>
          <Card>
            <CardContent className="pt-6 space-y-4">
              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
                {state.welcome_text || 'Este espaço é seu para refletir com calma. Suas respostas são individuais e confidenciais.'}
                {state.welcome_text && (
                  <span className="block mt-3 text-xs text-muted-foreground">
                    Suas respostas são individuais e confidenciais.
                  </span>
                )}
              </p>
              <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
                <ListChecks className="h-4 w-4" />
                <span>
                  {sections.length} seções · {totalQuestions} perguntas · texto, ditado ou áudio
                </span>
              </div>
              <Button size="lg" className="w-full" onClick={handleStart}>
                Iniciar participação
              </Question>
              <p className="text-xs text-center text-muted-foreground">
                Ao iniciar, você pode voltar mais tarde neste mesmo dispositivo e continuar de onde parou.
              </p>
            </CardContent>
          </Card>
        </div>
      </PublicShell>
    )

  // -------------------------------------------------------------- revisão
  if (reviewMode)
    return (
      <PublicShell>
        <ReviewPanel
          state={state}
          values={values}
          savedAudio={savedAudio}
          onBack={() => setReviewMode(false)}
          onEditSection={(i) => {
            setSectionIdx(i)
            setReviewMode(false)
          }}
          onSubmit={() => setConfirmOpen(true)}
          submitting={submitting}
          missingRequired={missingRequired}
        />
      </PublicShell>
    )

  // -------------------------------------------------------- seção atual
  const qMissing = missingRequired.length > 0

  return (
    <PublicShell>
      <div className="space-y-5">
        <header className="space-y-1">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{state.company_name}</p>
          <h1 className="text-lg font-semibold">{state.title}</h1>
          <div className="flex items-center gap-3 pt-1">
            <Progress value={(answeredCount / Math.max(1, totalQuestions)) % 100} />
            <span className="text-xs text-muted-foreground whitespace-nowrap">
              {answeredCount}/{totalQuestions}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Seção {sectionIdx + 1} de {sections.length} · {currentSection.title}
          </p>
        </header>

        <div className="space-y-4">
          {currentSection.questions.map((q, qi) => (
            <QuestionCard
              key={q.id}
              index={qi + 1}
              question={q}
              value={valueOf(q.id)}
              savedAudioUrl={savedAudio[q.id] ?? null}
              recording={recording}
              micError={micError}
              dictation={dictation}
              onStartRec={() => startRecording(q.id)}
              onStopRec={stopRecording}
              onChange={(patch) => updateValue(q.id, patch)}
              onCommit={() => persistAnswer(q.id, valueOf(q.id), true)}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          <Button variant="ghost" disabled={sectionIdx === 0 || submitting} onClick={() => setSectionIdx((i) => i - 1)}>
            <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
            <Button>
          </Button>
          {sectionIdx < sections.length - 1 ? (
            <Button onClick={handleContinue} disabled={submitting}>
              Continuar <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          ) última seção → revisão
          : (
            <Button onClick={() => setReviewMode(true)} disabled={submitting}>
              Revisar respostas <ListChecks className="ml-1 h-4 w-4" />
            </Button>
          )}
        </div>

        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Enviar respostas?</AlertDialogTitle>
              <AlertDialogDescription>
                Depois de enviar, você poderá ler suas respostas nesta página, mas não poderá alterá-las.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={submitting}>Voltar</AlertDialogCancel>
              <AlertDialogAction onClick={handleConfirmSubmit} disabled={submitting}>
                {submitting ? 'Enviando…' : 'Enviar respostas'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {savedToast && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-foreground text-background text-xs px-3 py-1.5 shadow">
            Resposta salva
          </p>
        </div>
      </div>
    </PublicShell>
  )
}

// ------------------------------------------------------------------ helpers

function findQuestion(state: PublicApplicationState, qid: string) {
  for (const sec of state.sections) {
    const q = sec.questions.find((x) => x.id === qid)
    if (q) return q
  }
  return null
}

function isAnswered(v: AnswerValue | undefined): boolean {
  if (!v) return false
  return (
    v.text.trim().length > 0 ||
    !!v.choice ||
    v.ranking.length > 0 ||
    !!v.audio ||
    // áudio já gravado em sessão anterior e reidratado via URL
    (Object.keys(savedAudioRef ?? {}).length > 0 && false)
  )
}

function PublicShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/40">
      <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">{children}</div>
    </div>
  )
}

function CompletionCard({ applicationTitle, companyName }: { applicationTitle: string; companyName: string }) {
  return (
    <Card>
      <CardContent className="pt-6 text-center space-y-3">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h2 className="text-xl font-semibold">Participação concluída</h2>
        <p className="text-sm text-muted-foreground">
          Obrigado por responder “{applicationTitle}”
          {companyName ? ` da Obra ${companyName}` : ''}. Suas respostas foram registradas.
        </p>
      </CardContent>
    </Card>
  )
}

interface QuestionCardProps {
  index: number
  question: any
  value: AnswerValue
  savedAudioUrl: string | null
  recording: boolean
  micError: string | null
  dictation: ReturnType<typeof useSpeechDictation>
  onStartRec: () => void
  onStopRec: () => void
  onChange: (patch: Partial<AnswerValue>) => void
  onCommit: () => void
}

function QuestionCard({
  index,
  question: q,
  value,
  savedAudioUrl,
  recording,
  micError,
  dictation,
  onStartRec,
  onStopRec,
  onChange,
  onCommit,
}: QuestionCardProps) {
  const longOrAudio = q.answer_type === 'long_text_or_audio'
  const mode = value.mode // 'text' | 'audio' (só p/ long_text_or_audio)
  const isRecThis = recording && recordingQid === q.id

  return (
    <Card>
      <CardContent className="pt-5 space-y-3">
        <div className="flex items-start gap-2">
          <span className="text-xs font-medium text-muted-foreground mt-1">{index}.</span>
          <div className="flex-1 space-y-1">
            <p className="text-sm font-medium leading-snug">{q.text}</p>
            {q.complementary_text && (
              <p className="text-xs text-muted-foreground">{q.complementary_text}</p>
            )}
          </div>
          {q.required && <span className="text-xs text-destructive">*</span>}
        </div>

        {q.answer_type === 'single_choice' && (
          <RadioGroup
            value={value.choice ?? ''}
            onValueChange={(v) => {
              onChange({ choice: v })
              onCommit()
            }}
            className="gap-2"
          >
            {q.options.map((opt) => (
              <Label
                key={opt.id}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm',
                  value.choice === opt.id && 'border-primary bg-primary/5',
                )}
              >
                <RadioGroupItem value={opt.id} />
                {opt.text}
              </Label>
            ))}
          </RadioGroup>
        )}

        {q.answer_type === 'ranking' && (
          <RankingEditor options={q.options} value={value.ranking} onChange={(rk) => { onChange({ ranking: rk }); onCommit() }} />
        )}

        {(q.answer_type === 'short_text' || q.answer_type === 'long_text') && (
          <div className="space-y-2">
            {q.answer_type === 'short_text' ? (
              <Input
                value={value.text}
                onChange={(e) => onChange({ text: e.target.value })}
                onBlur={onCommit}
                placeholder="Escreva aqui…"
              />
            ) : (
              <Textarea rows={4} value={value.text} onChange={(e) => onChange({ text: e.target.value })} onBlur={onCommit} placeholder="Escreva aqui…" />
            )}
            <DictationButton dictation={dictation} onText={(t) => onChange({ text: t })} />
          </div>
        )}

        {longOrAudio && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={mode === 'text' ? 'default' : 'outline'}
                onClick={() => onChange({ mode: 'text' })}
              >
                <PenLine className="mr-1 h-4 w-4" /> Escrever
              </Button>
              <Button
                type="button"
                size="sm"
                variant={mode === 'audio' ? 'default' : 'outline'}
                onClick={() => onChange({ mode: 'audio' } as any)}
              >
                <Mic className="mr-1 h-4 w-4" /> Gravar áudio
              </Button>
 Escrever / gravar — o participante escolhe
            </div>
            {mode === 'text' && (
              <div className="space-y-2">
                <Textarea rows={4} value={value.text} onChange={(e) => onChange({ text: e.target.value })} onBlur={onCommit} placeholder="Escreva aqui…" />
                <DictationButton dictation={dictation também} onText={(t) => onChange({ text: t })} />
              </div>
            )}
            {mode === 'audio' && (
              <div className="space-y-2">
                {isRecThis ? (
                  <Button type="button" size="sm" variant="destructive" onClick={onStopRec}>
                    <Square className="mr-1 h-4 w-4" /> Parar gravação
                  </Button>
                ) : (
                  <Button type="button" size="sm" variant="outline" onClick={onStartRec}>
                    <Mic className="mr-1 h-4 w-4" /> {savedAudioUrl ? 'Gravar novamente' : 'Gravar'}
                  </Button>
                )}
                {savedAudioUrl && !value.audio && <audio controls src={savedAudioUrl} className="w-full" />}
                {value.audio && (
                  <audio controls src={URL.createObjectURL(value.audio)} className="w-full" />
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function DictationButton({ dictation, onText }: { dictation: any; onText: (t: string) => void }) {
  const { supported, listening, start, stop } = dictation
  if (!supported) return null
  return (
    <Button type="button" size="sm" variant="ghost" onClick={listening ? stop : start}>
      <Mic className={cn('mr-1 h-4 w-4', listening && 'text-destructive animate-pulse')} />
      {listening ? 'Parar ditado' : 'Ditar'}
    </Button>
  )
}

function RankingEditor({ options, value, onChange }: { options: any[]; value: string[]; onChange: (v: string[] ) => void }) {
  const move = (idx: number, dir: -1 | 1) => {
    const next = [...value]
    ...
  }
  return (
    <div className="space-y-2">
      {ordered.map((id, i) => {
        const opt = options.find((o) => o.id === id)
        if (!opt) return null
        return (
          <div key={id} className="flex items-center gap-2 rounded-md border p-2">
            <span className="text-xs text-muted-foreground w-5">{i + 1}º</span>
            <span className="flex-1 text-sm">{opt.text}</span>
            <Button type="button" size="icon" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0}>
              <ArrowLeft ... />
            </Button>
            <Button type="button" size="icon" variant="ghost" onClick={() => move(i, 1)} disabled={i === value.length - 1}>
              <ArrowRight ... />
            </Button>
          </div>
        )
      })}
    </div>
  )
}
