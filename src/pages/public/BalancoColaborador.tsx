import { useEffect, useMemo, useRef, useState, useCallback } from 'react'
import { useParams } from 'react-router-dom'
import { MetanoiaLogo } from '@/components/MetanoiaLogo'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import {
  Loader2,
  Mic,
  MicOff,
  Send,
  SkipForward,
  ShieldCheck,
  CheckCircle2,
  FileText,
  ArrowLeft,
  AlertCircle,
  HelpCircle,
} from 'lucide-react'
import {
  balancoStart,
  balancoState,
  balancoInteract,
  balancoFinish,
  BalancoProgress,
  BalancoAnswer,
} from '@/services/balanco'
import { useSpeechDictation } from '@/hooks/use-speech-dictation'

const SESSION_KEY_PREFIX = 'balanco_colab_session_'

function getSessionToken(linkToken: string): string {
  const key = SESSION_KEY_PREFIX + linkToken
  let token = ''
  try {
    token = window.localStorage.getItem(key) || ''
  } catch {
    token = ''
  }
  if (!token) {
    token =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : 'bc-' + Date.now() + '-' + Math.random().toString(36).slice(2, 12)
    try {
      window.localStorage.setItem(key, token)
    } catch {
      // sem localStorage: token só nesta página
    }
  }
  return token
}

type Stage = 'intro' | 'conversa' | 'fim' | 'respostas'

export default function BalancoColaborador() {
  const { token = '' } = useParams()
  const sessionToken = useMemo(() => getSessionToken(token), [token])

  const [stage, setStage] = useState<Stage>('intro')
  const [loading, setLoading] = useState(true)
  const [closed, setClosed] = useState(false)
  const [error, setError] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [challengeText, setChallengeText] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [celular, setCelular] = useState('')
  const [speech, setSpeech] = useState('')
  const [progress, setProgress] = useState<BalancoProgress | null>(null)
  const [done, setDone] = useState(false)
  const [sending, setSending] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [text, setText] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  // Minhas respostas consultadas do backend
  const [myAnswers, setMyAnswers] = useState<BalancoAnswer[]>([])
  const [loadingAnswers, setLoadingAnswers] = useState(false)
  const [answersError, setAnswersError] = useState('')

  const dictation = useSpeechDictation((t) => setText((prev) => (prev ? prev + ' ' + t : t)))

  const cleanToken = (token || '').trim()

  const loadAnswers = useCallback(async () => {
    if (!cleanToken) return
    setLoadingAnswers(true)
    setAnswersError('')
    try {
      const st = await balancoState({ token: cleanToken, session_token: sessionToken })
      const answers = st.participacao?.answers || []
      setMyAnswers(answers)
      if (answers.length === 0) {
        setAnswersError('Nenhuma resposta encontrada para esta sessão.')
      }
    } catch {
      setAnswersError('Não foi possível carregar suas respostas. Tente novamente.')
    } finally {
      setLoadingAnswers(false)
    }
  }, [cleanToken, sessionToken])

  // Estado do link: empresa/desafio + participação existente (retomada sem duplicar)
  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!cleanToken) {
        if (alive) {
          setError(
            'Link de convite inválido ou não informado. Solicite um novo link ao educador ou líder da sua obra.',
          )
          setLoading(false)
        }
        return
      }

      try {
        const st = await balancoState({ token: cleanToken, session_token: sessionToken })
        if (!alive) return
        setCompanyName(st.company_name || '')
        setChallengeText(st.challenge_text || '')
        if (st.balance_status && st.balance_status !== 'coleta_em_andamento') {
          setClosed(true)
        }
        const p = st.participacao
        if (p && p.status !== 'concluida') {
          setProgress(p.progress)
          setSpeech('Bem-vindo(a) de volta! Vamos continuar de onde paramos.')
          setStage('conversa')
        } else if (p && p.status === 'concluida') {
          setDone(true)
          if (p.answers && p.answers.length > 0) {
            setMyAnswers(p.answers)
          }
          setStage('fim')
        }
      } catch {
        if (alive) {
          setError(
            'Link de convite inválido ou não encontrado. Solicite um novo link ao educador ou líder da sua obra.',
          )
        }
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [cleanToken, sessionToken])

  const begin = async () => {
    setError('')
    if (!cleanToken) {
      setError(
        'Link de convite inválido ou não informado. Solicite um novo link ao educador ou líder da sua obra.',
      )
      return
    }
    if (!displayName.trim()) {
      setError('Por favor, informe seu nome completo para continuar.')
      return
    }
    try {
      const start = await balancoStart({
        token: cleanToken,
        session_token: sessionToken,
        display_name: displayName.trim(),
        celular: celular.trim(),
      })
      if (start.closed) {
        setClosed(true)
        return
      }
      if (!progress) {
        const first = await balancoInteract({ token, session_token: sessionToken, text: '' })
        setSpeech(first.speech)
        setProgress(first.progress)
      }
      setStage('conversa')
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Não foi possível iniciar agora. Tente novamente.'
      setError(msg || 'Não foi possível iniciar agora. Tente novamente.')
    }
  }

  const send = async (value: string, skip = false, origin: 'digitado' | 'ditado' = 'digitado') => {
    if (sending || finishing) return
    setSending(true)
    setError('')
    try {
      const res = await balancoInteract({
        token: cleanToken,
        session_token: sessionToken,
        text: value,
        skip,
        origin,
      })
      setSpeech(res.speech)
      setProgress(res.progress)
      setDone(res.done)
      setText('')
      if (res.done) {
        setFinishing(true)
        try {
          await balancoFinish({ token: cleanToken, session_token: sessionToken })
        } catch {
          // segue mesmo com aviso se o interact já concluiu
        }
        // Carregar as respostas salvas para ter na tela de conclusão
        await loadAnswers()
        setFinishing(false)
        setStage('fim')
      }
    } catch {
      setError('Falha ao enviar. Tente novamente.')
    } finally {
      setSending(false)
    }
  }

  const handleOpenAnswers = async () => {
    setStage('respostas')
    if (myAnswers.length === 0) {
      await loadAnswers()
    }
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [speech, stage])

  const items = progress?.items || []
  const answered = items.filter((i) => i.status !== 'nao_iniciada').length
  const total = Math.max(items.length, 1)

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b px-4 py-3">
        <MetanoiaLogo />
      </header>
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error && stage === 'intro' && !companyName ? (
          <Card>
            <CardContent className="py-10 text-center space-y-3">
              <p className="text-base font-semibold text-foreground">Atenção</p>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto leading-relaxed">
                {error}
              </p>
            </CardContent>
          </Card>
        ) : closed ? (
          <Card>
            <CardContent className="space-y-3 py-8 text-center">
              <p className="text-lg font-medium">Agradecemos o seu interesse!</p>
              <p className="text-sm text-muted-foreground">
                O período de contribuição deste balanço já foi encerrado.
              </p>
            </CardContent>
          </Card>
        ) : stage === 'intro' ? (
          <div className="space-y-5">
            <div>
              {companyName ? (
                <Badge variant="outline" className="mb-3">
                  {companyName}
                </Badge>
              ) : null}
              <h1 className="text-2xl font-semibold leading-snug">Balanço do Desafio</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Sua obra está construindo uma transformação. Sua percepção sincera ajuda a
                compreender como ela está sendo vivida no dia a dia.
              </p>
            </div>
            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                O desafio
              </p>
              <p className="mt-1 font-medium leading-relaxed">"{challengeText}"</p>
            </div>
            <div className="rounded-lg border p-4 text-sm text-muted-foreground space-y-2 bg-muted/20">
              <p className="flex items-center gap-2 font-medium text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" /> Como funciona e privacidade
              </p>
              <p className="whitespace-pre-line text-xs sm:text-sm leading-relaxed text-foreground/90">
                Seu nome será utilizado para acompanhar a participação nesta avaliação. Suas
                respostas serão analisadas pela equipe metanoia para construir uma devolutiva
                coletiva. O líder poderá acompanhar quem participou, mas não terá acesso às suas
                respostas individuais. O celular é opcional e será utilizado apenas para contato
                relacionado a esta avaliação, quando necessário.
              </p>
            </div>

            <div className="space-y-4 rounded-lg border p-4">
              <div className="space-y-2">
                <Label htmlFor="nome" className="text-sm font-medium">
                  Seu nome completo <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="nome"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ex.: Maria Souza"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="celular" className="text-sm font-medium">
                  Celular{' '}
                  <span className="text-xs font-normal text-muted-foreground">(opcional)</span>
                </Label>
                <Input
                  id="celular"
                  type="tel"
                  value={celular}
                  onChange={(e) => setCelular(e.target.value)}
                  placeholder="Ex.: (11) 98765-4321"
                />
              </div>

              <Button
                className="w-full mt-2"
                size="lg"
                onClick={begin}
                disabled={!displayName.trim()}
              >
                Começar meu balanço
              </Button>
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </div>
        ) : stage === 'conversa' ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Progress value={(answered / total) * 100} className="h-2" />
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {answered}/{total}
              </span>
            </div>
            <Card>
              <CardContent className="pt-4">
                <div
                  ref={scrollRef}
                  className="max-h-64 overflow-y-auto whitespace-pre-line text-sm leading-relaxed"
                >
                  {speech}
                </div>
              </CardContent>
            </Card>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            <div className="space-y-2">
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Escreva aqui..."
                rows={3}
                disabled={sending}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button onClick={() => send(text)} disabled={sending || !text.trim()} size="sm">
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Enviar
                </Button>
                {dictation.supported ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => (dictation.listening ? dictation.stop() : dictation.start())}
                    disabled={sending}
                  >
                    {dictation.listening ? (
                      <MicOff className="h-4 w-4" />
                    ) : (
                      <Mic className="h-4 w-4" />
                    )}
                    {dictation.listening ? 'Parar' : 'Ditar'}
                  </Button>
                ) : null}
                <Button variant="ghost" size="sm" onClick={() => send('', true)} disabled={sending}>
                  <SkipForward className="h-4 w-4" /> Pular
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Pode fechar quando quiser — seu progresso fica salvo neste dispositivo.
              </p>
            </div>
          </div>
        ) : stage === 'fim' ? (
          <Card>
            <CardContent className="space-y-4 py-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-lg font-semibold text-foreground">
                  Obrigado por compartilhar suas percepções!
                </p>
                <p className="text-sm text-muted-foreground">
                  Sua contribuição foi registrada com sucesso e será tratada com sigilo pela
                  Metanoia.
                </p>
              </div>

              <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
                <Button
                  variant="default"
                  size="default"
                  onClick={handleOpenAnswers}
                  className="w-full sm:w-auto"
                >
                  <FileText className="mr-2 h-4 w-4" /> Ver minhas respostas
                </Button>
              </div>

              <p className="text-xs text-muted-foreground pt-2">
                Suas respostas ficam salvas e você pode consultá-las a qualquer momento por este
                mesmo link no seu dispositivo.
              </p>
            </CardContent>
          </Card>
        ) : (
          /* stage === 'respostas' */
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStage('fim')}
                className="gap-1 text-xs"
              >
                <ArrowLeft className="h-4 w-4" /> Voltar
              </Button>
              <Badge variant="outline" className="text-xs">
                Sessão segura · Somente você vê
              </Badge>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base sm:text-lg">Minhas respostas registradas</CardTitle>
                <CardDescription>
                  {companyName ? `Balanço do Desafio · ${companyName}` : 'Balanço do Desafio'}
                </CardDescription>
                {challengeText ? (
                  <div className="mt-2 rounded-md bg-muted/40 p-2 text-xs text-muted-foreground italic">
                    "{challengeText}"
                  </div>
                ) : null}
              </CardHeader>
              <CardContent className="space-y-4">
                {loadingAnswers ? (
                  <div className="flex items-center justify-center py-10">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    <span className="ml-2 text-sm text-muted-foreground">
                      Carregando suas respostas...
                    </span>
                  </div>
                ) : answersError && myAnswers.length === 0 ? (
                  <div className="rounded-md border border-destructive/40 bg-destructive/10 p-4 text-center space-y-2">
                    <AlertCircle className="mx-auto h-6 w-6 text-destructive" />
                    <p className="text-sm text-destructive font-medium">{answersError}</p>
                    <Button variant="outline" size="sm" onClick={loadAnswers}>
                      Tentar novamente
                    </Button>
                  </div>
                ) : myAnswers.length === 0 ? (
                  <div className="rounded-md border border-dashed p-6 text-center space-y-2">
                    <HelpCircle className="mx-auto h-6 w-6 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">
                      Nenhuma resposta foi registrada para esta participação.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {myAnswers.map((ans, idx) => (
                      <div
                        key={ans.id || `ans-${idx}`}
                        className="rounded-lg border bg-card p-3 sm:p-4 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Pergunta {idx + 1}
                            {ans.dimension ? ` · ${ans.dimension}` : ''}
                          </span>
                          {ans.skipped ? (
                            <Badge variant="secondary" className="text-xs">
                              Pergunta pulada
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="text-xs text-emerald-600 border-emerald-600/30"
                            >
                              Respondida
                            </Badge>
                          )}
                        </div>

                        <p className="text-sm font-medium text-foreground">
                          {ans.question_text || `Pergunta #${idx + 1}`}
                        </p>

                        <div className="rounded-md bg-muted/40 p-3 text-sm">
                          {ans.skipped ? (
                            <p className="text-xs italic text-muted-foreground">
                              Você optou por não responder a esta pergunta.
                            </p>
                          ) : ans.text ? (
                            <p className="whitespace-pre-line text-foreground/90">{ans.text}</p>
                          ) : (
                            <p className="text-xs italic text-muted-foreground">
                              Sem resposta registrada.
                            </p>
                          )}
                        </div>

                        {ans.followups && ans.followups.length > 0 ? (
                          <div className="mt-2 space-y-1.5 pl-3 border-l-2 border-primary/30">
                            <p className="text-xs font-medium text-muted-foreground">
                              Aprofundamento compartilhado:
                            </p>
                            {ans.followups.map((f, fi) => (
                              <div key={fi} className="rounded bg-muted/20 p-2 text-xs">
                                <p className="text-foreground/90 whitespace-pre-line">{f.text}</p>
                              </div>
                            ))}
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  )
}
